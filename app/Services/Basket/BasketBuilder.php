<?php

namespace App\Services\Basket;

use App\Models\Commodity;
use App\Models\PriceMetric;
use App\Models\Region;
use App\Support\Lookups;
use Carbon\CarbonImmutable;

/** Prices a household staple basket from the latest stored metrics. */
class BasketBuilder
{
    /** Staple basket by commodity name: [name, quantity in kg]. */
    private const FAMILY_PRESET = [
        ['Beras Kualitas Medium I', 10],
        ['Daging Ayam Ras Segar', 1],
        ['Telur Ayam Ras Segar', 1],
        ['Bawang Merah Ukuran Sedang', 0.5],
        ['Bawang Putih Ukuran Sedang', 0.25],
        ['Cabai Rawit Merah', 0.25],
        ['Minyak Goreng Kemasan Bermerk 1', 2],
        ['Gula Pasir Kualitas Premium', 1],
    ];

    /** @return array<int, float> commodity id => quantity */
    public function presetQuantities(): array
    {
        $names = array_column(self::FAMILY_PRESET, 0);
        $ids = Commodity::whereIn('name', $names)->pluck('id', 'name');
        $preset = [];
        foreach (self::FAMILY_PRESET as [$name, $qty]) {
            if (isset($ids[$name])) {
                $preset[(int) $ids[$name]] = (float) $qty;
            }
        }

        return $preset;
    }

    /**
     * @param  array<int|string, int|float|string>  $quantities
     * @return array{
     *     as_of: ?string,
     *     items: list<array<string, mixed>>,
     *     unavailable: list<array{commodity_id: int, name: string}>,
     *     totals: array<string, mixed>,
     *     series: list<array{date: string, total: ?int}>,
     *     regions: list<array{region_id: int, name: string, total: ?int, items_available: int, items_total: int, complete: bool}>
     * }
     */
    public function build(Region $region, array $quantities): array
    {
        $active = [];
        foreach ($quantities as $id => $qty) {
            if (is_numeric($id) && is_numeric($qty) && (float) $qty > 0) {
                $active[(int) $id] = (float) $qty;
            }
        }

        $commodities = Commodity::whereIn('id', array_keys($active))->get(['id', 'name', 'category', 'unit'])->keyBy('id');
        $latest = Lookups::latestDate();
        $series = $this->loadSeries(array_keys($active), $latest);

        $items = [];
        $unavailable = [];
        foreach ($active as $id => $qty) {
            $commodity = $commodities->get($id);
            if (! $commodity) {
                continue;
            }
            $history = $series[$region->id][$id] ?? [];
            if ($history === []) {
                $unavailable[] = ['commodity_id' => $id, 'name' => $commodity->name];

                continue;
            }

            $current = end($history);
            $price = (float) $current['price'];
            $priceDate = $current['date'];
            $price7 = $this->baseline($history, $priceDate, 7);
            $price30 = $this->baseline($history, $priceDate, 30);

            $items[] = [
                'commodity_id' => $id,
                'name' => $commodity->name,
                'category' => $commodity->category,
                'unit' => $commodity->unit,
                'qty' => $qty,
                'price' => (int) round($price),
                'price_date' => $priceDate,
                'price7' => $price7 === null ? null : (int) round($price7),
                'price30' => $price30 === null ? null : (int) round($price30),
                'change7_pct' => $this->changePct($price, $price7),
                'change30_pct' => $this->changePct($price, $price30),
                'contribution7' => $price7 === null ? null : (int) round($qty * ($price - $price7)),
            ];
        }

        return [
            'as_of' => $latest,
            'items' => $items,
            'unavailable' => $unavailable,
            'totals' => [
                'now' => (int) round(array_sum(array_map(fn ($i) => $i['qty'] * $i['price'], $items))),
                'week' => $this->comparison($items, 'price7'),
                'month' => $this->comparison($items, 'price30'),
            ],
            'series' => $this->basketSeries($items, $series[$region->id] ?? [], $latest),
            'regions' => $this->regionComparison($active, $commodities->all(), $series),
        ];
    }

    /**
     * @param  array<int, float>  $active
     * @param  array<int, Commodity>  $commodities
     * @param  array<int, array<int, list<array{date: string, price: float}>>>  $series
     * @return list<array{region_id: int, name: string, total: ?int, items_available: int, items_total: int, complete: bool}>
     */
    private function regionComparison(array $active, array $commodities, array $series): array
    {
        $basket = [];
        foreach ($commodities as $id => $commodity) {
            $basket[$id] = $active[$id];
        }
        $totalItems = count($basket);

        $rows = Region::orderBy('name')->get(['id', 'name'])->map(function (Region $region) use ($basket, $totalItems, $series) {
            $subtotal = 0.0;
            $available = 0;
            foreach ($basket as $id => $qty) {
                $history = $series[$region->id][$id] ?? [];
                if ($history === []) {
                    continue;
                }
                $subtotal += $qty * end($history)['price'];
                $available++;
            }

            return [
                'region_id' => $region->id,
                'name' => $region->name,
                'total' => $available > 0 ? (int) round($subtotal) : null,
                'items_available' => $available,
                'items_total' => $totalItems,
                'complete' => $totalItems > 0 && $available === $totalItems,
            ];
        })->all();

        usort($rows, function (array $a, array $b): int {
            $ga = $a['complete'] ? 0 : ($a['total'] !== null ? 1 : 2);
            $gb = $b['complete'] ? 0 : ($b['total'] !== null ? 1 : 2);
            if ($ga !== $gb) {
                return $ga <=> $gb;
            }
            if ($ga === 0 && $a['total'] !== $b['total']) {
                return $a['total'] <=> $b['total'];
            }
            if ($ga === 1) {
                if ($a['items_available'] !== $b['items_available']) {
                    return $b['items_available'] <=> $a['items_available'];
                }
                if ($a['total'] !== $b['total']) {
                    return $a['total'] <=> $b['total'];
                }
            }

            return strcmp($a['name'], $b['name']);
        });

        return $rows;
    }

    /**
     * @param  list<array<string, mixed>>  $items
     * @param  array<int, list<array{date: string, price: float}>>  $regionSeries
     * @return list<array{date: string, total: ?int}>
     */
    private function basketSeries(array $items, array $regionSeries, ?string $latest): array
    {
        if ($items === [] || $latest === null) {
            return [];
        }

        $end = CarbonImmutable::parse($latest, 'UTC');
        $pointers = [];
        foreach ($items as $item) {
            $pointers[$item['commodity_id']] = -1;
        }

        $out = [];
        for ($day = $end->subDays(29); $day <= $end; $day = $day->addDay()) {
            $date = $day->toDateString();
            $total = 0.0;
            $complete = true;
            foreach ($items as $item) {
                $id = $item['commodity_id'];
                $history = $regionSeries[$id] ?? [];
                $p = $pointers[$id];
                while (isset($history[$p + 1]) && $history[$p + 1]['date'] <= $date) {
                    $p++;
                }
                $pointers[$id] = $p;
                if ($p < 0) {
                    $complete = false;

                    continue;
                }
                $total += $item['qty'] * $history[$p]['price'];
            }
            $out[] = ['date' => $date, 'total' => $complete ? (int) round($total) : null];
        }

        return $out;
    }

    /**
     * @param  list<int>  $commodityIds
     * @return array<int, array<int, list<array{date: string, price: float}>>>
     */
    private function loadSeries(array $commodityIds, ?string $latest): array
    {
        if ($commodityIds === [] || $latest === null) {
            return [];
        }

        $series = [];
        PriceMetric::query()
            ->whereIn('commodity_id', $commodityIds)
            ->whereDate('observed_on', '<=', $latest)
            ->orderBy('observed_on')
            ->orderBy('id')
            ->get(['id', 'region_id', 'commodity_id', 'observed_on', 'price_idr'])
            ->each(function (PriceMetric $m) use (&$series) {
                $series[$m->region_id][$m->commodity_id][] = [
                    'date' => $m->observed_on->toDateString(),
                    'price' => (float) $m->price_idr,
                ];
            });

        return $series;
    }

    /** @param list<array{date: string, price: float}> $history */
    private function baseline(array $history, string $priceDate, int $days): ?float
    {
        $target = CarbonImmutable::parse($priceDate, 'UTC')->subDays($days)->toDateString();
        $floor = CarbonImmutable::parse($target, 'UTC')
            ->subDays((int) config('nusapulse.wow_tolerance_days'))
            ->toDateString();

        for ($i = count($history) - 1; $i >= 0; $i--) {
            $date = $history[$i]['date'];
            if ($date > $target) {
                continue;
            }

            return $date >= $floor ? $history[$i]['price'] : null;
        }

        return null;
    }

    private function changePct(float $now, ?float $before): ?float
    {
        return $before !== null && $before > 0 ? round(($now / $before - 1) * 100, 1) : null;
    }

    /**
     * @param  list<array<string, mixed>>  $items
     * @return array{now: int, before: int, change: int, pct: ?float, items: int}
     */
    private function comparison(array $items, string $field): array
    {
        $now = $before = 0.0;
        $count = 0;
        foreach ($items as $item) {
            if ($item[$field] === null) {
                continue;
            }
            $now += $item['qty'] * $item['price'];
            $before += $item['qty'] * $item[$field];
            $count++;
        }
        $change = $now - $before;

        return [
            'now' => (int) round($now),
            'before' => (int) round($before),
            'change' => (int) round($change),
            'pct' => $before > 0 ? round($change / $before * 100, 1) : null,
            'items' => $count,
        ];
    }
}
