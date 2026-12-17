<?php

use App\Models\Commodity;
use App\Models\PriceObservation;
use App\Models\Region;
use App\Models\User;
use Database\Seeders\ReferenceSeeder;

function seedReference(): void
{
    (new ReferenceSeeder)->run();
}

function admin(): User
{
    return User::factory()->create(['role' => User::ROLE_ADMIN]);
}

/** Insert a weekday price series ending today: one price per working day. */
function priceSeries(Region $region, Commodity $commodity, array $prices, string $source = 'BI_PIHPS'): void
{
    $day = now('Asia/Jakarta')->startOfDay();
    $dates = [];
    while (count($dates) < count($prices)) {
        if (! $day->isWeekend()) {
            $dates[] = $day->toDateString();
        }
        $day = $day->subDay();
    }
    $dates = array_reverse($dates);
    foreach ($prices as $i => $price) {
        PriceObservation::create([
            'region_id' => $region->id, 'commodity_id' => $commodity->id,
            'observed_on' => $dates[$i], 'price_idr' => $price, 'source' => $source,
        ]);
    }
}
