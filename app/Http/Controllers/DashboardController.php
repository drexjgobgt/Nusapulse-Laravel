<?php

namespace App\Http\Controllers;

use App\Models\Commodity;
use App\Models\PriceMetric;
use App\Models\QuarantinedRecord;
use App\Models\Region;
use App\Support\Lookups;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $validated = $request->validate([
            'commodity' => ['nullable', 'integer', 'exists:commodities,id'],
            'region' => ['nullable', 'integer', 'exists:regions,id'],
            'days' => ['nullable', 'integer', 'in:30,60,90'],
        ]);
        $commodityId = $validated['commodity'] ?? Commodity::where('name', 'Cabai Rawit Merah')->value('id') ?? Commodity::value('id');
        $regionId = $validated['region'] ?? Region::where('name', 'Kota Bandung')->value('id') ?? Region::value('id');
        $days = (int) ($validated['days'] ?? 90);

        $latest = Lookups::latestDate();
        $weekAgo = $latest ? now()->parse($latest)->subDays(6)->toDateString() : null;

        $series = $latest ? PriceMetric::where('commodity_id', $commodityId)->where('region_id', $regionId)
            ->whereDate('observed_on', '>=', now()->parse($latest)->subDays($days - 1)->toDateString())
            ->orderBy('observed_on')
            ->get(['observed_on', 'price_idr', 'mean_30', 'wow_pct', 'rainfall_7d', 'is_anomaly', 'source'])
            ->map(fn ($m) => [
                'date' => $m->observed_on->toDateString(),
                'price' => $m->price_idr,
                'mean30' => $m->mean_30 === null ? null : round($m->mean_30),
                'wow' => $m->wow_pct === null ? null : round($m->wow_pct, 1),
                'rain7' => $m->rainfall_7d,
                'anomaly' => $m->is_anomaly,
                'source' => $m->source,
            ]) : collect();

        $latestRows = $latest ? PriceMetric::whereDate('observed_on', $latest) : null;

        return Inertia::render('dashboard', [
            'filters' => ['commodity' => $commodityId, 'region' => $regionId, 'days' => $days],
            'commodities' => Lookups::commodities(),
            'regions' => Lookups::regions(),
            'freshness' => Lookups::freshness(),
            'kpis' => [
                'anomalies_week' => $weekAgo ? PriceMetric::where('is_anomaly', true)->whereDate('observed_on', '>=', $weekAgo)->count() : 0,
                'rising' => $latestRows ? (clone $latestRows)->where('wow_pct', '>=', 5)->count() : 0,
                'series' => $latestRows ? (clone $latestRows)->count() : 0,
                'quarantine' => $request->user()->isAdmin() ? QuarantinedRecord::where('status', QuarantinedRecord::PENDING)->count() : null,
            ],
            'series' => $series,
            'recent' => PriceMetric::with(['commodity:id,name', 'region:id,name', 'event:id,price_metric_id,provider'])
                ->where('is_anomaly', true)->latest('observed_on')->orderByDesc('wow_pct')->limit(6)->get()
                ->map(fn (PriceMetric $m) => [
                    'id' => $m->id,
                    'date' => $m->observed_on->toDateString(),
                    'commodity' => $m->commodity->name,
                    'region' => $m->region->name,
                    'price' => $m->price_idr,
                    'wow' => round((float) $m->wow_pct, 1),
                    'explained' => $m->event?->provider,
                ]),
            'sources' => Lookups::sourceHealth(),
        ]);
    }
}
