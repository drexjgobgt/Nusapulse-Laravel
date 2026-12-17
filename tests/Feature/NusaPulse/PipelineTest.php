<?php

use App\Models\IngestRun;
use App\Models\MonthlyMarketPrice;
use App\Models\PriceObservation;
use App\Models\QuarantinedRecord;
use App\Models\Region;
use App\Models\RegionAlias;
use App\Services\Pipeline\IngestPipeline;
use App\Services\Pipeline\QuarantineReviewer;
use App\Services\Pipeline\WfpImporter;
use Illuminate\Support\Facades\Http;

beforeEach(fn () => seedReference());

function biGrid(): array
{
    $today = now('Asia/Jakarta')->format('d/m/Y');

    return ['data' => [['level' => 2, 'name' => 'Bawang Merah Ukuran Sedang', $today => '35,000']]];
}

it('stores BI prices, records each source run and marks an unreachable source as failed', function () {
    Http::fake([
        'www.bi.go.id/*' => Http::response(biGrid()),
        'api.open-meteo.com/*' => Http::response('down', 503),
    ]);

    $summary = app(IngestPipeline::class)->run(['BI_PIHPS', 'OPEN_METEO'], 7, useAi: false);

    $targets = Region::whereNotNull('bi_regency_id')->count();
    expect(PriceObservation::where('source', 'BI_PIHPS')->count())->toBe($targets)
        ->and(IngestRun::where('source', 'BI_PIHPS')->value('status'))->toBe('ok')
        ->and(IngestRun::where('source', 'OPEN_METEO')->value('status'))->toBe('failed')
        ->and($summary['metric_rows'])->toBe($targets);
});

it('falls back to the PIHPS mirror when BI returns no valid rows', function () {
    Http::fake([
        'www.bi.go.id/*' => Http::response(['data' => []]),
        'harga-pangan.fly.dev/*' => Http::response([]),
    ]);

    app(IngestPipeline::class)->run(['BI_PIHPS'], 7, useAi: false);

    expect(IngestRun::pluck('source')->all())->toBe(['BI_PIHPS', 'PIHPS_MIRROR']);
});

it('quarantines bad rows and lets an admin reprocess them once the alias exists', function () {
    $record = QuarantinedRecord::create([
        'domain' => 'harga', 'source' => 'PIHPS_MIRROR', 'rules' => 'UNMAPPED_REGION',
        'payload' => ['location' => 'Kodya Bandung', 'commodity' => 'Bawang Merah Ukuran Sedang', 'observed_on' => '2026-12-16', 'price_idr' => 35000],
    ]);
    $reviewer = app(QuarantineReviewer::class);
    $admin = admin();

    expect($reviewer->reprocess($record, $admin))->toBe(['ok' => false, 'rules' => 'UNMAPPED_REGION']);

    RegionAlias::create(['raw_name' => 'Kodya Bandung', 'source' => 'PIHPS_MIRROR', 'region_id' => Region::where('bps_code', '3273')->value('id')]);

    expect($reviewer->reprocess($record->fresh(), $admin)['ok'])->toBeTrue()
        ->and($record->fresh()->status)->toBe(QuarantinedRecord::REPROCESSED)
        ->and(PriceObservation::where('source', 'PIHPS_MIRROR')->count())->toBe(1);
});

it('imports WFP monthly prices for tracked regions and the national average only', function () {
    $run = app(WfpImporter::class)->run(base_path('tests/fixtures/wfp_sample.csv'));

    expect($run->status)->toBe('ok')
        ->and(MonthlyMarketPrice::count())->toBe(3)
        ->and(MonthlyMarketPrice::whereNull('region_id')->count())->toBe(1);
});
