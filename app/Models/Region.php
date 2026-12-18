<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Region extends Model
{
    protected $fillable = [
        'province_id', 'bps_code', 'name', 'latitude', 'longitude',
        'is_production_hub', 'bmkg_adm4_code', 'bi_regency_id',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'is_production_hub' => 'boolean',
            'bi_regency_id' => 'integer',
        ];
    }

    /** @return BelongsTo<Province, $this> */
    public function province(): BelongsTo
    {
        return $this->belongsTo(Province::class);
    }

    /** @return HasMany<RegionAlias, $this> */
    public function aliases(): HasMany
    {
        return $this->hasMany(RegionAlias::class);
    }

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

    /** @return HasMany<WeatherObservation, $this> */
    public function weatherObservations(): HasMany
    {
        return $this->hasMany(WeatherObservation::class);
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
