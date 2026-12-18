<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Commodity extends Model
{
    protected $fillable = ['name', 'category', 'unit', 'bi_commodity_id', 'wfp_name'];

    /** @return HasMany<PriceMetric, $this> */
    public function metrics(): HasMany
    {
        return $this->hasMany(PriceMetric::class);
    }

    /** @return HasMany<PriceObservation, $this> */
    public function priceObservations(): HasMany
    {
        return $this->hasMany(PriceObservation::class);
    }

    /** @return HasMany<MonthlyMarketPrice, $this> */
    public function monthlyMarketPrices(): HasMany
    {
        return $this->hasMany(MonthlyMarketPrice::class);
    }

    /** @return HasMany<Watchlist, $this> */
    public function watchlists(): HasMany
    {
        return $this->hasMany(Watchlist::class);
    }
}
