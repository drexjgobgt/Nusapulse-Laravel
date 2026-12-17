<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Commodity extends Model
{
    use HasFactory;

    protected $fillable = ['name', 'category', 'unit', 'bi_commodity_id', 'wfp_name'];

    /** @return HasMany<PriceMetric, $this> */
    public function metrics(): HasMany
    {
        return $this->hasMany(PriceMetric::class);
    }
}
