<?php

use App\Models\Commodity;
use App\Services\Sources\BiPihpsSource;
use App\Services\Sources\BmkgSource;
use App\Services\Sources\GoogleNewsSource;
use App\Services\Sources\NasaPowerSource;

beforeEach(fn () => seedReference());

it('reads BI PIHPS grids: commodity rows only, thousands separators, missing days skipped', function () {
    $commodities = Commodity::whereNotNull('bi_commodity_id')->get()
        ->keyBy(fn ($c) => mb_strtolower($c->name));
    $data = [
        ['level' => 1, 'name' => 'Beras', '15/12/2026' => '14,000'],
        ['level' => 2, 'name' => 'Cabai Rawit Merah', '15/12/2026' => '87,750', '16/12/2026' => '-', '17/12/2026' => '90,000'],
    ];

    $rows = (new BiPihpsSource)->parse($data, 7, $commodities);

    expect($rows)->toHaveCount(2)
        ->and($rows[0])->toMatchArray([
            'region_id' => 7, 'observed_on' => '2026-12-15', 'price_idr' => 87750.0,
            'commodity_id' => Commodity::where('name', 'Cabai Rawit Merah')->value('id'),
        ]);
});

it('groups BMKG hourly forecasts into local days and labels them as forecast', function () {
    $payload = ['data' => [['cuaca' => [[
        ['datetime' => '2026-12-17T00:00:00Z', 'tp' => 1.5, 't' => 26, 'hu' => 80],
        ['datetime' => '2026-12-17T03:00:00Z', 'tp' => 2.5, 't' => 30, 'hu' => 70],
        ['datetime' => '2026-12-17T18:00:00Z', 'tp' => 0, 't' => 24, 'hu' => 90],
    ]]]]];

    $rows = (new BmkgSource)->parse($payload, 3);

    // 18:00 UTC is 01:00 WIB the next day.
    expect($rows)->toHaveCount(2)
        ->and($rows[0])->toMatchArray(['observed_on' => '2026-12-17', 'rainfall_mm' => 4.0, 'temp_avg_c' => 28.0, 'kind' => 'FORECAST'])
        ->and($rows[1]['observed_on'])->toBe('2026-12-18');
});

it('drops NASA POWER fill values', function () {
    $payload = ['properties' => ['parameter' => [
        'PRECTOTCORR' => ['20261215' => 12.3, '20261216' => -999],
        'T2M' => ['20261215' => 27.1, '20261216' => 26.0],
        'RH2M' => ['20261215' => 81.0, '20261216' => 80.0],
    ]]];

    $rows = (new NasaPowerSource)->parse($payload, 1);

    expect($rows)->toHaveCount(1)->and($rows[0]['observed_on'])->toBe('2026-12-15');
});

it('keeps only http links from news feeds', function () {
    $xml = '<rss><channel>'
        .'<item><title>Harga cabai naik</title><link>https://example.id/a</link><pubDate>Tue, 15 Dec 2026</pubDate></item>'
        .'<item><title>Jebakan</title><link>javascript:alert(1)</link></item>'
        .'</channel></rss>';

    $items = (new GoogleNewsSource)->parse($xml);

    expect($items)->toHaveCount(1)->and($items[0]['link'])->toBe('https://example.id/a');
    expect((new GoogleNewsSource)->parse('not xml'))->toBe([]);
});
