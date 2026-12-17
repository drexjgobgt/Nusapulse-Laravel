<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Commodity;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CommodityController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/commodities', [
            'commodities' => Commodity::withCount('metrics')->orderBy('category')->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Commodity::create($this->validated($request));

        return $this->done('Komoditas ditambahkan.');
    }

    public function update(Request $request, Commodity $commodity): RedirectResponse
    {
        $commodity->update($this->validated($request, $commodity));

        return $this->done('Komoditas diperbarui.');
    }

    public function destroy(Commodity $commodity): RedirectResponse
    {
        if ($commodity->metrics()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => 'Komoditas ini sudah punya data harga, jadi tidak bisa dihapus.']);

            return back();
        }
        $commodity->delete();

        return $this->done('Komoditas dihapus.');
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Commodity $commodity = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120', Rule::unique('commodities')->ignore($commodity)],
            'category' => ['required', 'string', 'max:60'],
            'unit' => ['required', 'string', 'max:16'],
            'bi_commodity_id' => ['nullable', 'string', 'max:16', 'regex:/^com_\d+$/'],
            'wfp_name' => ['nullable', 'string', 'max:120'],
        ], attributes: ['name' => 'nama', 'category' => 'kategori', 'unit' => 'satuan', 'bi_commodity_id' => 'ID BI', 'wfp_name' => 'nama WFP']);
    }

    private function done(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return to_route('admin.commodities.index');
    }
}
