<?php

namespace App\Http\Controllers;

use App\Models\PriceMetric;
use App\Support\Lookups;
use Inertia\Inertia;
use Inertia\Response;

class WelcomeController extends Controller
{
    public function __invoke(): Response
    {
        $freshness = Lookups::freshness();

        return Inertia::render('welcome', [
            'freshness' => $freshness,
            'counts' => [
                'observations' => PriceMetric::count(),
                'regions' => PriceMetric::distinct('region_id')->count('region_id'),
                'commodities' => PriceMetric::distinct('commodity_id')->count('commodity_id'),
            ],
            'flagged' => PriceMetric::with(['commodity:id,name', 'region:id,name'])
                ->where('is_anomaly', true)->latest('observed_on')->orderByDesc('wow_pct')->limit(4)->get()
                ->map(fn (PriceMetric $m) => [
                    'commodity' => $m->commodity->name,
                    'region' => $m->region->name,
                    'date' => $m->observed_on->toDateString(),
                    'price' => $m->price_idr,
                    'wow' => $m->wow_pct,
                    'source' => $m->source,
                ]),
        ]);
    }
}
