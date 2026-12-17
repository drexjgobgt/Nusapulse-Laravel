<?php

namespace App\Console\Commands;

use App\Services\Pipeline\WfpImporter;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('nusapulse:import-wfp {--file= : Read a local CSV instead of downloading from HDX}')]
#[Description('Import WFP monthly market prices for tracked regions and the national average')]
class ImportWfpCommand extends Command
{
    public function handle(WfpImporter $importer): int
    {
        $run = $importer->run($this->option('file'));
        if ($run->status === 'failed') {
            $this->error("Impor WFP gagal: {$run->error}");

            return self::FAILURE;
        }
        $this->info("WFP: {$run->rows_valid} baris disimpan dari {$run->rows_fetched}, bulan terakhir {$run->latest_date?->toDateString()}.");

        return self::SUCCESS;
    }
}
