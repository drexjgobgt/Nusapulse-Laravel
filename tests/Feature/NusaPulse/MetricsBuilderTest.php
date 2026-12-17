<?php

use App\Models\Commodity;
use App\Models\PriceMetric;
use App\Models\Region;
use App\Services\Pipeline\MetricsBuilder;

beforeEach(fn () => seedReference());

function scoreDates(array $byDate): array
{
    $series = [];
    foreach ($byDate as $date => $price) {
        $series[$date] = ['price' => (float) $price, 'source' => 'BI_PIHPS'];
    }

    return app(MetricsBuilder::class)->score($series, []);
}

it('compares with the last working day when t-1 is a weekend', function () {
    // Friday 2026-12-11, then Monday 2026-12-14. The Python version left Monday empty.
    $out = scoreDates(['2026-12-11' => 10000, '2026-12-14' => 11000]);

    expect($out['2026-12-14']['dod_pct'])->toEqualWithDelta(10.0, 0.001);
});

it('compares week on week with the closest earlier day within tolerance', function () {
    // t-7 of 2026-12-17 is 2026-12-10; only 2026-12-09 exists, one day earlier.
    $out = scoreDates(['2026-12-09' => 20000, '2026-12-17' => 25000]);

    expect($out['2026-12-17']['wow_pct'])->toEqualWithDelta(25.0, 0.001);
});

it('leaves week on week empty when the gap is beyond tolerance', function () {
    $out = scoreDates(['2026-12-01' => 20000, '2026-12-17' => 25000]);

    expect($out['2026-12-17']['wow_pct'])->toBeNull();
});

it('flags a spike that is both a high z-score and a weekly rise of 15 percent or more', function () {
    $region = Region::first();
    $commodity = Commodity::where('name', 'Cabai Rawit Merah')->first();
    $calm = [50000, 50500, 49800, 50200, 50100, 49900, 50300, 50000, 50400, 49700, 50100, 50200, 49800, 50000, 50300];
    priceSeries($region, $commodity, [...$calm, 62000]);

    app(MetricsBuilder::class)->rebuild();

    $last = PriceMetric::latest('observed_on')->first();
    expect($last->is_anomaly)->toBeTrue()
        ->and($last->wow_pct)->toBeGreaterThan(15)
        ->and($last->z_score)->toBeGreaterThan(2.5);
    expect(PriceMetric::where('is_anomaly', true)->count())->toBe(1);
});

it('does not flag a small rise', function () {
    $region = Region::first();
    $commodity = Commodity::first();
    priceSeries($region, $commodity, [...array_fill(0, 15, 13000), 13300]);

    app(MetricsBuilder::class)->rebuild();

    expect(PriceMetric::where('is_anomaly', true)->count())->toBe(0);
});

it('prefers the official BI price over the mirror for the same day', function () {
    $region = Region::first();
    $commodity = Commodity::first();
    priceSeries($region, $commodity, [13000], 'PIHPS_MIRROR');
    priceSeries($region, $commodity, [13500], 'BI_PIHPS');

    app(MetricsBuilder::class)->rebuild();

    expect(PriceMetric::first())->price_idr->toBe(13500.0)->source->toBe('BI_PIHPS');
});

it('ignores sample data once a live price exists', function () {
    $regions = Region::take(2)->get();
    $commodity = Commodity::first();
    priceSeries($regions[0], $commodity, [13000, 13100], 'SEED');
    app(MetricsBuilder::class)->rebuild();
    expect(PriceMetric::count())->toBe(2);

    priceSeries($regions[1], $commodity, [14000], 'BI_PIHPS');
    app(MetricsBuilder::class)->rebuild();

    expect(PriceMetric::pluck('source')->unique()->all())->toBe(['BI_PIHPS']);
});
