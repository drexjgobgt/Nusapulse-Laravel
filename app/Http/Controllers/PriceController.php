<?php

namespace App\Http\Controllers;

use App\Http\Requests\MetricFilterRequest;
use App\Models\PriceMetric;
use App\Support\Lookups;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PriceController extends Controller
{
    public function index(MetricFilterRequest $request): Response
    {
        $filters = $request->filters();

        return Inertia::render('prices/index', [
            'filters' => $filters,
            'commodities' => Lookups::commodities(),
            'regions' => Lookups::regions(),
            'freshness' => Lookups::freshness(),
            'prices' => PriceMetric::with(['commodity:id,name,unit', 'region:id,name'])
                ->filter($filters)
                ->orderByDesc('observed_on')->orderBy('commodity_id')->orderBy('region_id')
                ->paginate(25)->withQueryString()
                ->through(fn (PriceMetric $m) => [
                    'id' => $m->id,
                    'date' => $m->observed_on->toDateString(),
                    'commodity' => $m->commodity->name,
                    'unit' => $m->commodity->unit,
                    'region' => $m->region->name,
                    'price' => $m->price_idr,
                    'dod' => $m->dod_pct === null ? null : round($m->dod_pct, 1),
                    'wow' => $m->wow_pct === null ? null : round($m->wow_pct, 1),
                    'z' => $m->z_score === null ? null : round($m->z_score, 2),
                    'anomaly' => $m->is_anomaly,
                    'source' => $m->source,
                ]),
        ]);
    }

    public function export(MetricFilterRequest $request): StreamedResponse
    {
        $filters = $request->filters();
        $name = 'nusapulse-harga-'.now()->format('Ymd-His').'.csv';

        return response()->streamDownload(function () use ($filters) {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            fwrite($out, "\xEF\xBB\xBF"); // BOM so Excel reads UTF-8.
            fputcsv($out, ['tanggal', 'komoditas', 'wilayah', 'harga_idr', 'satuan', 'ubah_harian_pct', 'ubah_7hari_pct', 'z_score', 'anomali', 'sumber'], escape: '');
            PriceMetric::with(['commodity:id,name,unit', 'region:id,name'])->filter($filters)
                ->orderByDesc('observed_on')->orderBy('id')
                ->lazy(1000)
                ->each(fn (PriceMetric $m) => fputcsv($out, [
                    $m->observed_on->toDateString(), $m->commodity->name, $m->region->name, $m->price_idr,
                    $m->commodity->unit, $m->dod_pct === null ? '' : round($m->dod_pct, 2),
                    $m->wow_pct === null ? '' : round($m->wow_pct, 2), $m->z_score === null ? '' : round($m->z_score, 3),
                    $m->is_anomaly ? 'ya' : 'tidak', $m->source,
                ], escape: ''));
            fclose($out);
        }, $name, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
