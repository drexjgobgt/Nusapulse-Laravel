<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class PriceMetric extends Model
{
    protected $fillable = [
        'region_id', 'commodity_id', 'observed_on', 'price_idr', 'source', 'dod_pct', 'wow_pct',
        'mean_30', 'std_30', 'z_score', 'rainfall_7d', 'rainfall_14d', 'is_anomaly',
    ];

    protected function casts(): array
    {
        return [
            'observed_on' => 'date',
            'price_idr' => 'float',
            'dod_pct' => 'float',
            'wow_pct' => 'float',
            'mean_30' => 'float',
            'std_30' => 'float',
            'z_score' => 'float',
            'rainfall_7d' => 'float',
            'rainfall_14d' => 'float',
            'is_anomaly' => 'boolean',
        ];
    }

    /** @return BelongsTo<Region, $this> */
    public function region(): BelongsTo
    {
        return $this->belongsTo(Region::class);
    }

    /** @return BelongsTo<Commodity, $this> */
    public function commodity(): BelongsTo
    {
        return $this->belongsTo(Commodity::class);
    }

    /** @return HasOne<AnomalyEvent, $this> */
    public function event(): HasOne
    {
        return $this->hasOne(AnomalyEvent::class);
    }

    /**
     * @param  Builder<PriceMetric>  $query
     * @param  array<string, mixed>  $filters
     */
    public function scopeFilter(Builder $query, array $filters): void
    {
        $query
            ->when($filters['commodity'] ?? null, fn ($q, $id) => $q->where('commodity_id', $id))
            ->when($filters['region'] ?? null, fn ($q, $id) => $q->where('region_id', $id))
            ->when($filters['from'] ?? null, fn ($q, $date) => $q->whereDate('observed_on', '>=', $date))
            ->when($filters['to'] ?? null, fn ($q, $date) => $q->whereDate('observed_on', '<=', $date))
            ->when($filters['anomaly'] ?? false, fn ($q) => $q->where('is_anomaly', true));
    }
}
