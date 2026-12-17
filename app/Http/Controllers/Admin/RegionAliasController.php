<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Region;
use App\Models\RegionAlias;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RegionAliasController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/aliases', [
            'aliases' => RegionAlias::with('region:id,name')->orderBy('source')->orderBy('raw_name')->get(),
            'regions' => Region::orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        RegionAlias::create($this->validated($request));

        return $this->done('Alias ditambahkan. Data karantina dengan nama ini bisa diproses ulang.');
    }

    public function destroy(RegionAlias $alias): RedirectResponse
    {
        $alias->delete();

        return $this->done('Alias dihapus.');
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?RegionAlias $alias = null): array
    {
        return $request->validate([
            'source' => ['required', 'string', 'max:32', 'regex:/^[A-Z_]+$/'],
            'raw_name' => [
                'required', 'string', 'max:120',
                Rule::unique('region_aliases')->where('source', $request->input('source'))->ignore($alias),
            ],
            'region_id' => ['required', 'integer', 'exists:regions,id'],
        ], attributes: ['source' => 'sumber', 'raw_name' => 'nama di sumber', 'region_id' => 'wilayah']);
    }

    private function done(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return to_route('admin.aliases.index');
    }
}
