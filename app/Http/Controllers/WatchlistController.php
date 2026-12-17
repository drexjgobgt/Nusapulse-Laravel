<?php

namespace App\Http\Controllers;

use App\Http\Requests\WatchlistRequest;
use App\Models\PriceMetric;
use App\Models\Watchlist;
use App\Support\Lookups;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class WatchlistController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $latest = Lookups::latestDate();

        return Inertia::render('watchlist', [
            'commodities' => Lookups::commodities(),
            'regions' => Lookups::regions(),
            'watches' => $user->watchlists()->with(['commodity:id,name', 'region:id,name'])->latest()->get()
                ->map(function (Watchlist $w) use ($latest) {
                    $current = $latest ? PriceMetric::where('commodity_id', $w->commodity_id)
                        ->when($w->region_id, fn ($q) => $q->where('region_id', $w->region_id))
                        ->whereDate('observed_on', $latest)->get(['wow_pct']) : collect();

                    return [
                        'id' => $w->id,
                        'commodity_id' => $w->commodity_id,
                        'region_id' => $w->region_id,
                        'commodity' => $w->commodity->name,
                        'region' => $w->region?->name,
                        'threshold_pct' => $w->threshold_pct,
                        'direction' => $w->direction,
                        'notify_email' => $w->notify_email,
                        'last_notified_on' => $w->last_notified_on?->toDateString(),
                        'crossing_now' => $current->filter(fn ($m) => $w->isCrossedBy($m->wow_pct))->count(),
                    ];
                }),
            'notifications' => $user->notifications()->latest()->limit(30)->get()->map(fn ($n) => [
                'id' => $n->id,
                'headline' => $n->data['headline'] ?? '',
                'lines' => $n->data['lines'] ?? [],
                'read' => $n->read_at !== null,
                'created_at' => $n->created_at->toIso8601String(),
            ]),
        ]);
    }

    public function store(WatchlistRequest $request): RedirectResponse
    {
        $request->user()->watchlists()->create($request->validated());

        return $this->done('Watchlist ditambahkan. Alert dicek setiap pipeline selesai.');
    }

    public function update(WatchlistRequest $request, Watchlist $watchlist): RedirectResponse
    {
        Gate::authorize('update', $watchlist);
        // A changed rule may fire again for the same date.
        $watchlist->update([...$request->validated(), 'last_notified_on' => null]);

        return $this->done('Watchlist diperbarui.');
    }

    public function destroy(Watchlist $watchlist): RedirectResponse
    {
        Gate::authorize('delete', $watchlist);
        $watchlist->delete();

        return $this->done('Watchlist dihapus.');
    }

    public function readNotification(Request $request, string $id): RedirectResponse
    {
        $request->user()->notifications()->whereKey($id)->firstOrFail()->markAsRead();

        return back();
    }

    public function readAll(Request $request): RedirectResponse
    {
        $request->user()->unreadNotifications->markAsRead();

        return $this->done('Semua notifikasi ditandai sudah dibaca.');
    }

    private function done(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return to_route('watchlist.index');
    }
}
