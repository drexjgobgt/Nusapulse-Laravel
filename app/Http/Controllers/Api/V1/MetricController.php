<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\MetricFilterRequest;
use App\Http\Resources\PriceMetricResource;
use App\Models\Commodity;
use App\Models\PriceMetric;
use App\Models\Region;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Read-only API for prices and anomalies. Requires a Sanctum token with the "read" ability. */
class MetricController extends Controller
{
    public function prices(MetricFilterRequest $request): AnonymousResourceCollection
    {
        return PriceMetricResource::collection(
            PriceMetric::with(['commodity', 'region'])->filter($request->filters())
                ->orderByDesc('observed_on')->orderBy('id')->paginate(100)->withQueryString()
        );
    }

    public function anomalies(MetricFilterRequest $request): AnonymousResourceCollection
    {
        return PriceMetricResource::collection(
            PriceMetric::with(['commodity', 'region', 'event'])->filter([...$request->filters(), 'anomaly' => true])
                ->orderByDesc('observed_on')->orderBy('id')->paginate(100)->withQueryString()
        );
    }

    public function commodities(): JsonResponse
    {
        return response()->json(['data' => Commodity::orderBy('id')->get(['id', 'name', 'category', 'unit'])]);
    }

    public function regions(): JsonResponse
    {
        return response()->json(['data' => Region::with('province:id,name')->orderBy('id')->get(['id', 'province_id', 'bps_code', 'name', 'latitude', 'longitude'])]);
    }
}
