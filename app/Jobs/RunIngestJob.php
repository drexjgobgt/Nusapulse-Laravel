<?php

namespace App\Jobs;

use App\Models\User;
use App\Services\Pipeline\IngestPipeline;
use App\Services\Pipeline\WfpImporter;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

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

    public function handle(IngestPipeline $pipeline, WfpImporter $wfp): void
    {
        $user = $this->userId ? User::find($this->userId) : null;
        if ($this->source === 'WFP') {
            $wfp->run(by: $user);

            return;
        }
        $pipeline->run([$this->source], useAi: true, by: $user);
    }
}
