<?php

namespace App\Services\Pipeline;

use App\Models\PriceMetric;
use App\Models\PriceObservation;
use App\Models\WeatherObservation;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Builds one daily metric row per region, commodity and date.
 *
 * Fix over the Python version: day-on-day and week-on-week changes compare with
 * the latest price at or before t-1 / t-7 (within a tolerance), because PIHPS has
 * no weekend or holiday rows and an exact-date lookup left Monday changes empty.
 */
class MetricsBuilder
{
    public function rebuild(): int
    {
        $prices = $this->preferredPrices();
        $rain = $this->dailyRain();
        $now = now();

        $rows = [];
        foreach ($prices as $key => $series) {
            [$regionId, $commodityId] = array_map('intval', explode(':', $key));
            ksort($series);
            foreach ($this->score($series, $rain[$regionId] ?? []) as $date => $metric) {
                $rows[] = [
                    'region_id' => $regionId,
                    'commodity_id' => $commodityId,
                    'observed_on' => $date,
                    ...$metric,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        DB::transaction(function () use ($rows) {
            // Upsert keeps metric ids stable, so anomaly explanations stay attached.
            foreach (array_chunk($rows, 500) as $chunk) {
                PriceMetric::upsert($chunk, ['region_id', 'commodity_id', 'observed_on'], [
                    'price_idr', 'source', 'dod_pct', 'wow_pct', 'mean_30', 'std_30',
                    'z_score', 'rainfall_7d', 'rainfall_14d', 'is_anomaly', 'updated_at',
                ]);
            }
            // Metrics whose source rows were removed (e.g. seed data after live data arrived).
            $keep = collect($rows)->map(fn ($r) => "{$r['region_id']}:{$r['commodity_id']}:{$r['observed_on']}")->flip();
            PriceMetric::query()->select(['id', 'region_id', 'commodity_id', 'observed_on'])->chunkById(1000, function ($metrics) use ($keep) {
                $stale = $metrics->filter(fn ($m) => ! $keep->has("{$m->region_id}:{$m->commodity_id}:{$m->observed_on->toDateString()}"));
                if ($stale->isNotEmpty()) {
                    PriceMetric::whereIn('id', $stale->pluck('id'))->delete();
                }
            });
        });

        return count($rows);
    }

    /**
     * One price per region, commodity and date, by source priority. SEED rows are
     * ignored entirely once any live price exists.
     *
     * @return array<string, array<string, array{price: float, source: string}>>
     */
    private function preferredPrices(): array
    {
        $hasLive = PriceObservation::where('source', '!=', PriceObservation::SEED)->exists();
        $priority = PriceObservation::PRIORITY;

        $series = [];
        PriceObservation::query()
            ->when($hasLive, fn ($q) => $q->where('source', '!=', PriceObservation::SEED))
            ->orderBy('id')
            ->select(['id', 'region_id', 'commodity_id', 'observed_on', 'price_idr', 'source'])
            ->chunkById(5000, function ($chunk) use (&$series, $priority) {
                foreach ($chunk as $row) {
                    $key = "{$row->region_id}:{$row->commodity_id}";
                    $date = $row->observed_on->toDateString();
                    $current = $series[$key][$date] ?? null;
                    if (! $current || ($priority[$row->source] ?? 1) > ($priority[$current['source']] ?? 1)) {
                        $series[$key][$date] = ['price' => (float) $row->price_idr, 'source' => $row->source];
                    }
                }
            });

        return $series;
    }

    /** @return array<int, array<string, float>> rainfall by region and date, history sources only */
    private function dailyRain(): array
    {
        $priority = WeatherObservation::HISTORY_PRIORITY;
        $hasLive = WeatherObservation::whereIn('source', ['OPEN_METEO', 'NASA_POWER'])->exists();
        $rain = [];
        $chosen = [];
        WeatherObservation::query()
            ->where('kind', '!=', 'FORECAST')
            ->when($hasLive, fn ($q) => $q->where('source', '!=', 'SEED'))
            ->whereNotNull('rainfall_mm')
            ->select(['id', 'region_id', 'observed_on', 'rainfall_mm', 'source'])
            ->chunkById(5000, function ($chunk) use (&$rain, &$chosen, $priority) {
                foreach ($chunk as $row) {
                    $date = $row->observed_on->toDateString();
                    $rank = $priority[$row->source] ?? 0;
                    if (($chosen[$row->region_id][$date] ?? -1) < $rank) {
                        $chosen[$row->region_id][$date] = $rank;
                        $rain[$row->region_id][$date] = (float) $row->rainfall_mm;
                    }
                }
            });

        return $rain;
    }

    /**
     * @param  array<string, array{price: float, source: string}>  $series  sorted by date
     * @param  array<string, float>  $rain
     * @return array<string, array<string, mixed>>
     */
    public function score(array $series, array $rain): array
    {
        $dates = array_keys($series);
        // Whole days since the epoch: integer arithmetic instead of date objects in the inner loops.
        $days = array_map(fn ($d) => intdiv(CarbonImmutable::parse($d, 'UTC')->getTimestamp(), 86400), $dates);
        $prices = array_map(fn ($d) => $series[$d]['price'], $dates);
        $minHistory = config('nusapulse.min_history');
        $out = [];

        foreach ($dates as $i => $date) {
            $price = $prices[$i];

            // Previous 30 calendar days, excluding today.
            $window = [];
            for ($j = $i - 1; $j >= 0 && $days[$j] >= $days[$i] - 30; $j--) {
                $window[] = $prices[$j];
            }
            $mean = $std = $z = null;
            if (count($window) >= $minHistory) {
                $mean = array_sum($window) / count($window);
                $variance = array_sum(array_map(fn ($p) => ($p - $mean) ** 2, $window)) / (count($window) - 1);
                $std = sqrt($variance);
                $z = $std > 0 ? ($price - $mean) / $std : null;
            }

            $dod = $this->change($prices, $days, $i, 1, config('nusapulse.dod_tolerance_days'));
            $wow = $this->change($prices, $days, $i, 7, config('nusapulse.wow_tolerance_days'));

            // A flat history has no z-score; leaving the flat band still counts.
            $flatMoved = $std !== null && $std == 0.0 && abs($price - $mean) > 0.0;
            $isAnomaly = (($z !== null && $z > config('nusapulse.z_threshold')) || $flatMoved)
                && $wow !== null && $wow >= config('nusapulse.wow_threshold');

            $out[$date] = [
                'price_idr' => $price,
                'source' => $series[$date]['source'],
                'dod_pct' => $dod === null ? null : round($dod, 4),
                'wow_pct' => $wow === null ? null : round($wow, 4),
                'mean_30' => $mean === null ? null : round($mean, 4),
                'std_30' => $std === null ? null : round($std, 4),
                'z_score' => $z === null ? null : round($z, 4),
                'rainfall_7d' => $this->rainSum($rain, $days[$i], 7),
                'rainfall_14d' => $this->rainSum($rain, $days[$i], 14),
                'is_anomaly' => $isAnomaly,
            ];
        }

        return $out;
    }

    /**
     * Percent change against the latest price dated between t-lag-tolerance and t-lag.
     *
     * @param  list<float>  $prices
     * @param  list<int>  $days
     */
    private function change(array $prices, array $days, int $i, int $lag, int $tolerance): ?float
    {
        $target = $days[$i] - $lag;
        for ($j = $i - 1; $j >= 0; $j--) {
            if ($days[$j] > $target) {
                continue;
            }
            if ($days[$j] < $target - $tolerance || $prices[$j] <= 0) {
                return null;
            }

            return ($prices[$i] / $prices[$j] - 1) * 100;
        }

        return null;
    }

    /**
     * Rain total over the last N days; null unless every day is present.
     *
     * @param  array<string, float>  $rain
     */
    private function rainSum(array $rain, int $day, int $span): ?float
    {
        $total = 0.0;
        for ($k = 0; $k < $span; $k++) {
            $date = gmdate('Y-m-d', ($day - $k) * 86400);
            if (! array_key_exists($date, $rain)) {
                return null;
            }
            $total += $rain[$date];
        }

        return round($total, 2);
    }
}
