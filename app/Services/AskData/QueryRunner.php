<?php

namespace App\Services\AskData;

use App\Models\Commodity;
use App\Models\PriceMetric;
use App\Models\Region;

/** Runs a QuestionIntent with the query builder. Results are capped at 200 rows. */
class QueryRunner
{
    /** @return array{title: string, interpretation: list<string>, columns: list<array{key: string, label: string}>, rows: list<array<string, mixed>>} */
    public function run(QuestionIntent $intent): array
    {
        $commodity = $intent->commodityId ? Commodity::find($intent->commodityId) : null;
        $region = $intent->regionId ? Region::find($intent->regionId) : null;
        $latest = PriceMetric::query()
            ->when($commodity, fn ($q) => $q->where('commodity_id', $commodity->id))
            ->when($region, fn ($q) => $q->where('region_id', $region->id))
            ->max('observed_on');
        $latest = $latest ? substr((string) $latest, 0, 10) : now()->toDateString();
        $from = now()->parse($latest)->subDays($intent->days - 1)->toDateString();

        $base = PriceMetric::query()
            ->join('commodities', 'commodities.id', '=', 'price_metrics.commodity_id')
            ->join('regions', 'regions.id', '=', 'price_metrics.region_id')
            ->when($commodity, fn ($q) => $q->where('price_metrics.commodity_id', $commodity->id))
            ->when($region, fn ($q) => $q->where('price_metrics.region_id', $region->id))
            ->select([
                'price_metrics.observed_on', 'commodities.name as commodity', 'regions.name as region',
                'price_metrics.price_idr', 'price_metrics.wow_pct', 'price_metrics.z_score', 'price_metrics.source',
            ]);

        $interpretation = [
            'Dibaca oleh: '.($intent->parser === 'gemini' ? 'Gemini (lalu dicek ulang)' : 'pencocok kata kunci lokal'),
            'Komoditas: '.($commodity->name ?? 'semua'),
            'Wilayah: '.($region->name ?? 'semua'),
        ];

        [$title, $query] = match ($intent->type) {
            'trend' => ['Riwayat harga', (clone $base)->whereDate('observed_on', '>=', $from)->orderBy('observed_on')],
            'anomalies' => ['Anomali harga', (clone $base)->where('is_anomaly', true)->whereDate('observed_on', '>=', $from)->orderByDesc('observed_on')],
            'cheapest' => ['Harga termurah pada tanggal terakhir', (clone $base)->whereDate('observed_on', $latest)->orderBy('price_idr')],
            'most_expensive' => ['Harga termahal pada tanggal terakhir', (clone $base)->whereDate('observed_on', $latest)->orderByDesc('price_idr')],
            'biggest_rise' => ['Kenaikan sepekan terbesar pada tanggal terakhir', (clone $base)->whereDate('observed_on', $latest)->whereNotNull('wow_pct')->orderByDesc('wow_pct')],
            default => ['Harga terbaru', (clone $base)->whereDate('observed_on', $latest)->orderBy('commodities.name')->orderBy('regions.name')],
        };

        if (in_array($intent->type, ['trend', 'anomalies'], true)) {
            $interpretation[] = "Rentang: {$intent->days} hari sampai {$latest}";
        } else {
            $interpretation[] = "Tanggal data: {$latest}";
        }

        $rows = array_values($query->limit(200)->get()->map(fn ($r) => [
            'observed_on' => $r->observed_on->toDateString(),
            'commodity' => $r->commodity,
            'region' => $r->region,
            'price_idr' => $r->price_idr,
            'wow_pct' => $r->wow_pct === null ? null : round($r->wow_pct, 1),
            'source' => $r->source,
        ])->all());

        return [
            'title' => $title,
            'interpretation' => $interpretation,
            'columns' => [
                ['key' => 'observed_on', 'label' => 'Tanggal'],
                ['key' => 'commodity', 'label' => 'Komoditas'],
                ['key' => 'region', 'label' => 'Wilayah'],
                ['key' => 'price_idr', 'label' => 'Harga (Rp/kg)'],
                ['key' => 'wow_pct', 'label' => 'Ubah 7 hari (%)'],
                ['key' => 'source', 'label' => 'Sumber'],
            ],
            'rows' => $rows,
        ];
    }
}
