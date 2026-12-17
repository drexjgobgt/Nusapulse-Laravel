<?php

namespace App\Services\Pipeline;

use App\Models\Commodity;
use App\Models\Region;
use Carbon\CarbonImmutable as Carbon;
use Throwable;

/**
 * Validates raw rows. Bad rows are returned with the rules they broke so they
 * can be quarantined instead of silently dropped.
 */
class QualityGate
{
    /** @var array<string, Commodity> */
    private array $commoditiesByName = [];

    /** @var array<int, Commodity> */
    private array $commoditiesById = [];

    /** @var array<int, true> */
    private array $regionIds = [];

    public function __construct(private RegionResolver $resolver)
    {
        foreach (Commodity::all() as $commodity) {
            $this->commoditiesByName[RegionResolver::normalize($commodity->name)] = $commodity;
            $this->commoditiesById[$commodity->id] = $commodity;
        }
        foreach (Region::pluck('id') as $id) {
            $this->regionIds[$id] = true;
        }
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @return array{0: list<array<string, mixed>>, 1: list<array{payload: array<string, mixed>, rules: string}>}
     */
    public function prices(array $rows): array
    {
        $valid = [];
        $rejected = [];
        foreach ($rows as $row) {
            $rules = [];

            $regionId = $row['region_id'] ?? $this->resolver->resolve($row['location'] ?? null);
            if (! $regionId || ! isset($this->regionIds[$regionId])) {
                $rules[] = 'UNMAPPED_REGION';
            }

            $commodity = isset($row['commodity_id']) ? ($this->commoditiesById[$row['commodity_id']] ?? null)
                : ($this->commoditiesByName[RegionResolver::normalize($row['commodity'] ?? '')] ?? null);
            if (! $commodity) {
                $rules[] = 'UNKNOWN_COMMODITY';
            }

            // Units are compared, never converted: kg and litre are not interchangeable.
            $unit = $row['unit'] ?? null;
            if ($commodity && $unit && mb_strtolower($unit) !== mb_strtolower($commodity->unit)) {
                $rules[] = 'UNIT_MISMATCH';
            }

            $price = is_numeric($row['price_idr'] ?? null) ? (float) $row['price_idr'] : null;
            if ($price === null || $price < config('nusapulse.price_min') || $price > config('nusapulse.price_max')) {
                $rules[] = 'PRICE_OUT_OF_RANGE';
            }

            $date = $this->date($row['observed_on'] ?? null);
            if (! $date) {
                $rules[] = 'BAD_DATE';
            }

            if ($rules) {
                $rejected[] = ['payload' => $row, 'rules' => implode(',', $rules)];

                continue;
            }

            $valid[] = [
                'region_id' => $regionId,
                'commodity_id' => $commodity->id,
                'observed_on' => $date,
                'price_idr' => round($price, 2),
                'source_unit' => $unit,
            ];
        }

        return [$valid, $rejected];
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @return array{0: list<array<string, mixed>>, 1: list<array{payload: array<string, mixed>, rules: string}>}
     */
    public function weather(array $rows): array
    {
        $valid = [];
        $rejected = [];
        foreach ($rows as $row) {
            $rules = [];
            if (empty($row['region_id']) || ! isset($this->regionIds[$row['region_id']])) {
                $rules[] = 'UNMAPPED_REGION';
            }
            $rain = $row['rainfall_mm'] ?? null;
            if (! is_numeric($rain) || $rain < 0 || $rain > config('nusapulse.rain_max')) {
                $rules[] = 'RAINFALL_OUT_OF_RANGE';
            }
            $temp = $row['temp_avg_c'] ?? null;
            if (! is_numeric($temp) || $temp < config('nusapulse.temp_min') || $temp > config('nusapulse.temp_max')) {
                $rules[] = 'TEMPERATURE_OUT_OF_RANGE';
            }
            $humidity = $row['humidity_pct'] ?? null;
            if ($humidity !== null && (! is_numeric($humidity) || $humidity < 0 || $humidity > 100)) {
                $rules[] = 'HUMIDITY_OUT_OF_RANGE';
            }
            $date = $this->date($row['observed_on'] ?? null);
            if (! $date) {
                $rules[] = 'BAD_DATE';
            }

            if ($rules) {
                $rejected[] = ['payload' => $row, 'rules' => implode(',', $rules)];

                continue;
            }

            $valid[] = [
                'region_id' => $row['region_id'],
                'observed_on' => $date,
                'rainfall_mm' => round((float) $rain, 2),
                'temp_avg_c' => round((float) $temp, 2),
                'humidity_pct' => $humidity === null ? null : round((float) $humidity, 2),
                'kind' => $row['kind'] ?? 'OBSERVATION',
            ];
        }

        return [$valid, $rejected];
    }

    private function date(mixed $value): ?string
    {
        if (! is_string($value) || ! preg_match('/^\d{4}-\d{2}-\d{2}/', $value)) {
            return null;
        }
        try {
            $date = Carbon::parse(substr($value, 0, 10));
        } catch (Throwable) {
            return null;
        }

        return $date->toDateString() === substr($value, 0, 10) ? $date->toDateString() : null;
    }
}
