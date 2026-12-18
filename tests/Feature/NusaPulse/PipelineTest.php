<?php

use App\Jobs\RunIngestJob;
use App\Models\AnomalyEvent;
use App\Models\Commodity;
use App\Models\IngestRun;
use App\Models\MonthlyMarketPrice;
use App\Models\PriceMetric;
use App\Models\PriceObservation;
use App\Models\QuarantinedRecord;
use App\Models\Region;
use App\Models\RegionAlias;
use App\Models\User;
use App\Models\Watchlist;
use App\Notifications\PriceAlert;
use App\Services\Pipeline\IngestPipeline;
use App\Services\Pipeline\PipelineBusyException;
use App\Services\Pipeline\QuarantineReviewer;
use App\Services\Pipeline\WfpImporter;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;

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

it('skips WFP rows for commodities that are not mapped', function () {
    $path = tempnam(sys_get_temp_dir(), 'wfp_test_');
    file_put_contents($path, implode("\n", [
        'date,admin1,admin2,market,market_id,latitude,longitude,category,commodity,commodity_id,unit,priceflag,pricetype,currency,price,usdprice',
        '2026-11-15,JAWA BARAT,KOTA BANDUNG,Pasar Kosambi,2856,-6.92,107.62,cereals and tubers,Rice (medium quality),753,KG,actual,Retail,IDR,15100,0.90',
        '2026-11-15,JAWA BARAT,KOTA BANDUNG,Pasar Kosambi,2856,-6.92,107.62,cereals and tubers,Wheat flour,999,KG,actual,Retail,IDR,12000,0.70',
        '2026-11-15,,,National Average,974,,,cereals and tubers,Wheat flour,999,KG,aggregate,Retail,IDR,11500,0.64',
    ])."\n");

    try {
        $run = app(WfpImporter::class)->run($path);
    } finally {
        @unlink($path);
    }

    expect($run->rows_valid)->toBe(1)
        ->and(MonthlyMarketPrice::count())->toBe(1)
        ->and(MonthlyMarketPrice::whereNull('commodity_id')->count())->toBe(0);
});

it('cleans up the downloaded WFP temporary file on failure', function () {
    $before = glob(storage_path('app/private/wfp_food_prices_idn_*.csv')) ?: [];
    Http::fake(['*' => Http::response("not,a,valid\n")]);

    $run = app(WfpImporter::class)->run();

    expect($run->status)->toBe('failed')
        ->and(glob(storage_path('app/private/wfp_food_prices_idn_*.csv')) ?: [])->toBe($before);
});

it('does not duplicate pending quarantine rows across repeated runs', function () {
    $today = now('Asia/Jakarta')->format('d/m/Y');
    Http::fake([
        'www.bi.go.id/*' => Http::response(['data' => [[
            'level' => 2, 'name' => 'Bawang Merah Ukuran Sedang', $today => '600,000',
        ]]]),
    ]);

    $pipeline = app(IngestPipeline::class);
    $pipeline->run(['BI_PIHPS'], 7, useAi: false);
    $first = QuarantinedRecord::count();
    $pipeline->run(['BI_PIHPS'], 7, useAi: false);

    expect($first)->toBeGreaterThan(0)
        ->and(QuarantinedRecord::count())->toBe($first);
});

it('blocks pipeline finish while another pipeline holds the lock', function () {
    $lock = Cache::lock('nusapulse:pipeline', 60);
    $lock->get();

    try {
        expect(fn () => app(IngestPipeline::class)->finish([], useAi: false))
            ->toThrow(PipelineBusyException::class);
    } finally {
        $lock->release();
    }
});

it('leaves a quarantined row unchanged while the pipeline lock is busy', function () {
    $record = QuarantinedRecord::create([
        'domain' => 'harga', 'source' => 'PIHPS_MIRROR', 'rules' => 'UNMAPPED_REGION',
        'payload' => ['location' => 'Kota Bandung', 'commodity' => 'Cabai Rawit Merah', 'observed_on' => '2026-12-18', 'price_idr' => 62000, 'unit' => 'kg'],
    ]);
    $lock = Cache::lock('nusapulse:pipeline', 60);
    $lock->get();

    try {
        expect(fn () => app(QuarantineReviewer::class)->reprocess($record, admin()))
            ->toThrow(PipelineBusyException::class);
    } finally {
        $lock->release();
    }

    expect($record->fresh()->status)->toBe(QuarantinedRecord::PENDING)
        ->and(PriceObservation::count())->toBe(0);
});

it('runs the explainer and alert evaluation when a quarantined row is reprocessed', function () {
    $region = Region::where('bps_code', '3273')->first();
    $commodity = Commodity::where('name', 'Cabai Rawit Merah')->first();
    $day = CarbonImmutable::parse('2026-12-17');
    $dates = [];
    while (count($dates) < 15) {
        if (! $day->isWeekend()) {
            $dates[] = $day->toDateString();
        }
        $day = $day->subDay();
    }
    $dates = array_reverse($dates);
    $calm = [50000, 50500, 49800, 50200, 50100, 49900, 50300, 50000, 50400, 49700, 50100, 50200, 49800, 50000, 50300];
    foreach ($dates as $i => $date) {
        PriceObservation::create([
            'region_id' => $region->id, 'commodity_id' => $commodity->id, 'observed_on' => $date,
            'price_idr' => $calm[$i], 'source' => 'BI_PIHPS',
        ]);
    }

    $record = QuarantinedRecord::create([
        'domain' => 'harga', 'source' => 'PIHPS_MIRROR', 'rules' => 'UNMAPPED_REGION',
        'payload' => [
            'location' => 'Kodya Bandung', 'commodity' => 'Cabai Rawit Merah',
            'observed_on' => '2026-12-18', 'price_idr' => 62000, 'unit' => 'kg',
        ],
    ]);
    $user = User::factory()->create();
    Watchlist::create([
        'user_id' => $user->id, 'commodity_id' => $commodity->id, 'region_id' => $region->id,
        'threshold_pct' => 10, 'direction' => 'up',
    ]);
    Notification::fake();
    RegionAlias::create(['source' => 'PIHPS_MIRROR', 'raw_name' => 'Kodya Bandung', 'region_id' => $region->id]);

    $result = app(QuarantineReviewer::class)->reprocess($record->fresh(), admin());

    expect($result['ok'])->toBeTrue()
        ->and($record->fresh()->status)->toBe(QuarantinedRecord::REPROCESSED)
        ->and(PriceMetric::where('is_anomaly', true)->count())->toBe(1)
        ->and(AnomalyEvent::count())->toBe(1);
    Notification::assertSentToTimes($user, PriceAlert::class, 1);
});

it('marks a crashed ingest job run as failed', function () {
    $run = IngestRun::create([
        'domain' => 'cuaca', 'source' => 'OPEN_METEO', 'status' => 'running', 'started_at' => now(),
    ]);

    (new RunIngestJob('OPEN_METEO'))->failed(new RuntimeException('worker mati'));

    $run->refresh();
    expect($run->status)->toBe('failed')
        ->and($run->error)->toContain('worker mati')
        ->and($run->finished_at)->not->toBeNull();
});
