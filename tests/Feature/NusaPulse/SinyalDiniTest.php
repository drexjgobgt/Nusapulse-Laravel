<?php

use App\Models\Commodity;
use App\Models\PriceMetric;
use App\Models\Region;
use App\Models\User;
use App\Models\WeatherObservation;
use App\Services\Signals\SignalBuilder;

function signalMetric(int $regionId, int $commodityId, string $date, ?float $wow, bool $anomaly = false, float $price = 10000): void
{
    PriceMetric::create(['region_id' => $regionId, 'commodity_id' => $commodityId, 'observed_on' => $date, 'price_idr' => $price, 'source' => 'BI_PIHPS', 'wow_pct' => $wow, 'is_anomaly' => $anomaly]);
}

it('scores price pressure, anomalies, rainfall and handles missing components', function () {
    seedReference();
    $surabaya = Region::where('name', 'Kota Surabaya')->first();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $medan = Region::where('name', 'Kota Medan')->first();
    $deli = Region::where('name', 'Kab. Deli Serdang')->first();
    $c1 = Commodity::orderBy('id')->value('id');
    $c2 = Commodity::orderBy('id')->skip(1)->value('id');

    // Surabaya: 2/2 naik >=5%, 5 anomali dalam 7 hari, hujan 154 mm.
    signalMetric($surabaya->id, $c1, '2026-12-17', 10.0, true);
    signalMetric($surabaya->id, $c2, '2026-12-17', 8.0, true);
    foreach (['2026-12-11', '2026-12-12', '2026-12-13'] as $d) {
        signalMetric($surabaya->id, $c1, $d, 1.0, true);
    }

    // Bandung: tenang, hujan 14 mm.
    signalMetric($bandung->id, $c1, '2026-12-17', 0.0);
    signalMetric($bandung->id, $c2, '2026-12-17', 1.0);

    // Medan: wow null (komponen harga null), 1 anomali, hujan 150 mm -> (0.3*20 + 0.2*100)/0.5 = 52.
    signalMetric($medan->id, $c1, '2026-12-17', null, true);
    signalMetric($medan->id, $c2, '2026-12-17', null);

    $rain = function (Region $r, float $mmPerDay) {
        foreach (range(10, 16) as $d) {
            WeatherObservation::create(['region_id' => $r->id, 'observed_on' => "2026-12-$d", 'source' => 'OPEN_METEO', 'kind' => 'MODEL_ESTIMATE', 'rainfall_mm' => $mmPerDay]);
        }
    };
    $rain($surabaya, 22.0); // 154
    $rain($bandung, 2.0);   // 14
    WeatherObservation::create(['region_id' => $medan->id, 'observed_on' => '2026-12-16', 'source' => 'OPEN_METEO', 'kind' => 'MODEL_ESTIMATE', 'rainfall_mm' => 150]);

    $result = app(SignalBuilder::class)->build();
    $byName = collect($result['signals'])->keyBy('region');

    expect($byName['Kota Surabaya']['score'])->toBe(100)
        ->and($byName['Kota Surabaya']['status'])->toBe('waspada')
        ->and($byName['Kota Surabaya']['rank'])->toBe(1)
        ->and($byName['Kota Surabaya']['components']['price']['score'])->toBe(100)
        ->and($byName['Kota Surabaya']['components']['anomaly']['count'])->toBe(5)
        ->and($byName['Kota Surabaya']['components']['rain'])->toMatchArray(['score' => 100, 'mm' => 154.0])
        ->and($byName['Kota Medan']['score'])->toBe(52)
        ->and($byName['Kota Medan']['status'])->toBe('perhatian')
        ->and($byName['Kota Medan']['components']['price']['score'])->toBeNull()
        ->and($byName['Kota Medan']['components']['anomaly']['score'])->toBe(20)
        ->and($byName['Kota Medan']['components']['rain']['score'])->toBe(100)
        ->and($byName['Kota Bandung']['status'])->toBe('normal')
        ->and($byName['Kota Bandung']['components']['rain']['score'])->toBe(9)
        ->and($byName['Kab. Deli Serdang']['status'])->toBe('nodata')
        ->and($byName['Kab. Deli Serdang']['score'])->toBeNull()
        ->and($byName['Kab. Deli Serdang']['rank'])->toBeNull()
        ->and($byName['Kota Surabaya']['drivers'][0])->toMatchArray(['commodity_id' => $c1, 'wow' => 10.0, 'anomaly' => true])
        ->and($result['summary'])->toBe(['waspada' => 1, 'perhatian' => 1, 'normal' => 1, 'nodata' => 6])
        ->and($result['latest_price_date'])->toBe('2026-12-17')
        ->and($result['weather_through'])->toBe('2026-12-16')
        ->and(array_sum($result['methodology']['weights']))->toBe(100);
});

it('uses each region latest price date and excludes missing rainfall', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $samarinda = Region::where('name', 'Kota Samarinda')->first();
    $c1 = Commodity::orderBy('id')->value('id');
    $c2 = Commodity::orderBy('id')->skip(1)->value('id');

    signalMetric($bandung->id, $c1, '2026-12-17', 5.0);
    signalMetric($bandung->id, $c2, '2026-12-17', 5.0);
    signalMetric($samarinda->id, $c1, '2026-12-16', 5.0);

    $result = app(SignalBuilder::class)->build();
    $byName = collect($result['signals'])->keyBy('region');

    expect($byName['Kota Samarinda']['price_date'])->toBe('2026-12-16')
        ->and($byName['Kota Samarinda']['components']['price']['score'])->toBe(100)
        ->and($byName['Kota Samarinda']['status'])->toBe('waspada')
        ->and($byName['Kota Bandung']['components']['rain'])->toMatchArray(['score' => null, 'mm' => null])
        ->and($byName['Kota Bandung']['score'])->toBe(63)
        ->and($byName['Kota Bandung']['status'])->toBe('waspada')
        ->and($result['weather_through'])->toBeNull();
});

it('redirects guests and renders the signals page for a signed-in user', function () {
    seedReference();
    $this->get(route('signals'))->assertRedirect(route('login'));

    $this->actingAs(User::factory()->create())->get(route('signals'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('signals')
            ->has('signals', 9)
            ->where('methodology.weights.price', 50));
});
