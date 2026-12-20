<?php

namespace App\Support;

use App\Models\Commodity;
use App\Models\IngestRun;
use App\Models\PriceMetric;
use App\Models\PriceObservation;
use App\Models\Region;
use Carbon\CarbonImmutable;

/** Small shared queries for filter dropdowns and freshness labels. */
class Lookups
{
    /** @return list<array{id: int, name: string, category: string, unit: string}> */
    public static function commodities(): array
    {
        return array_values(Commodity::orderBy('category')->orderBy('name')->get(['id', 'name', 'category', 'unit'])
            ->map(fn (Commodity $c) => ['id' => $c->id, 'name' => $c->name, 'category' => $c->category, 'unit' => $c->unit])->all());
    }

    /** @return list<array{id: int, name: string}> */
    public static function regions(): array
    {
        return array_values(Region::orderBy('name')->get(['id', 'name'])
            ->map(fn (Region $r) => ['id' => $r->id, 'name' => $r->name])->all());
    }

    public static function latestDate(): ?string
    {
        $latest = PriceMetric::max('observed_on');

        return $latest ? substr((string) $latest, 0, 10) : null;
    }

    /** @return array{latest: ?string, stale: bool, sample: bool, days_old: ?int} */
    public static function freshness(): array
    {
        $latest = self::latestDate();
        $latestDate = $latest ? CarbonImmutable::parse($latest, 'Asia/Jakarta')->startOfDay() : null;
        $daysOld = $latestDate
            ? (int) $latestDate->diffInDays(CarbonImmutable::now('Asia/Jakarta')->startOfDay(), true)
            : null;

        return [
            'latest' => $latest,
            'days_old' => $daysOld,
            'stale' => $daysOld === null || $daysOld > config('nusapulse.stale_after_days'),
            // True when the metrics are built from offline sample data only.
            'sample' => $latest !== null && ! PriceObservation::where('source', '!=', PriceObservation::SEED)->exists(),
        ];
    }

    /** @return list<array<string, mixed>> latest run per source */
    public static function sourceHealth(): array
    {
        $latestIds = IngestRun::selectRaw('max(id) as id')->groupBy('source')->pluck('id');

        return array_values(IngestRun::whereIn('id', $latestIds)->orderBy('domain')->orderBy('source')->get()
            ->map(fn (IngestRun $run) => [
                'source' => $run->source,
                'domain' => $run->domain,
                'status' => $run->status,
                'rows_valid' => $run->rows_valid,
                'rows_fetched' => $run->rows_fetched,
                'latest_date' => $run->latest_date?->toDateString(),
                'finished_at' => $run->finished_at?->toIso8601String(),
                'error' => $run->error,
            ])->all());
    }
}
