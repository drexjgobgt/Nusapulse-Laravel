<?php

namespace App\Console\Commands;

use App\Services\Pipeline\IngestPipeline;
use App\Services\Sources\SourceRegistry;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;

#[Signature('nusapulse:ingest {--source=* : BI_PIHPS, PIHPS_MIRROR, OPEN_METEO, NASA_POWER, BMKG} {--days= : Days of history} {--no-ai : Use rule-based explanations only}')]
#[Description('Fetch prices and weather, validate, rebuild metrics, explain anomalies and send alerts')]
class IngestCommand extends Command
{
    public function handle(IngestPipeline $pipeline, SourceRegistry $registry): int
    {
        $keys = array_map('strtoupper', $this->option('source')) ?: SourceRegistry::DAILY;
        foreach ($keys as $key) {
            if (! in_array($key, $registry->keys(), true)) {
                $this->error("Sumber tidak dikenal: {$key}");

                return self::INVALID;
            }
        }

        $lock = Cache::lock('nusapulse:pipeline', 1800);
        if (! $lock->get()) {
            $this->warn('Pipeline lain sedang berjalan. Coba lagi nanti.');

            return self::FAILURE;
        }

        try {
            $days = $this->option('days') ? (int) $this->option('days') : null;
            $summary = $pipeline->run($keys, $days, ! $this->option('no-ai'));
        } finally {
            $lock->release();
        }

        $this->table(['Sumber', 'Status', 'Diambil', 'Valid', 'Karantina'], $summary['runs']);
        $this->info("Metrik: {$summary['metric_rows']} baris, anomali: {$summary['anomalies']}, "
            ."dijelaskan: {$summary['explained']}, alert: {$summary['alerts_sent']}.");

        return collect($summary['runs'])->every(fn ($r) => $r['status'] === 'failed') ? self::FAILURE : self::SUCCESS;
    }
}
