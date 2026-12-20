<?php

use App\Models\Region;
use App\Models\WeatherObservation;

it('picks daily rain by history source priority and ignores forecasts', function () {
    seedReference();
    $region = Region::first();
    foreach ([['SEED', 'SAMPLE', 5], ['NASA_POWER', 'GRIDDED_ESTIMATE', 7], ['OPEN_METEO', 'MODEL_ESTIMATE', 9], ['BMKG', 'FORECAST', 100]] as [$source, $kind, $mm]) {
        WeatherObservation::create(['region_id' => $region->id, 'observed_on' => '2026-12-16', 'source' => $source, 'kind' => $kind, 'rainfall_mm' => $mm]);
    }
    WeatherObservation::create(['region_id' => $region->id, 'observed_on' => '2026-12-15', 'source' => 'OPEN_METEO', 'kind' => 'MODEL_ESTIMATE', 'rainfall_mm' => 4]);
    WeatherObservation::create(['region_id' => $region->id, 'observed_on' => '2026-12-15', 'source' => 'NASA_POWER', 'kind' => 'GRIDDED_ESTIMATE', 'rainfall_mm' => 1]);

    expect(WeatherObservation::dailyRainByRegion()[$region->id])->toBe(['2026-12-15' => 4.0, '2026-12-16' => 9.0]);
});
