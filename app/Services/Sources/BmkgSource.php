<?php

namespace App\Services\Sources;

use Carbon\CarbonImmutable as Carbon;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;

/** BMKG three-day forecast. Stored as kind FORECAST and never used as history. */
class BmkgSource implements Source
{
    public function key(): string
    {
        return 'BMKG';
    }

    public function domain(): string
    {
        return 'cuaca';
    }

    public function label(): string
    {
        return 'BMKG (prakiraan)';
    }

    public function fetch(Collection $regions, int $days): array
    {
        $rows = [];
        $targets = $regions->whereNotNull('bmkg_adm4_code');
        $failures = 0;
        foreach ($targets as $region) {
            try {
                $response = Http::timeout(20)->retry(1, 1000, throw: false)
                    ->get(config('nusapulse.sources.bmkg'), ['adm4' => $region->bmkg_adm4_code]);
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

        if ($targets->isNotEmpty() && $failures === $targets->count()) {
            throw new SourceException('BMKG tidak bisa diakses.');
        }

        return $rows;
    }

    /**
     * Hourly blocks are grouped into local (WIB) days.
     *
     * @param  array<string, mixed>  $payload
     * @return list<array<string, mixed>>
     */
    public function parse(array $payload, int $regionId): array
    {
        $days = [];
        foreach ($payload['data'] ?? [] as $block) {
            foreach ($block['cuaca'] ?? [] as $chunk) {
                foreach ($chunk as $hour) {
                    if (empty($hour['datetime'])) {
                        continue;
                    }
                    $date = Carbon::parse($hour['datetime'])->setTimezone('Asia/Jakarta')->toDateString();
                    $days[$date]['rain'][] = (float) ($hour['tp'] ?? 0);
                    $days[$date]['temp'][] = (float) ($hour['t'] ?? 0);
                    $days[$date]['hu'][] = (float) ($hour['hu'] ?? 0);
                }
            }
        }

        $rows = [];
        foreach ($days as $date => $values) {
            $rows[] = [
                'region_id' => $regionId,
                'observed_on' => $date,
                'rainfall_mm' => round(array_sum($values['rain']), 2),
                'temp_avg_c' => round(array_sum($values['temp']) / count($values['temp']), 2),
                'humidity_pct' => round(array_sum($values['hu']) / count($values['hu']), 2),
                'kind' => 'FORECAST',
            ];
        }

        return $rows;
    }
}
