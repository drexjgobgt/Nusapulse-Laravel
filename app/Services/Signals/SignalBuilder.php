<?php

namespace App\Services\Signals;

use App\Models\Commodity;
use App\Models\PriceMetric;
use App\Models\Region;
use App\Models\WeatherObservation;
use Carbon\CarbonImmutable;

/** Builds a transparent, indicative pressure score per region from stored data. */
class SignalBuilder
{
    private const WEIGHTS = ['price' => 50, 'anomaly' => 30, 'rain' => 20];

    private const RISING_THRESHOLD_PCT = 5.0;

    private const RISING_SHARE_FULL_PCT = 50.0;

    private const ANOMALY_FULL_COUNT = 5;

    private const RAIN_FULL_MM = 150.0;

    private const WASPADA_MIN = 60;

    private const PERHATIAN_MIN = 30;

    private const WINDOW_DAYS = 7;

    /**
     * @return array{
     *     signals: list<array<string, mixed>>,
     *     summary: array<string, int>,
     *     latest_price_date: ?string,
     *     weather_through: ?string,
     *     methodology: array<string, mixed>
     * }
     */
    public function build(): array
    {
        $latestRaw = PriceMetric::query()
            ->selectRaw('region_id, max(observed_on) as latest_on')
            ->groupBy('region_id')
            ->pluck('latest_on', 'region_id');

        $latestByRegion = [];
        foreach ($latestRaw as $regionId => $date) {
            $latestByRegion[(int) $regionId] = substr((string) $date, 0, 10);
        }

        $latestPriceDate = $latestByRegion === [] ? null : max($latestByRegion);
        $earliest = $latestByRegion === []
            ? null
            : CarbonImmutable::parse(min($latestByRegion), 'UTC')
                ->subDays(self::WINDOW_DAYS - 1)->toDateString();

        $byRegion = [];
        if ($earliest !== null) {
            PriceMetric::query()
                ->whereDate('observed_on', '>=', $earliest)
                ->whereDate('observed_on', '<=', $latestPriceDate)
                ->orderBy('observed_on')
                ->orderBy('id')
                ->get(['id', 'region_id', 'commodity_id', 'observed_on', 'wow_pct', 'is_anomaly'])
                ->each(function (PriceMetric $metric) use (&$byRegion) {
                    $byRegion[$metric->region_id][] = $metric;
                });
        }

        $rain = WeatherObservation::dailyRainByRegion();
        $weatherThrough = null;
        foreach ($rain as $dates) {
            foreach (array_keys($dates) as $date) {
                if ($weatherThrough === null || $date > $weatherThrough) {
                    $weatherThrough = $date;
                }
            }
        }
        $rainStart = $weatherThrough !== null
            ? CarbonImmutable::parse($weatherThrough, 'UTC')->subDays(self::WINDOW_DAYS - 1)->toDateString()
            : null;

        $commodityNames = Commodity::pluck('name', 'id');
        $regions = Region::orderBy('name')->get(['id', 'name']);

        $signals = [];
        $summary = ['waspada' => 0, 'perhatian' => 0, 'normal' => 0, 'nodata' => 0];

        foreach ($regions as $region) {
            $priceDate = $latestByRegion[$region->id] ?? null;
            $rows = $byRegion[$region->id] ?? [];

            $latestRows = $priceDate === null
                ? []
                : array_values(array_filter(
                    $rows,
                    fn (PriceMetric $m) => $m->observed_on->toDateString() === $priceDate,
                ));

            $tracked = 0;
            $rising = 0;
            foreach ($latestRows as $metric) {
                if ($metric->wow_pct === null) {
                    continue;
                }
                $tracked++;
                if ((float) $metric->wow_pct >= self::RISING_THRESHOLD_PCT) {
                    $rising++;
                }
            }
            $priceScore = $tracked === 0
                ? null
                : (int) round(min(1, ($rising / $tracked) / (self::RISING_SHARE_FULL_PCT / 100)) * 100);

            $windowStart = $priceDate !== null
                ? CarbonImmutable::parse($priceDate, 'UTC')->subDays(self::WINDOW_DAYS - 1)->toDateString()
                : null;
            $anomalyCount = 0;
            if ($windowStart !== null) {
                foreach ($rows as $metric) {
                    $date = $metric->observed_on->toDateString();
                    if ($metric->is_anomaly && $date >= $windowStart && $date <= $priceDate) {
                        $anomalyCount++;
                    }
                }
            }
            $anomalyScore = (int) round(min(1, $anomalyCount / self::ANOMALY_FULL_COUNT) * 100);

            $mm = null;
            if ($rainStart !== null) {
                $sum = 0.0;
                $found = false;
                foreach ($rain[$region->id] ?? [] as $date => $value) {
                    if ($date >= $rainStart && $date <= $weatherThrough) {
                        $sum += $value;
                        $found = true;
                    }
                }
                $mm = $found ? round($sum, 1) : null;
            }
            $rainScore = $mm === null
                ? null
                : (int) round(min(1, $mm / self::RAIN_FULL_MM) * 100);

            $components = [
                'price' => [
                    'score' => $priceScore,
                    'weight' => self::WEIGHTS['price'],
                    'rising' => $rising,
                    'tracked' => $tracked,
                ],
                'anomaly' => [
                    'score' => $anomalyScore,
                    'weight' => self::WEIGHTS['anomaly'],
                    'count' => $anomalyCount,
                ],
                'rain' => [
                    'score' => $rainScore,
                    'weight' => self::WEIGHTS['rain'],
                    'mm' => $mm,
                ],
            ];

            $available = [];
            foreach ($components as $component) {
                if ($component['score'] !== null) {
                    $available[] = [$component['weight'], $component['score']];
                }
            }

            if ($priceDate === null) {
                $score = null;
                $status = 'nodata';
            } else {
                $weighted = array_sum(array_map(fn ($pair) => $pair[0] * $pair[1], $available));
                $weightTotal = array_sum(array_map(fn ($pair) => $pair[0], $available));
                $score = (int) round($weighted / $weightTotal);
                $status = $score >= self::WASPADA_MIN
                    ? 'waspada'
                    : ($score >= self::PERHATIAN_MIN ? 'perhatian' : 'normal');
            }

            $drivers = [];
            foreach ($latestRows as $metric) {
                if ($metric->wow_pct === null) {
                    continue;
                }
                $drivers[] = [
                    'metric_id' => $metric->id,
                    'commodity_id' => $metric->commodity_id,
                    'commodity' => $commodityNames[$metric->commodity_id] ?? 'Komoditas',
                    'wow' => (float) $metric->wow_pct,
                    'anomaly' => (bool) $metric->is_anomaly,
                ];
            }
            usort($drivers, fn ($a, $b) => $b['wow'] <=> $a['wow'] ?: strcmp($a['commodity'], $b['commodity']));
            $drivers = array_slice($drivers, 0, 3);

            $signals[] = [
                'region_id' => $region->id,
                'region' => $region->name,
                'price_date' => $priceDate,
                'score' => $score,
                'status' => $status,
                'rank' => null,
                'components' => $components,
                'drivers' => $drivers,
            ];

            $summary[$status]++;
        }

        usort($signals, function (array $a, array $b): int {
            $aHas = $a['score'] !== null;
            $bHas = $b['score'] !== null;
            if ($aHas !== $bHas) {
                return $aHas ? -1 : 1;
            }
            if ($aHas) {
                if ($a['score'] !== $b['score']) {
                    return $b['score'] <=> $a['score'];
                }
                $shareA = $a['components']['price']['tracked'] > 0
                    ? $a['components']['price']['rising'] / $a['components']['price']['tracked']
                    : -1;
                $shareB = $b['components']['price']['tracked'] > 0
                    ? $b['components']['price']['rising'] / $b['components']['price']['tracked']
                    : -1;
                if ($shareA !== $shareB) {
                    return $shareB <=> $shareA;
                }
            }

            return strcmp($a['region'], $b['region']);
        });

        $rank = 1;
        foreach ($signals as &$signal) {
            if ($signal['score'] !== null) {
                $signal['rank'] = $rank++;
            }
        }
        unset($signal);

        return [
            'signals' => $signals,
            'summary' => $summary,
            'latest_price_date' => $latestPriceDate,
            'weather_through' => $weatherThrough,
            'methodology' => [
                'weights' => self::WEIGHTS,
                'rising_threshold_pct' => self::RISING_THRESHOLD_PCT,
                'rising_share_full_pct' => self::RISING_SHARE_FULL_PCT,
                'anomaly_full_count' => self::ANOMALY_FULL_COUNT,
                'rain_full_mm' => self::RAIN_FULL_MM,
                'waspada_min' => self::WASPADA_MIN,
                'perhatian_min' => self::PERHATIAN_MIN,
            ],
        ];
    }
}
