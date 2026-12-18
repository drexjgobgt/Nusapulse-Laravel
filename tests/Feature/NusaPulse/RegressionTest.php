<?php

use App\Models\Commodity;
use App\Models\IngestRun;
use App\Models\PriceMetric;
use App\Models\Province;
use App\Models\Region;
use App\Models\User;
use App\Models\Watchlist;
use App\Models\WeatherObservation;
use App\Services\AskData\QueryRunner;
use App\Services\AskData\QuestionIntent;
use App\Services\AskData\QuestionParser;
use App\Support\Lookups;
use Carbon\CarbonImmutable;

beforeEach(fn () => seedReference());

it('exports every filtered price row beyond one chunk', function () {
    $region = Region::first();
    $commodity = Commodity::first();
    $rows = [];
    $day = CarbonImmutable::parse('2024-01-01');
    for ($i = 0; $i < 1100; $i++) {
        $rows[] = [
            'region_id' => $region->id,
            'commodity_id' => $commodity->id,
            'observed_on' => $day->addDays($i)->toDateString(),
            'price_idr' => 10000,
            'source' => 'BI_PIHPS',
            'is_anomaly' => false,
            'created_at' => now(),
            'updated_at' => now(),
        ];
    }
    foreach (array_chunk($rows, 500) as $chunk) {
        PriceMetric::insert($chunk);
    }

    $response = $this->actingAs(User::factory()->create())->get(route('prices.export'));
    $response->assertOk();
    $csv = $response->streamedContent();
    $lines = array_values(array_filter(explode("\n", $csv)));

    expect($lines)->toHaveCount(1101)
        ->and($csv)->toContain('2024-01-01');
});

it('refuses to delete a region that still has weather data', function () {
    $region = Region::create([
        'province_id' => Province::first()->id,
        'bps_code' => '9991',
        'name' => 'Kota Uji Cuaca',
        'latitude' => -6.2,
        'longitude' => 106.8,
    ]);
    WeatherObservation::create([
        'region_id' => $region->id,
        'observed_on' => '2026-12-18',
        'source' => 'OPEN_METEO',
        'kind' => 'MODEL_ESTIMATE',
        'rainfall_mm' => 4,
        'temp_avg_c' => 27,
        'humidity_pct' => 80,
    ]);

    $this->actingAs(admin())->delete(route('admin.regions.destroy', $region))->assertRedirect();

    expect(Region::whereKey($region->id)->exists())->toBeTrue();
});

it('deletes a region without related data', function () {
    $region = Region::create([
        'province_id' => Province::first()->id,
        'bps_code' => '9992',
        'name' => 'Kota Uji Kosong',
        'latitude' => -6.2,
        'longitude' => 106.8,
    ]);

    $this->actingAs(admin())->delete(route('admin.regions.destroy', $region))->assertRedirect();

    expect(Region::whereKey($region->id)->exists())->toBeFalse();
});

it('offers delete only for regions and commodities without related data', function () {
    $blockedRegion = Region::create([
        'province_id' => Province::first()->id,
        'bps_code' => '9993',
        'name' => 'Kota Uji Terkait',
        'latitude' => -6.2,
        'longitude' => 106.8,
    ]);
    WeatherObservation::create([
        'region_id' => $blockedRegion->id,
        'observed_on' => '2026-12-18',
        'source' => 'OPEN_METEO',
        'kind' => 'MODEL_ESTIMATE',
        'rainfall_mm' => 4,
        'temp_avg_c' => 27,
        'humidity_pct' => 80,
    ]);
    $emptyRegion = Region::create([
        'province_id' => Province::first()->id,
        'bps_code' => '9994',
        'name' => 'Kota Uji Lepas',
        'latitude' => -6.2,
        'longitude' => 106.8,
    ]);
    $blockedCommodity = Commodity::create([
        'name' => 'Komoditas Uji Terkait',
        'category' => 'Uji',
        'unit' => 'kg',
    ]);
    Watchlist::create([
        'user_id' => User::factory()->create()->id,
        'commodity_id' => $blockedCommodity->id,
        'threshold_pct' => 10,
        'direction' => 'up',
    ]);
    $emptyCommodity = Commodity::create([
        'name' => 'Komoditas Uji Lepas',
        'category' => 'Uji',
        'unit' => 'kg',
    ]);

    $this->actingAs(admin())->get(route('admin.regions.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('regions', fn ($regions) => collect($regions)->firstWhere('id', $blockedRegion->id)['can_delete'] === false
                && collect($regions)->firstWhere('id', $emptyRegion->id)['can_delete'] === true));

    $this->actingAs(admin())->get(route('admin.commodities.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('commodities', fn ($commodities) => collect($commodities)->firstWhere('id', $blockedCommodity->id)['can_delete'] === false
                && collect($commodities)->firstWhere('id', $emptyCommodity->id)['can_delete'] === true));
});

it('refuses to delete a commodity used by a watchlist', function () {
    $commodity = Commodity::create([
        'name' => 'Komoditas Uji Watchlist',
        'category' => 'Uji',
        'unit' => 'kg',
    ]);
    Watchlist::create([
        'user_id' => User::factory()->create()->id,
        'commodity_id' => $commodity->id,
        'threshold_pct' => 10,
        'direction' => 'up',
    ]);

    $this->actingAs(admin())->delete(route('admin.commodities.destroy', $commodity))->assertRedirect();

    expect(Commodity::whereKey($commodity->id)->exists())->toBeTrue();
});

it('computes data age in Jakarta calendar days', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-18 10:00:00', 'Asia/Jakarta'));
    PriceMetric::create([
        'region_id' => Region::first()->id,
        'commodity_id' => Commodity::first()->id,
        'observed_on' => '2026-12-15',
        'price_idr' => 15000,
        'source' => 'BI_PIHPS',
    ]);

    $freshness = Lookups::freshness();
    expect($freshness['days_old'])->toBe(3)
        ->and($freshness['stale'])->toBeFalse();

    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-19 10:00:00', 'Asia/Jakarta'));
    $later = Lookups::freshness();
    expect($later['days_old'])->toBe(4)
        ->and($later['stale'])->toBeTrue();
    CarbonImmutable::setTestNow();
});

it('checks watchlist crossings against the watch own latest date', function () {
    $user = User::factory()->create();
    $commodity = Commodity::first();
    $regions = Region::take(2)->get();
    PriceMetric::create([
        'region_id' => $regions[0]->id,
        'commodity_id' => $commodity->id,
        'observed_on' => '2026-12-17',
        'price_idr' => 50000,
        'source' => 'BI_PIHPS',
        'wow_pct' => 20,
        'is_anomaly' => true,
    ]);
    PriceMetric::create([
        'region_id' => $regions[1]->id,
        'commodity_id' => $commodity->id,
        'observed_on' => '2026-12-18',
        'price_idr' => 50000,
        'source' => 'BI_PIHPS',
        'wow_pct' => 0,
    ]);
    Watchlist::create([
        'user_id' => $user->id,
        'commodity_id' => $commodity->id,
        'region_id' => $regions[0]->id,
        'threshold_pct' => 10,
        'direction' => 'up',
    ]);

    $this->actingAs($user)->get(route('watchlist.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('watches.0.crossing_now', 1));
});

it('reads biggest rise questions before most expensive', function () {
    $parser = app(QuestionParser::class);

    expect($parser->parse('komoditas dengan kenaikan tertinggi minggu ini')->type)->toBe('biggest_rise')
        ->and($parser->parse('cabai rawit merah naik tertinggi')->type)->toBe('biggest_rise')
        ->and($parser->parse('cabai rawit merah termahal')->type)->toBe('most_expensive')
        ->and($parser->parse('harga tertinggi')->type)->toBe('most_expensive');
});

it('anchors ask data latest date to the selected commodity and region', function () {
    $region = Region::first();
    $first = Commodity::skip(0)->first();
    $second = Commodity::skip(1)->first();
    PriceMetric::create([
        'region_id' => $region->id,
        'commodity_id' => $first->id,
        'observed_on' => '2026-12-18',
        'price_idr' => 15000,
        'source' => 'BI_PIHPS',
    ]);
    PriceMetric::create([
        'region_id' => $region->id,
        'commodity_id' => $second->id,
        'observed_on' => '2026-12-16',
        'price_idr' => 16000,
        'source' => 'BI_PIHPS',
    ]);

    $result = app(QueryRunner::class)->run(new QuestionIntent('latest', $second->id, $region->id, 30, 'lokal'));

    expect($result['rows'])->toHaveCount(1)
        ->and($result['rows'][0]['observed_on'])->toBe('2026-12-16');
});

it('exports every anomaly row beyond one chunk', function () {
    $region = Region::first();
    $commodity = Commodity::first();
    $day = CarbonImmutable::parse('2024-01-01');
    $rows = [];
    for ($i = 0; $i < 600; $i++) {
        $rows[] = [
            'region_id' => $region->id,
            'commodity_id' => $commodity->id,
            'observed_on' => $day->addDays($i)->toDateString(),
            'price_idr' => 50000 + $i,
            'source' => 'BI_PIHPS',
            'wow_pct' => 20,
            'z_score' => 3,
            'is_anomaly' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ];
    }
    foreach (array_chunk($rows, 300) as $chunk) {
        PriceMetric::insert($chunk);
    }

    $response = $this->actingAs(User::factory()->create())->get(route('anomalies.export'));
    $response->assertOk();
    $lines = array_values(array_filter(explode("\n", $response->streamedContent())));

    expect($lines)->toHaveCount(601)
        ->and($lines[1])->toStartWith($day->addDays(599)->toDateString());
});

it('exports anomalies in the same date order as the list', function () {
    $region = Region::first();
    $commodity = Commodity::first();
    PriceMetric::create([
        'region_id' => $region->id,
        'commodity_id' => $commodity->id,
        'observed_on' => '2026-12-16',
        'price_idr' => 50000,
        'source' => 'BI_PIHPS',
        'wow_pct' => 30,
        'z_score' => 3,
        'is_anomaly' => true,
    ]);
    PriceMetric::create([
        'region_id' => $region->id,
        'commodity_id' => $commodity->id,
        'observed_on' => '2026-12-17',
        'price_idr' => 52000,
        'source' => 'BI_PIHPS',
        'wow_pct' => 20,
        'z_score' => 3,
        'is_anomaly' => true,
    ]);

    $response = $this->actingAs(User::factory()->create())->get(route('anomalies.export'));
    $response->assertOk();
    $lines = array_values(array_filter(explode("\n", $response->streamedContent())));

    expect($lines)->toHaveCount(3)
        ->and($lines[1])->toStartWith('2026-12-17')
        ->and($lines[2])->toStartWith('2026-12-16');
});

it('marks stale running runs as failed when opening the pipeline page', function () {
    $stale = IngestRun::create([
        'domain' => 'cuaca',
        'source' => 'NASA_POWER',
        'status' => 'running',
        'started_at' => now()->subMinutes(21),
    ]);
    $active = IngestRun::create([
        'domain' => 'cuaca',
        'source' => 'OPEN_METEO',
        'status' => 'running',
        'started_at' => now()->subMinutes(5),
    ]);

    $this->actingAs(admin())->get(route('admin.runs.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('running', ['OPEN_METEO']));

    expect($stale->fresh()->status)->toBe('failed')
        ->and($active->fresh()->status)->toBe('running');
});
