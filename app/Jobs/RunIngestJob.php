<?php

namespace App\Jobs;

use App\Models\IngestRun;
use App\Models\User;
use App\Services\Pipeline\IngestPipeline;
use App\Services\Pipeline\PipelineBusyException;
use App\Services\Pipeline\WfpImporter;
use App\Services\Sources\SourceRegistry;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Admin-triggered run of one source. Unique per source so double clicks queue once. */
class RunIngestJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 900;

    public function __construct(public string $source, public ?int $userId = null) {}

    public function uniqueId(): string
    {
        return $this->source;
    }

    public function handle(IngestPipeline $pipeline, WfpImporter $wfp, SourceRegistry $registry): void
    {
        $user = $this->userId ? User::find($this->userId) : null;
        if ($this->source === 'WFP') {
            $wfp->run(by: $user);

            return;
        }

        try {
            $pipeline->run([$this->source], useAi: true, by: $user);
        } catch (PipelineBusyException $e) {
            Log::warning("RunIngestJob {$this->source} skipped: {$e->getMessage()}");
            IngestRun::create([
                'domain' => $registry->get($this->source)->domain(),
                'source' => $this->source,
                'status' => 'failed',
                'triggered_by' => $this->userId,
                'started_at' => now(),
                'finished_at' => now(),
                'error' => $e->getMessage(),
            ]);
        }
    }

    public function failed(Throwable $e): void
    {
        IngestRun::where('source', $this->source)
            ->where('status', 'running')
            ->update([
                'status' => 'failed',
                'error' => mb_substr($e->getMessage(), 0, 500),
                'finished_at' => now(),
                'updated_at' => now(),
            ]);
    }
}
