<?php

namespace App\Console\Commands;

use App\Services\Pipeline\IngestPipeline;
use App\Services\Pipeline\PipelineBusyException;
use App\Services\Pipeline\SeedDataGenerator;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('nusapulse:demo {--days=90}')]
#[Description('Fill the database with labelled offline sample data (source SEED) for demos without internet')]
class DemoDataCommand extends Command
{
    public function handle(SeedDataGenerator $generator, IngestPipeline $pipeline): int
    {
        $rows = $generator->generate((int) $this->option('days'));
        try {
            $summary = $pipeline->finish([], useAi: false);
        } catch (PipelineBusyException $e) {
            $this->warn($e->getMessage());

            return self::FAILURE;
        }
        $this->info("{$rows} harga contoh dibuat. Metrik: {$summary['metric_rows']}, anomali: {$summary['anomalies']}.");
        $this->line('Data contoh otomatis diabaikan begitu ada harga live dari PIHPS.');

        return self::SUCCESS;
    }
}
