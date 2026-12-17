<?php

namespace App\Services\Sources;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;

/** Open-Meteo daily history. forecast_days=0 so no forecast is stored as history. */
class OpenMeteoSource implements Source
{
    public function key(): string
    {
        return 'OPEN_METEO';
    }

    public function domain(): string
    {
        return 'cuaca';
    }

    public function label(): string
    {
        return 'Open-Meteo';
    }

    public function fetch(Collection $regions, int $days): array
    {
        $rows = [];
        $failures = 0;
        foreach ($regions as $region) {
            try {
                $response = Http::timeout(30)->retry(2, 1000, throw: false)->get(config('nusapulse.sources.open_meteo'), [
                    'latitude' => $region->latitude,
                    'longitude' => $region->longitude,
                    'past_days' => min($days, 92),
                    'forecast_days' => 0,
                    'daily' => 'precipitation_sum,temperature_2m_mean,relative_humidity_2m_mean',
                    'timezone' => 'Asia/Jakarta',
                ]);
            } catch (ConnectionException) {
                $failures++;

                continue;
            }
            if (! $response->successful()) {
                $failures++;

                continue;
            }
            $rows = [...$rows, ...$this->parse($response->json('daily') ?? [], $region->id)];
        }

        if ($regions->isNotEmpty() && $failures === $regions->count()) {
            throw new SourceException('Open-Meteo tidak bisa diakses.');
        }

        return $rows;
    }

    /**
     * @param  array<string, list<mixed>>  $daily
     * @return list<array<string, mixed>>
     */
    public function parse(array $daily, int $regionId): array
    {
        $rows = [];
        foreach ($daily['time'] ?? [] as $i => $date) {
            $rows[] = [
                'region_id' => $regionId,
                'observed_on' => $date,
                'rainfall_mm' => $daily['precipitation_sum'][$i] ?? null,
                'temp_avg_c' => $daily['temperature_2m_mean'][$i] ?? null,
                'humidity_pct' => $daily['relative_humidity_2m_mean'][$i] ?? null,
                'kind' => 'MODEL_ESTIMATE',
            ];
        }

        return $rows;
    }
}
