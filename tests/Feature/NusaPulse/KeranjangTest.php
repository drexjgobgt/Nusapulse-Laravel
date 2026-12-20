<?php

use App\Models\Commodity;
use App\Models\PriceMetric;
use App\Models\Region;
use App\Services\Basket\BasketBuilder;

it('computes basket totals and 7/30 day baselines from latest observations', function () {
    seedReference();
    [$bandung, $beras, $telur, $minyak] = [
        Region::where('name', 'Kota Bandung')->first(),
        Commodity::where('name', 'Beras Kualitas Medium I')->first(),
        Commodity::where('name', 'Telur Ayam Ras Segar')->first(),
        Commodity::where('name', 'Minyak Goreng Kemasan Bermerk 1')->first(),
    ];
    $rows = [
        [$beras, '2026-11-17', 13500], [$telur, '2026-11-17', 29000],
        [$beras, '2026-12-10', 14000], [$telur, '2026-12-10', 30000],
        [$beras, '2026-12-17', 15000], [$telur, '2026-12-17', 31000],
        [$minyak, '2026-11-01', 50000], [$minyak, '2026-12-17', 50000],
    ];
    foreach ($rows as [$c, $date, $price]) {
        PriceMetric::create(['region_id' => $bandung->id, 'commodity_id' => $c->id, 'observed_on' => $date, 'price_idr' => $price, 'source' => 'BI_PIHPS']);
    }
    $qty = [$beras->id => 2, $telur->id => 1, $minyak->id => 1, 9999 => 1];
    $b = app(BasketBuilder::class)->build($bandung, $qty);
    $items = collect($b['items'])->keyBy('commodity_id');

    expect($b['as_of'])->toBe('2026-12-17')
        ->and($b['totals']['now'])->toBe(111000)
        ->and($b['totals']['week'])->toMatchArray(['now' => 61000, 'before' => 58000, 'change' => 3000, 'pct' => 5.2, 'items' => 2])
        ->and($b['totals']['month'])->toMatchArray(['now' => 61000, 'before' => 56000, 'change' => 5000, 'pct' => 8.9, 'items' => 2])
        ->and($items[$beras->id])->toMatchArray(['qty' => 2.0, 'price' => 15000, 'price7' => 14000, 'price30' => 13500, 'change7_pct' => 7.1, 'change30_pct' => 11.1, 'contribution7' => 2000])
        ->and($items[$minyak->id]['price7'])->toBeNull()
        ->and($items[$minyak->id]['contribution7'])->toBeNull()
        ->and($b['items'])->toHaveCount(3);
});

it('lists a commodity with no price in the region as unavailable', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $cabai = Commodity::where('name', 'Cabai Rawit Merah')->first();
    $b = app(BasketBuilder::class)->build($bandung, [$cabai->id => 1]);
    expect($b['items'])->toBe([])
        ->and($b['unavailable'])->toBe([['commodity_id' => $cabai->id, 'name' => 'Cabai Rawit Merah']])
        ->and($b['totals']['now'])->toBe(0);
});

it('resolves the family preset by commodity name', function () {
    seedReference();
    $preset = app(BasketBuilder::class)->presetQuantities();
    $id = Commodity::where('name', 'Beras Kualitas Medium I')->value('id');
    expect($preset)->toHaveCount(8)
        ->and((float) $preset[$id])->toBe(10.0)
        ->and((float) $preset[Commodity::where('name', 'Cabai Rawit Merah')->value('id')])->toBe(0.25);
});

it('carries prices forward into a 30 day series when every item is known', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $beras = Commodity::where('name', 'Beras Kualitas Medium I')->first();
    $telur = Commodity::where('name', 'Telur Ayam Ras Segar')->first();
    foreach ([[$beras, '2026-11-17', 13500], [$telur, '2026-11-17', 29000], [$beras, '2026-12-17', 15000], [$telur, '2026-12-17', 31000]] as [$c, $d, $p]) {
        PriceMetric::create(['region_id' => $bandung->id, 'commodity_id' => $c->id, 'observed_on' => $d, 'price_idr' => $p, 'source' => 'BI_PIHPS']);
    }
    $series = app(BasketBuilder::class)->build($bandung, [$beras->id => 2, $telur->id => 1])['series'];
    expect($series)->toHaveCount(30)
        ->and($series[0])->toBe(['date' => '2026-11-18', 'total' => 56000])
        ->and($series[29])->toBe(['date' => '2026-12-17', 'total' => 61000]);
});

it('leaves series dates null before every basket item has a price', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $beras = Commodity::where('name', 'Beras Kualitas Medium I')->first();
    $telur = Commodity::where('name', 'Telur Ayam Ras Segar')->first();
    foreach ([[$beras, '2026-11-17', 13500], [$telur, '2026-12-16', 30000], [$beras, '2026-12-17', 15000]] as [$c, $d, $p]) {
        PriceMetric::create(['region_id' => $bandung->id, 'commodity_id' => $c->id, 'observed_on' => $d, 'price_idr' => $p, 'source' => 'BI_PIHPS']);
    }
    $series = app(BasketBuilder::class)->build($bandung, [$beras->id => 2, $telur->id => 1])['series'];
    expect($series[0])->toBe(['date' => '2026-11-18', 'total' => null])
        ->and(collect($series)->firstWhere('date', '2026-12-15')['total'])->toBeNull()
        ->and(collect($series)->firstWhere('date', '2026-12-16')['total'])->toBe(57000);
});
