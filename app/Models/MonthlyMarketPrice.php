<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyMarketPrice extends Model
{
    protected $fillable = [
        'region_id', 'commodity_id', 'month', 'province', 'admin2', 'market', 'wfp_market_id',
        'wfp_commodity', 'wfp_commodity_id', 'unit', 'price_type', 'price_flag', 'price_idr', 'price_usd',
    ];

    protected function casts(): array
    {
        return ['month' => 'date', 'price_idr' => 'float', 'price_usd' => 'float'];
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
}
