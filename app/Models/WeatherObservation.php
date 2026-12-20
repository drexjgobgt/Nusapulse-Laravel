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

    /**
     * One rainfall value per region and date, history sources only.
     * SEED rows are ignored once any live history exists.
     *
     * @return array<int, array<string, float>> [region_id][YYYY-MM-DD] => rainfall_mm
     */
    public static function dailyRainByRegion(): array
    {
        $priority = self::HISTORY_PRIORITY;
        $hasLive = self::whereIn('source', ['OPEN_METEO', 'NASA_POWER'])->exists();
        $rain = [];
        $chosen = [];
        self::query()
            ->where('kind', '!=', 'FORECAST')
            ->when($hasLive, fn ($q) => $q->where('source', '!=', 'SEED'))
            ->whereNotNull('rainfall_mm')
            ->select(['id', 'region_id', 'observed_on', 'rainfall_mm', 'source'])
            ->chunkById(5000, function ($chunk) use (&$rain, &$chosen, $priority) {
                foreach ($chunk as $row) {
                    $date = $row->observed_on->toDateString();
                    $rank = $priority[$row->source] ?? 0;
                    if (($chosen[$row->region_id][$date] ?? -1) < $rank) {
                        $chosen[$row->region_id][$date] = $rank;
                        $rain[$row->region_id][$date] = (float) $row->rainfall_mm;
                    }
                }
            });

        foreach ($rain as &$byDate) {
            ksort($byDate);
        }

        return $rain;
    }
}
