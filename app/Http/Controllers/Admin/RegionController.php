<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Province;
use App\Models\Region;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RegionController extends Controller
{
    public function index(): Response
    {
        $regions = Region::with('province:id,name')
            ->withCount([
                'aliases',
                'metrics',
                'priceObservations as price_observations_count',
                'weatherObservations as weather_observations_count',
                'monthlyMarketPrices as monthly_market_prices_count',
                'watchlists',
            ])
            ->orderBy('name')
            ->get()
            ->each(fn (Region $region) => $region->setAttribute('can_delete',
                (int) $region->getAttribute('aliases_count') === 0
                && (int) $region->getAttribute('metrics_count') === 0
                && (int) $region->getAttribute('price_observations_count') === 0
                && (int) $region->getAttribute('weather_observations_count') === 0
                && (int) $region->getAttribute('monthly_market_prices_count') === 0
                && (int) $region->getAttribute('watchlists_count') === 0
            ));

        return Inertia::render('admin/regions', [
            'regions' => $regions,
            'provinces' => Province::orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Region::create($this->validated($request));

        return $this->done('Wilayah ditambahkan.');
    }

    public function update(Request $request, Region $region): RedirectResponse
    {
        $region->update($this->validated($request, $region));

        return $this->done('Wilayah diperbarui.');
    }

    public function destroy(Region $region): RedirectResponse
    {
        if ($region->metrics()->exists()
            || $region->priceObservations()->exists()
            || $region->weatherObservations()->exists()
            || $region->monthlyMarketPrices()->exists()
            || $region->aliases()->exists()
            || $region->watchlists()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => 'Wilayah ini masih punya data terkait (harga, cuaca, WFP, alias, atau watchlist), jadi tidak bisa dihapus.']);

            return back();
        }
        $region->delete();

        return $this->done('Wilayah dihapus.');
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Region $region = null): array
    {
        $data = $request->validate([
            'province_id' => ['required', 'integer', 'exists:provinces,id'],
            'bps_code' => ['required', 'string', 'regex:/^\d{4}$/', Rule::unique('regions')->ignore($region)],
            'name' => ['required', 'string', 'max:120'],
            'latitude' => ['required', 'numeric', 'between:-11,6'],
            'longitude' => ['required', 'numeric', 'between:95,141'],
            'is_production_hub' => ['boolean'],
            'bmkg_adm4_code' => ['nullable', 'string', 'regex:/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/'],
            'bi_regency_id' => ['nullable', 'integer', 'min:1'],
        ], attributes: [
            'province_id' => 'provinsi', 'bps_code' => 'kode BPS', 'name' => 'nama',
            'bmkg_adm4_code' => 'kode adm4 BMKG', 'bi_regency_id' => 'ID kota BI',
        ]);

        return [...$data, 'is_production_hub' => (bool) ($data['is_production_hub'] ?? false)];
    }

    private function done(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return to_route('admin.regions.index');
    }
}
