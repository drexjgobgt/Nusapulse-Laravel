<?php

use App\Models\Commodity;
use App\Models\Region;
use App\Models\RegionAlias;
use App\Services\Pipeline\QualityGate;
use App\Services\Pipeline\RegionResolver;

beforeEach(fn () => seedReference());

function gate(): QualityGate
{
    return new QualityGate(new RegionResolver);
}

it('accepts a clean price row and resolves the region by alias', function () {
    [$valid, $rejected] = gate()->prices([[
        'location' => 'Kota Bandung', 'commodity' => 'Cabai Rawit Merah',
        'observed_on' => '2026-12-16', 'price_idr' => 87750, 'unit' => 'kg',
    ]]);

    expect($rejected)->toBe([])
        ->and($valid[0]['region_id'])->toBe(Region::where('bps_code', '3273')->value('id'))
        ->and($valid[0]['commodity_id'])->toBe(Commodity::where('name', 'Cabai Rawit Merah')->value('id'));
});

it('quarantines rows with every broken rule listed', function () {
    [$valid, $rejected] = gate()->prices([[
        'location' => 'Kota Atlantis', 'commodity' => 'Durian Montong',
        'observed_on' => '2026-02-30', 'price_idr' => 50,
    ]]);

    expect($valid)->toBe([])
        ->and(explode(',', $rejected[0]['rules']))->toEqualCanonicalizing(['UNMAPPED_REGION', 'UNKNOWN_COMMODITY', 'PRICE_OUT_OF_RANGE', 'BAD_DATE']);
});

it('reports a unit mismatch instead of converting', function () {
    [, $rejected] = gate()->prices([[
        'location' => 'Kota Medan', 'commodity' => 'Minyak Goreng Curah',
        'observed_on' => '2026-12-16', 'price_idr' => 17000, 'unit' => 'liter',
    ]]);

    expect($rejected[0]['rules'])->toBe('UNIT_MISMATCH');
});

it('rejects impossible weather values', function () {
    [$valid, $rejected] = gate()->weather([[
        'region_id' => Region::first()->id, 'observed_on' => '2026-12-16',
        'rainfall_mm' => -3, 'temp_avg_c' => 60, 'humidity_pct' => 120,
    ]]);

    expect($valid)->toBe([])
        ->and($rejected[0]['rules'])->toBe('RAINFALL_OUT_OF_RANGE,TEMPERATURE_OUT_OF_RANGE,HUMIDITY_OUT_OF_RANGE');
});

it('matches close spellings but not loose guesses', function () {
    $resolver = new RegionResolver;

    expect($resolver->resolve('Kota  Surabaya.'))->toBe(Region::where('bps_code', '3578')->value('id'))
        ->and($resolver->resolve('Surakarta'))->toBeNull();
});

it('keeps aliases scoped to their source', function () {
    $bandung = Region::where('bps_code', '3273')->value('id');
    $medan = Region::where('bps_code', '1271')->value('id');
    RegionAlias::create(['source' => 'WFP', 'raw_name' => 'Bandung Raya', 'region_id' => $bandung]);
    RegionAlias::create(['source' => 'PIHPS_MIRROR', 'raw_name' => 'Bandung Raya', 'region_id' => $medan]);

    expect((new RegionResolver('WFP'))->resolve('Bandung Raya'))->toBe($bandung)
        ->and((new RegionResolver('PIHPS_MIRROR'))->resolve('Bandung Raya'))->toBe($medan)
        ->and((new RegionResolver('BI_PIHPS'))->resolve('Bandung Raya'))->toBeNull();
});
