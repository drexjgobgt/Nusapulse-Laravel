<?php

use App\Http\Controllers\Admin;
use App\Http\Controllers\AnomalyController;
use App\Http\Controllers\AskController;
use App\Http\Controllers\BasketController;
use App\Http\Controllers\CompareController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\PriceController;
use App\Http\Controllers\SignalController;
use App\Http\Controllers\SourceController;
use App\Http\Controllers\WatchlistController;
use App\Http\Controllers\WelcomeController;
use Illuminate\Support\Facades\Route;

Route::get('/', WelcomeController::class)->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');

    Route::get('harga', [PriceController::class, 'index'])->name('prices.index');
    Route::get('harga/ekspor', [PriceController::class, 'export'])->middleware('throttle:10,1')->name('prices.export');

    Route::get('bandingkan', CompareController::class)->name('compare');
    Route::get('keranjang', BasketController::class)->name('basket');
    Route::get('sinyal-dini', SignalController::class)->name('signals');

    Route::get('anomali', [AnomalyController::class, 'index'])->name('anomalies.index');
    Route::get('anomali/ekspor', [AnomalyController::class, 'export'])->middleware('throttle:10,1')->name('anomalies.export');
    Route::get('anomali/{metric}', [AnomalyController::class, 'show'])->name('anomalies.show');

    Route::get('tanya', AskController::class)->middleware('throttle:20,1')->name('ask');
    Route::get('sumber', SourceController::class)->name('sources');

    Route::get('watchlist', [WatchlistController::class, 'index'])->name('watchlist.index');
    Route::post('watchlist', [WatchlistController::class, 'store'])->name('watchlist.store');
    Route::put('watchlist/{watchlist}', [WatchlistController::class, 'update'])->name('watchlist.update');
    Route::delete('watchlist/{watchlist}', [WatchlistController::class, 'destroy'])->name('watchlist.destroy');
    Route::post('notifikasi/baca-semua', [WatchlistController::class, 'readAll'])->name('notifications.read-all');
    Route::post('notifikasi/{id}/baca', [WatchlistController::class, 'readNotification'])->name('notifications.read');

    Route::prefix('admin')->name('admin.')->middleware('can:admin')->group(function () {
        Route::resource('komoditas', Admin\CommodityController::class)->only(['index', 'store', 'update', 'destroy'])
            ->names('commodities')->parameters(['komoditas' => 'commodity']);
        Route::resource('wilayah', Admin\RegionController::class)->only(['index', 'store', 'update', 'destroy'])
            ->names('regions')->parameters(['wilayah' => 'region']);
        Route::resource('alias', Admin\RegionAliasController::class)->only(['index', 'store', 'destroy'])
            ->names('aliases')->parameters(['alias' => 'alias']);

        Route::get('karantina', [Admin\QuarantineController::class, 'index'])->name('quarantine.index');
        Route::post('karantina/{record}/proses-ulang', [Admin\QuarantineController::class, 'reprocess'])->name('quarantine.reprocess');
        Route::post('karantina/{record}/tolak', [Admin\QuarantineController::class, 'reject'])->name('quarantine.reject');

        Route::get('pipeline', [Admin\IngestRunController::class, 'index'])->name('runs.index');
        Route::post('pipeline', [Admin\IngestRunController::class, 'store'])->middleware('throttle:6,1')->name('runs.store');
    });
});

require __DIR__.'/settings.php';
