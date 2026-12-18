<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\RunIngestJob;
use App\Models\IngestRun;
use App\Services\Sources\SourceRegistry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class IngestRunController extends Controller
{
    public function index(SourceRegistry $registry): Response
    {
        IngestRun::where('status', 'running')
            ->where('started_at', '<', now()->subMinutes(20))
            ->update([
                'status' => 'failed',
                'error' => 'Proses berhenti tanpa hasil atau melewati batas waktu.',
                'finished_at' => now(),
                'updated_at' => now(),
            ]);

        return Inertia::render('admin/runs', [
            'sources' => collect($registry->describe())->map(fn ($m, $k) => ['key' => $k, ...$m])->values(),
            'running' => IngestRun::where('status', 'running')->pluck('source'),
            'runs' => IngestRun::with('trigger:id,name')->latest('started_at')->paginate(20)
                ->through(fn (IngestRun $run) => [
                    'id' => $run->id,
                    'source' => $run->source,
                    'domain' => $run->domain,
                    'status' => $run->status,
                    'rows_fetched' => $run->rows_fetched,
                    'rows_valid' => $run->rows_valid,
                    'rows_quarantined' => $run->rows_quarantined,
                    'latest_date' => $run->latest_date?->toDateString(),
                    'error' => $run->error,
                    'started_at' => $run->started_at->toIso8601String(),
                    'duration_ms' => $run->durationMs(),
                    'trigger' => $run->trigger->name ?? 'Jadwal / CLI',
                ]),
        ]);
    }

    public function store(Request $request, SourceRegistry $registry): RedirectResponse
    {
        $source = $request->validate([
            'source' => ['required', Rule::in([...$registry->keys(), 'WFP'])],
        ])['source'];

        RunIngestJob::dispatch($source, $request->user()->id);
        Inertia::flash('toast', ['type' => 'success', 'message' => "Penarikan {$source} masuk antrean. Halaman ini akan menampilkan hasilnya."]);

        return to_route('admin.runs.index');
    }
}
