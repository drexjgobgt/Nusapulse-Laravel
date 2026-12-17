<?php

namespace App\Services\Sources;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;

/** NASA POWER gridded daily estimates, lagging a few days behind today. */
class NasaPowerSource implements Source
{
    public function key(): string
    {
        return 'NASA_POWER';
    }

    public function domain(): string
    {
        return 'cuaca';
    }

    public function label(): string
    {
        return 'NASA POWER';
    }

    public function fetch(Collection $regions, int $days): array
    {
        $end = now('Asia/Jakarta')->subDays(3);
        $start = $end->subDays($days - 1);
        $rows = [];
        $failures = 0;
        foreach ($regions as $region) {
            try {
                $response = Http::timeout(45)->retry(1, 1000, throw: false)->get(config('nusapulse.sources.nasa_power'), [
                    'parameters' => 'PRECTOTCORR,T2M,RH2M',
                    'community' => 'AG',
                    'longitude' => $region->longitude,
                    'latitude' => $region->latitude,
                    'start' => $start->format('Ymd'),
                    'end' => $end->format('Ymd'),
                    'format' => 'JSON',
                ]);
            } catch (ConnectionException) {
                $failures++;

                continue;
            }
            if (! $response->successful()) {
                $failures++;

                continue;
            }
            $rows = [...$rows, ...$this->parse($response->json() ?? [], $region->id)];
        }

        if ($regions->isNotEmpty() && $failures === $regions->count()) {
            throw new SourceException('NASA POWER tidak bisa diakses.');
        }

        return $rows;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return list<array<string, mixed>>
     */
    public function parse(array $payload, int $regionId): array
    {
        $parameters = $payload['properties']['parameter'] ?? [];
        $rows = [];
        foreach ($parameters['PRECTOTCORR'] ?? [] as $day => $rain) {
            $temp = $parameters['T2M'][$day] ?? -999;
            $humidity = $parameters['RH2M'][$day] ?? -999;
            // -999 is the NASA POWER fill value for "no data".
            if ($rain === null || $rain < 0 || $temp == -999 || $humidity == -999) {
                continue;
            }
            $rows[] = [
                'region_id' => $regionId,
                'observed_on' => substr($day, 0, 4).'-'.substr($day, 4, 2).'-'.substr($day, 6, 2),
                'rainfall_mm' => $rain,
                'temp_avg_c' => $temp,
                'humidity_pct' => $humidity,
                'kind' => 'GRIDDED_ESTIMATE',
            ];
        }

        return $rows;
    }
}
