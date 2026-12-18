<?php

namespace App\Http\Controllers;

use App\Http\Requests\MetricFilterRequest;
use App\Models\PriceMetric;
use App\Support\Lookups;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AnomalyController extends Controller
{
    public function index(MetricFilterRequest $request): Response
    {
        $filters = [...$request->filters(), 'anomaly' => true];

        return Inertia::render('anomalies/index', [
            'filters' => $filters,
            'commodities' => Lookups::commodities(),
            'regions' => Lookups::regions(),
            'anomalies' => PriceMetric::with(['commodity:id,name', 'region:id,name', 'event'])
                ->filter($filters)->orderByDesc('observed_on')->orderByDesc('wow_pct')
                ->paginate(12)->withQueryString()
                ->through(fn (PriceMetric $m) => [
                    'id' => $m->id,
                    'date' => $m->observed_on->toDateString(),
                    'commodity' => $m->commodity->name,
                    'region' => $m->region->name,
                    'price' => $m->price_idr,
                    'wow' => round((float) $m->wow_pct, 1),
                    'z' => $m->z_score === null ? null : round($m->z_score, 2),
                    'category' => $m->event?->root_cause_category,
                    'summary' => $m->event?->summary,
                    'provider' => $m->event?->provider,
                ]),
        ]);
    }

    public function show(PriceMetric $metric): Response
    {
        abort_unless($metric->is_anomaly, 404);
        $metric->load(['commodity', 'region.province', 'event']);
        $from = $metric->observed_on->subDays(45)->toDateString();
        $to = $metric->observed_on->addDays(14)->toDateString();

        return Inertia::render('anomalies/show', [
            'anomaly' => [
                'id' => $metric->id,
                'date' => $metric->observed_on->toDateString(),
                'commodity' => $metric->commodity->name,
                'unit' => $metric->commodity->unit,
                'region' => $metric->region->name,
                'province' => $metric->region->province->name,
                'price' => $metric->price_idr,
                'mean30' => $metric->mean_30 === null ? null : round($metric->mean_30),
                'wow' => round((float) $metric->wow_pct, 1),
                'dod' => $metric->dod_pct === null ? null : round($metric->dod_pct, 1),
                'z' => $metric->z_score === null ? null : round($metric->z_score, 2),
                'rain14' => $metric->rainfall_14d,
                'source' => $metric->source,
                'event' => $metric->event ? [
                    'category' => $metric->event->root_cause_category,
                    'confidence' => $metric->event->confidence_score,
                    'summary' => $metric->event->summary,
                    'action' => $metric->event->recommended_action,
                    'news' => $metric->event->news ?? [],
                    'provider' => $metric->event->provider,
                    'updated_at' => $metric->event->updated_at?->toIso8601String(),
                ] : null,
            ],
            'series' => PriceMetric::where('commodity_id', $metric->commodity_id)->where('region_id', $metric->region_id)
                ->whereBetween('observed_on', [$from, $to])->orderBy('observed_on')
                ->get(['observed_on', 'price_idr', 'mean_30', 'is_anomaly'])
                ->map(fn ($m) => [
                    'date' => $m->observed_on->toDateString(),
                    'price' => $m->price_idr,
                    'mean30' => $m->mean_30 === null ? null : round($m->mean_30),
                    'anomaly' => $m->is_anomaly,
                ]),
        ]);
    }

    public function export(MetricFilterRequest $request): StreamedResponse
    {
        $filters = [...$request->filters(), 'anomaly' => true];

        return response()->streamDownload(function () use ($filters) {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['tanggal', 'komoditas', 'wilayah', 'harga_idr', 'ubah_7hari_pct', 'z_score', 'kategori_dugaan', 'ringkasan', 'penjelas'], escape: '');
            PriceMetric::with(['commodity:id,name', 'region:id,name', 'event'])->filter($filters)
                ->orderByDesc('observed_on')->orderByDesc('wow_pct')->orderBy('id')
                ->lazy(500)
                ->each(fn (PriceMetric $m) => fputcsv($out, [
                    $m->observed_on->toDateString(), $m->commodity->name, $m->region->name, $m->price_idr,
                    round((float) $m->wow_pct, 2), $m->z_score === null ? '' : round($m->z_score, 3),
                    $m->event->root_cause_category ?? '', $m->event->summary ?? '', $m->event->provider ?? '',
                ], escape: ''));
            fclose($out);
        }, 'nusapulse-anomali-'.now()->format('Ymd-His').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
