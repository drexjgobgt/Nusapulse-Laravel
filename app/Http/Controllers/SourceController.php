<?php

namespace App\Http\Controllers;

use App\Models\IngestRun;
use App\Models\MonthlyMarketPrice;
use App\Models\PriceObservation;
use App\Models\WeatherObservation;
use App\Services\Sources\SourceRegistry;
use App\Support\Lookups;
use Inertia\Inertia;
use Inertia\Response;

class SourceController extends Controller
{
    public function __invoke(SourceRegistry $registry): Response
    {
        $health = collect(Lookups::sourceHealth())->keyBy('source');
        $priceCounts = PriceObservation::query()
            ->selectRaw('source, count(*) as rows_count, max(observed_on) as latest')
            ->groupBy('source')->get()
            ->mapWithKeys(fn (PriceObservation $r) => [$r->source => [
                'rows_count' => (int) $r->getAttribute('rows_count'),
                'latest' => $r->getAttribute('latest'),
            ]]);
        $weatherCounts = WeatherObservation::query()
            ->selectRaw('source, count(*) as rows_count, max(observed_on) as latest')
            ->groupBy('source')->get()
            ->mapWithKeys(fn (WeatherObservation $r) => [$r->source => [
                'rows_count' => (int) $r->getAttribute('rows_count'),
                'latest' => $r->getAttribute('latest'),
            ]]);

        $sources = array_values(collect($registry->describe())->map(function ($meta, $key) use ($health, $priceCounts, $weatherCounts) {
            $stored = $priceCounts->get($key) ?? $weatherCounts->get($key);
            if ($key === 'WFP') {
                $stored = ['rows_count' => MonthlyMarketPrice::count(), 'latest' => MonthlyMarketPrice::max('month')];
            }

            return [
                'key' => $key,
                'label' => $meta['label'],
                'domain' => $meta['domain'],
                'stored_rows' => (int) ($stored['rows_count'] ?? 0),
                'stored_latest' => ! empty($stored['latest']) ? substr((string) $stored['latest'], 0, 10) : null,
                'last_run' => $health->get($key),
                // latest() returns a model, so the timestamp is serialised with its time zone (max() gave a bare UTC string).
                'last_success' => IngestRun::where('source', $key)->whereIn('status', ['ok', 'partial'])->latest('finished_at')->first()?->finished_at?->toIso8601String(),
            ];
        })->all());

        return Inertia::render('sources', [
            'sources' => $sources,
            'freshness' => Lookups::freshness(),
            'thresholds' => [
                'z' => config('nusapulse.z_threshold'),
                'wow' => config('nusapulse.wow_threshold'),
                'min_history' => config('nusapulse.min_history'),
            ],
        ]);
    }
}
