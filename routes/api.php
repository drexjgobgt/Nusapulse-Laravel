<?php

use App\Http\Controllers\Api\V1\MetricController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware(['auth:sanctum', 'abilities:read', 'throttle:60,1'])->name('api.v1.')->group(function () {
    Route::get('prices', [MetricController::class, 'prices'])->name('prices');
    Route::get('anomalies', [MetricController::class, 'anomalies'])->name('anomalies');
    Route::get('commodities', [MetricController::class, 'commodities'])->name('commodities');
    Route::get('regions', [MetricController::class, 'regions'])->name('regions');
});
