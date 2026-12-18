<?php

namespace App\Http\Controllers;

use App\Models\Commodity;
use App\Models\MonthlyMarketPrice;
use App\Models\PriceMetric;
use App\Support\Lookups;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class CompareController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $validated = $request->validate([
            'commodity' => ['nullable', 'integer', 'exists:commodities,id'],
            'date' => ['nullable', 'date'],
        ]);
        $commodity = Commodity::where('id', $validated['commodity'] ?? 0)->first()
            ?? Commodity::where('name', 'Beras Kualitas Medium I')->first()
            ?? Commodity::first();
        $date = $validated['date'] ?? Lookups::latestDate();

        $rows = $commodity && $date ? PriceMetric::with('region:id,name')
            ->where('commodity_id', $commodity->id)->whereDate('observed_on', $date)
            ->orderBy('price_idr')->get()
            ->map(fn (PriceMetric $m) => [
                'region' => $m->region->name,
                'price' => $m->price_idr,
                'wow' => $m->wow_pct === null ? null : round($m->wow_pct, 1),
                'anomaly' => $m->is_anomaly,
                'source' => $m->source,
            ]) : collect();

        $prices = $rows->pluck('price');
        $stats = $prices->isEmpty() ? null : [
            'min' => $prices->min(),
            'max' => $prices->max(),
            'mean' => round($prices->avg()),
            'spread_pct' => $prices->min() > 0 ? round(($prices->max() / $prices->min() - 1) * 100, 1) : null,
        ];

        return Inertia::render('compare', [
            'filters' => ['commodity' => $commodity?->id, 'date' => $date],
            'commodities' => Lookups::commodities(),
            'commodity' => $commodity?->only(['id', 'name', 'unit', 'wfp_name']),
            'rows' => $rows,
            'stats' => $stats,
            'monthly' => $commodity ? $this->monthly($commodity) : [],
        ]);
    }

    /**
     * WFP monthly prices for the commodity: the national average and the mean of
     * the markets in tracked regions, for the last five years.
     *
     * @return list<array{month: string, national: ?float, regions: ?float}>
     */
    private function monthly(Commodity $commodity): array
    {
        if (! $commodity->wfp_name) {
            return [];
        }
        $since = now()->subYears(5)->startOfMonth()->toDateString();
        $rows = MonthlyMarketPrice::where('commodity_id', $commodity->id)
            ->whereDate('month', '>=', $since)
            ->where('unit', 'KG')
            ->groupBy('month')
            ->orderBy('month')
            ->get([
                'month',
                DB::raw('avg(case when region_id is null then price_idr end) as national'),
                DB::raw('avg(case when region_id is not null then price_idr end) as regions'),
            ]);

        return array_values($rows->map(fn ($r) => [
            'month' => substr((string) $r->getRawOriginal('month'), 0, 7),
            'national' => $r->getAttribute('national') === null ? null : round((float) $r->getAttribute('national')),
            'regions' => $r->getAttribute('regions') === null ? null : round((float) $r->getAttribute('regions')),
        ])->all());
    }
}
