<?php

namespace App\Services\Pipeline;

use App\Models\IngestRun;
use App\Models\PriceMetric;
use App\Models\PriceObservation;
use App\Models\QuarantinedRecord;
use App\Models\Region;
use App\Models\User;
use App\Models\WeatherObservation;
use App\Services\Sources\Source;
use App\Services\Sources\SourceRegistry;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Fetch, validate, store, score, explain, alert. Every source attempt is recorded. */
class IngestPipeline
{
    public function __construct(
        private SourceRegistry $sources,
        private MetricsBuilder $metrics,
        private AnomalyExplainer $explainer,
        private AlertEvaluator $alerts,
    ) {}

    /**
     * @param  list<string>  $keys
     * @return array<string, mixed>
     */
    public function run(array $keys = SourceRegistry::DAILY, ?int $days = null, bool $useAi = true, ?User $by = null): array
    {
        $days ??= config('nusapulse.history_days');
        $runs = [];
        foreach ($keys as $key) {
            $runs[] = $this->ingest($this->sources->get($key), $days, $by);
        }

        // Fallback: when the official BI source produced nothing, try the mirror.
        $bi = collect($runs)->firstWhere('source', 'BI_PIHPS');
        if ($bi && $bi->rows_valid === 0 && ! in_array('PIHPS_MIRROR', $keys, true)) {
            $runs[] = $this->ingest($this->sources->get('PIHPS_MIRROR'), $days, $by);
        }

        return $this->finish($runs, $useAi);
    }

    /**
     * @param  list<IngestRun>  $runs
     * @return array<string, mixed>
     */
    public function finish(array $runs, bool $useAi): array
    {
        $metricRows = $this->metrics->rebuild();
        $explained = $this->explainer->explainPending($useAi);
        $alerts = $this->alerts->evaluate();

        $summary = [
            'runs' => collect($runs)->map->only(['source', 'status', 'rows_fetched', 'rows_valid', 'rows_quarantined'])->all(),
            'metric_rows' => $metricRows,
            'anomalies' => PriceMetric::where('is_anomaly', true)->count(),
            'explained' => $explained,
            'alerts_sent' => $alerts,
        ];
        Log::info('NusaPulse pipeline finished', $summary);

        return $summary;
    }

    public function ingest(Source $source, int $days, ?User $by = null): IngestRun
    {
        $run = IngestRun::create([
            'domain' => $source->domain(),
            'source' => $source->key(),
            'status' => 'running',
            'triggered_by' => $by?->id,
            'started_at' => now(),
        ]);

        try {
            $regions = Region::with('province')->get();
            $raw = $source->fetch($regions, $days);
            $gate = new QualityGate(new RegionResolver);
            [$valid, $rejected] = $source->domain() === 'harga' ? $gate->prices($raw) : $gate->weather($raw);

            DB::transaction(function () use ($source, $valid, $rejected) {
                $this->store($source, $valid);
                foreach ($rejected as $bad) {
                    QuarantinedRecord::create([
                        'domain' => $source->domain(),
                        'source' => $source->key(),
                        'payload' => $bad['payload'],
                        'rules' => $bad['rules'],
                    ]);
                }
            });

            $latest = collect($valid)->max('observed_on');
            $run->fill([
                'rows_fetched' => count($raw),
                'rows_valid' => count($valid),
                'rows_quarantined' => count($rejected),
                'latest_date' => $latest,
                'status' => count($raw) === 0 ? 'empty' : (count($rejected) > 0 ? 'partial' : 'ok'),
            ]);
        } catch (Throwable $e) {
            Log::error("Ingest {$source->key()} failed", ['error' => $e->getMessage()]);
            $run->fill(['status' => 'failed', 'error' => mb_substr($e->getMessage(), 0, 500)]);
        }

        $run->finished_at = now();
        $run->save();

        return $run;
    }

    /** @param list<array<string, mixed>> $valid */
    public function store(Source|string $source, array $valid): void
    {
        $key = is_string($source) ? $source : $source->key();
        $domain = is_string($source) ? 'harga' : $source->domain();
        $now = now();
        $rows = array_map(fn ($row) => [...$row, 'source' => $key, 'created_at' => $now, 'updated_at' => $now], $valid);

        foreach (array_chunk($rows, 500) as $chunk) {
            if ($domain === 'harga') {
                PriceObservation::upsert($chunk, ['region_id', 'commodity_id', 'observed_on', 'source'], ['price_idr', 'source_unit', 'updated_at']);
            } else {
                WeatherObservation::upsert($chunk, ['region_id', 'observed_on', 'source'], ['kind', 'rainfall_mm', 'temp_avg_c', 'humidity_pct', 'updated_at']);
            }
        }
    }
}
