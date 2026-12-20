<?php

use App\Models\Commodity;
use App\Models\PriceMetric;
use App\Models\Region;
use App\Models\User;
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

it('ranks only complete regions and separates partial and missing ones', function () {
    seedReference();
    $beras = Commodity::where('name', 'Beras Kualitas Medium I')->first();
    $telur = Commodity::where('name', 'Telur Ayam Ras Segar')->first();
    $data = [
        'Kota Bandung' => [[$beras, 15000], [$telur, 31000]],
        'Kota Surabaya' => [[$beras, 14000], [$telur, 30000]],
        'Kab. Jember' => [[$beras, 14500]],
    ];
    foreach ($data as $regionName => $prices) {
        $region = Region::where('name', $regionName)->first();
        foreach ($prices as [$commodity, $price]) {
            PriceMetric::create(['region_id' => $region->id, 'commodity_id' => $commodity->id, 'observed_on' => '2026-12-17', 'price_idr' => $price, 'source' => 'BI_PIHPS']);
        }
    }
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $regions = collect(app(BasketBuilder::class)->build($bandung, [$beras->id => 2, $telur->id => 1])['regions'])->keyBy('name');

    expect($regions['Kota Surabaya'])->toMatchArray(['total' => 58000, 'items_available' => 2, 'items_total' => 2, 'complete' => true])
        ->and($regions['Kota Bandung'])->toMatchArray(['total' => 61000, 'complete' => true])
        ->and($regions['Kab. Jember'])->toMatchArray(['total' => 29000, 'items_available' => 1, 'items_total' => 2, 'complete' => false])
        ->and($regions['Kota Medan'])->toMatchArray(['total' => null, 'items_available' => 0, 'complete' => false]);

    $names = array_values(array_filter($regions->keys()->all(), fn ($n) => in_array($n, ['Kota Surabaya', 'Kota Bandung', 'Kab. Jember'])));
    expect($names)->toBe(['Kota Surabaya', 'Kota Bandung', 'Kab. Jember'])
        ->and($regions->keys()->search('Kab. Jember'))->toBeLessThan($regions->keys()->search('Kota Medan'));
});

it('redirects guests from the basket page', function () {
    $this->get(route('basket'))->assertRedirect(route('login'));
});

it('renders the basket page with the family preset by default', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $beras = Commodity::where('name', 'Beras Kualitas Medium I')->first();
    PriceMetric::create(['region_id' => $bandung->id, 'commodity_id' => $beras->id, 'observed_on' => '2026-12-17', 'price_idr' => 15000, 'source' => 'BI_PIHPS']);

    $this->actingAs(User::factory()->create())->get(route('basket'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('keranjang')
            ->where('filters.region', $bandung->id)
            ->where('basket.totals.now', 150000));
});

it('treats an explicit empty quantity map as an empty basket, not the preset', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $beras = Commodity::where('name', 'Beras Kualitas Medium I')->first();
    PriceMetric::create(['region_id' => $bandung->id, 'commodity_id' => $beras->id, 'observed_on' => '2026-12-17', 'price_idr' => 15000, 'source' => 'BI_PIHPS']);

    $this->actingAs(User::factory()->create())
        ->get(route('basket').'?'.http_build_query(['qty' => [$beras->id => 0]]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('basket.items', [])->where('basket.totals.now', 0));
});

it('handles a region with no price data and validates query input', function () {
    seedReference();
    $user = User::factory()->create();
    $deli = Region::where('name', 'Kab. Deli Serdang')->first();

    $this->actingAs($user)->get(route('basket', ['region' => $deli->id]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('basket.totals.now', 0)
            ->where('basket.regions', fn ($regions) => collect($regions)->firstWhere('region_id', $deli->id)['total'] === null));

    $this->actingAs($user)->get(route('basket', ['region' => 99999]))->assertSessionHasErrors('region');
    $this->actingAs($user)->get(route('basket', ['qty' => [1 => -1]]))->assertSessionHasErrors('qty.1');
});

it('ignores unknown commodity keys in quantity input', function () {
    seedReference();
    $bandung = Region::where('name', 'Kota Bandung')->first();
    $beras = Commodity::where('name', 'Beras Kualitas Medium I')->first();
    PriceMetric::create(['region_id' => $bandung->id, 'commodity_id' => $beras->id, 'observed_on' => '2026-12-17', 'price_idr' => 15000, 'source' => 'BI_PIHPS']);

    $this->actingAs(User::factory()->create())
        ->get(route('basket', ['region' => $bandung->id, 'qty' => [$beras->id => 2, 99999 => 'abc', 'x' => -5]]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('keranjang')
            ->where('filters.qty', [(string) $beras->id => 2])
            ->where('basket.totals.now', 30000));
});
