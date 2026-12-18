<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\QuarantinedRecord;
use App\Services\Pipeline\PipelineBusyException;
use App\Services\Pipeline\QuarantineReviewer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class QuarantineController extends Controller
{
    public function index(Request $request): Response
    {
        $status = $request->validate(['status' => ['nullable', 'in:pending,reprocessed,rejected']])['status'] ?? 'pending';

        return Inertia::render('admin/quarantine', [
            'status' => $status,
            'counts' => QuarantinedRecord::selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status'),
            'records' => QuarantinedRecord::with('reviewer:id,name')->where('status', $status)
                ->latest()->paginate(20)->withQueryString()
                ->through(fn (QuarantinedRecord $r) => [
                    'id' => $r->id,
                    'domain' => $r->domain,
                    'source' => $r->source,
                    'rules' => explode(',', $r->rules),
                    'payload' => $r->payload,
                    'created_at' => $r->created_at->toIso8601String(),
                    'reviewer' => $r->reviewer?->name,
                    'reviewed_at' => $r->reviewed_at?->toIso8601String(),
                    'note' => $r->review_note,
                ]),
        ]);
    }

    public function reprocess(Request $request, QuarantinedRecord $record, QuarantineReviewer $reviewer): RedirectResponse
    {
        abort_unless($record->status === QuarantinedRecord::PENDING, 409);
        try {
            $result = $reviewer->reprocess($record, $request->user());
        } catch (PipelineBusyException $e) {
            Inertia::flash('toast', ['type' => 'error', 'message' => $e->getMessage()]);

            return back();
        }
        Inertia::flash('toast', $result['ok']
            ? ['type' => 'success', 'message' => 'Baris lolos validasi dan sudah masuk data harga.']
            : ['type' => 'error', 'message' => 'Masih gagal validasi: '.$result['rules']]);

        return back();
    }

    public function reject(Request $request, QuarantinedRecord $record, QuarantineReviewer $reviewer): RedirectResponse
    {
        abort_unless($record->status === QuarantinedRecord::PENDING, 409);
        $note = $request->validate(['note' => ['nullable', 'string', 'max:255']])['note'] ?? null;
        $reviewer->reject($record, $request->user(), $note);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Baris ditolak dan disimpan sebagai arsip.']);

        return back();
    }
}
