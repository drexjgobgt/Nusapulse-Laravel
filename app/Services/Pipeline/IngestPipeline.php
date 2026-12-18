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
use Closure;
use Illuminate\Support\Facades\Cache;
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
     * @return array{runs: list<array<string, mixed>>, metric_rows: int, anomalies: int, explained: int, alerts_sent: int}
     */
    public function run(array $keys = SourceRegistry::DAILY, ?int $days = null, bool $useAi = true, ?User $by = null): array
    {
        return $this->withLock(function () use ($keys, $days, $useAi, $by) {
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

            return $this->complete($runs, $useAi);
        });
    }

    /**
     * @param  list<IngestRun>  $runs
     * @return array{runs: list<array<string, mixed>>, metric_rows: int, anomalies: int, explained: int, alerts_sent: int}
     */
    public function finish(array $runs, bool $useAi): array
    {
        return $this->withLock(fn () => $this->complete($runs, $useAi));
    }

    /**
     * Hold the pipeline lock, run a write transaction, then rebuild and explain.
     *
     * @param  Closure(): void  $write
     * @return array{runs: list<array<string, mixed>>, metric_rows: int, anomalies: int, explained: int, alerts_sent: int}
     */
    public function finishWith(Closure $write, bool $useAi): array
    {
        return $this->withLock(function () use ($write, $useAi) {
            DB::transaction($write);

            return $this->complete([], $useAi);
        });
    }

    /**
     * @param  list<IngestRun>  $runs
     * @return array{runs: list<array<string, mixed>>, metric_rows: int, anomalies: int, explained: int, alerts_sent: int}
     */
    private function complete(array $runs, bool $useAi): array
    {
        $metricRows = $this->metrics->rebuild();
        $explained = $this->explainer->explainPending($useAi);
        $alerts = $this->alerts->evaluate();

        $summary = [
            'runs' => array_values(collect($runs)->map(fn (IngestRun $run) => $run->only([
                'source', 'status', 'rows_fetched', 'rows_valid', 'rows_quarantined',
            ]))->all()),
            'metric_rows' => $metricRows,
            'anomalies' => PriceMetric::where('is_anomaly', true)->count(),
            'explained' => $explained,
            'alerts_sent' => $alerts,
        ];
        Log::info('NusaPulse pipeline finished', $summary);

        return $summary;
    }

    private function withLock(Closure $callback): mixed
    {
        $lock = Cache::lock('nusapulse:pipeline', 1800);
        if (! $lock->get()) {
            throw new PipelineBusyException('Pipeline lain sedang berjalan. Coba lagi nanti.');
        }

        try {
            return $callback();
        } finally {
            $lock->release();
        }
    }

    /** @param array<string, mixed> $payload */
    private function payloadHash(array $payload): string
    {
        return md5((string) json_encode($payload));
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
            $gate = new QualityGate(new RegionResolver($source->key()));
            [$valid, $rejected] = $source->domain() === 'harga' ? $gate->prices($raw) : $gate->weather($raw);

            DB::transaction(function () use ($source, $valid, $rejected) {
                $this->store($source, $valid);
                $pending = QuarantinedRecord::where('status', QuarantinedRecord::PENDING)
                    ->where('domain', $source->domain())
                    ->where('source', $source->key())
                    ->get(['payload'])
                    ->mapWithKeys(fn (QuarantinedRecord $record) => [$this->payloadHash($record->payload) => true])
                    ->all();
                foreach ($rejected as $bad) {
                    $hash = $this->payloadHash($bad['payload']);
                    if (isset($pending[$hash])) {
                        continue;
                    }
                    QuarantinedRecord::create([
                        'domain' => $source->domain(),
                        'source' => $source->key(),
                        'payload' => $bad['payload'],
                        'rules' => $bad['rules'],
                    ]);
                    $pending[$hash] = true;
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
