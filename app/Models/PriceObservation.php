<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PriceObservation extends Model
{
    public const SEED = 'SEED';

    /** Higher wins when two sources report the same region, commodity and day. */
    public const PRIORITY = ['BI_PIHPS' => 3, 'PIHPS_MIRROR' => 2, 'SEED' => 0];

    protected $fillable = ['region_id', 'commodity_id', 'observed_on', 'price_idr', 'source', 'source_unit'];

    protected function casts(): array
    {
        return ['observed_on' => 'date', 'price_idr' => 'float'];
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
