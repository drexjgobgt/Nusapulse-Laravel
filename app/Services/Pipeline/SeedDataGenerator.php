<?php

namespace App\Services\Pipeline;

use App\Models\Commodity;
use App\Models\PriceObservation;
use App\Models\Region;
use App\Models\WeatherObservation;

/**
 * Deterministic offline data, stored with source SEED, for demos without
 * internet. Pages label it as sample data, and it is ignored as soon as any
 * live price exists.
 */
class SeedDataGenerator
{
    public function generate(int $days = 90): int
    {
        mt_srand(20261217);
        $data = require __DIR__.'/../../../database/data/reference.php';
        $rows = is_array($data) && isset($data['commodities']) && is_array($data['commodities']) ? $data['commodities'] : [];
        $basePrice = [];
        foreach ($rows as $row) {
            if (is_array($row) && isset($row[0], $row[4])) {
                $basePrice[(string) $row[0]] = (int) $row[4];
            }
        }
        $end = now('Asia/Jakarta')->startOfDay();
        $now = now();

        $prices = [];
        $weather = [];
        foreach (Region::all() as $r => $region) {
            $factor = 0.95 + 0.02 * ($r % 6);
            $rain = [];
            for ($d = $days - 1; $d >= 0; $d--) {
                $date = $end->subDays($d);
                $wet = mt_rand(0, 100) < 55;
                $rain[$date->toDateString()] = $wet ? mt_rand(5, 400) / 10 : 0.0;
                $weather[] = [
                    'region_id' => $region->id, 'observed_on' => $date->toDateString(), 'source' => 'SEED',
                    'kind' => 'SAMPLE', 'rainfall_mm' => $rain[$date->toDateString()],
                    'temp_avg_c' => mt_rand(255, 300) / 10, 'humidity_pct' => mt_rand(700, 900) / 10,
                    'created_at' => $now, 'updated_at' => $now,
                ];
            }

            foreach (Commodity::all() as $c => $commodity) {
                $price = ($basePrice[$commodity->name] ?? 20000) * $factor;
                $volatile = str_starts_with($commodity->category, 'Cabai') || $commodity->category === 'Bawang Merah';
                // One injected spike per volatile series, so the sample shows the anomaly flow.
                $spikeAt = $volatile ? 8 + (($r + $c) % 20) : -1;
                for ($d = $days - 1; $d >= 0; $d--) {
                    $date = $end->subDays($d);
                    if ($date->isWeekend()) {
                        continue; // PIHPS publishes on working days only.
                    }
                    $step = (mt_rand(-100, 100) / 10000) * ($volatile ? 2.5 : 0.6);
                    $price = max(5000, $price * (1 + $step));
                    $shown = $d === $spikeAt ? $price * 1.32 : $price;
                    $prices[] = [
                        'region_id' => $region->id, 'commodity_id' => $commodity->id,
                        'observed_on' => $date->toDateString(), 'price_idr' => round($shown / 50) * 50,
                        'source' => PriceObservation::SEED, 'source_unit' => $commodity->unit,
                        'created_at' => $now, 'updated_at' => $now,
                    ];
                }
            }
        }

        foreach (array_chunk($prices, 500) as $chunk) {
            PriceObservation::upsert($chunk, ['region_id', 'commodity_id', 'observed_on', 'source'], ['price_idr', 'updated_at']);
        }
        foreach (array_chunk($weather, 500) as $chunk) {
            WeatherObservation::upsert($chunk, ['region_id', 'observed_on', 'source'], ['rainfall_mm', 'temp_avg_c', 'humidity_pct', 'updated_at']);
        }

        return count($prices);
    }
}
