<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WeatherObservation extends Model
{
    /** History sources in preference order. BMKG is a forecast and never history. */
    public const HISTORY_PRIORITY = ['OPEN_METEO' => 2, 'NASA_POWER' => 1, 'SEED' => 0];

    protected $fillable = ['region_id', 'observed_on', 'source', 'kind', 'rainfall_mm', 'temp_avg_c', 'humidity_pct'];

    protected function casts(): array
    {
        return [
            'observed_on' => 'date',
            'rainfall_mm' => 'float',
            'temp_avg_c' => 'float',
            'humidity_pct' => 'float',
        ];
    }

    /** @return BelongsTo<Region, $this> */
    public function region(): BelongsTo
    {
        return $this->belongsTo(Region::class);
    }
}
