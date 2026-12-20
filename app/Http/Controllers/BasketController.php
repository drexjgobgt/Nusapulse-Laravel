<?php

namespace App\Http\Controllers;

use App\Models\Commodity;
use App\Models\Region;
use App\Services\Basket\BasketBuilder;
use App\Support\Lookups;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BasketController extends Controller
{
    public function __invoke(Request $request, BasketBuilder $builder): Response
    {
        $validated = $request->validate([
            'region' => ['nullable', 'integer', 'exists:regions,id'],
            'qty' => ['nullable', 'array'],
            'qty.*' => ['numeric', 'min:0', 'max:99'],
        ]);

        $preset = $builder->presetQuantities();
        if ($request->query->has('qty')) {
            $known = Commodity::pluck('id')->flip();
            $quantities = [];
            foreach ($validated['qty'] ?? [] as $id => $qty) {
                if (is_numeric($id) && $known->has((int) $id) && is_numeric($qty) && (float) $qty > 0) {
                    $quantities[(int) $id] = (float) $qty;
                }
            }
        } else {
            $quantities = $preset;
        }

        $region = Region::find($validated['region'] ?? 0)
            ?? Region::where('name', 'Kota Bandung')->first()
            ?? Region::whereHas('metrics')->orderBy('id')->first()
            ?? Region::orderBy('id')->firstOrFail();

        return Inertia::render('keranjang', [
            'filters' => ['region' => $region->id, 'qty' => $quantities],
            'regions' => Lookups::regions(),
            'commodities' => Lookups::commodities(),
            'preset' => $preset,
            'basket' => $builder->build($region, $quantities),
        ]);
    }
}
