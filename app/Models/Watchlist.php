<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Watchlist extends Model
{
    protected $fillable = ['user_id', 'commodity_id', 'region_id', 'threshold_pct', 'direction', 'notify_email', 'last_notified_on'];

    protected function casts(): array
    {
        return ['threshold_pct' => 'float', 'notify_email' => 'boolean', 'last_notified_on' => 'date'];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<Commodity, $this> */
    public function commodity(): BelongsTo
    {
        return $this->belongsTo(Commodity::class);
    }

    /** @return BelongsTo<Region, $this> */
    public function region(): BelongsTo
    {
        return $this->belongsTo(Region::class);
    }

    /** True when a week-on-week change crosses this watch's threshold in its direction. */
    public function isCrossedBy(?float $wowPct): bool
    {
        if ($wowPct === null) {
            return false;
        }

        return match ($this->direction) {
            'up' => $wowPct >= $this->threshold_pct,
            'down' => $wowPct <= -$this->threshold_pct,
            default => abs($wowPct) >= $this->threshold_pct,
        };
    }

    /** Latest metric date for this watch's commodity and region, not the global latest date. */
    public function latestMetricDate(): ?string
    {
        $latest = PriceMetric::where('commodity_id', $this->commodity_id)
            ->when($this->region_id, fn ($q) => $q->where('region_id', $this->region_id))
            ->max('observed_on');

        return $latest ? substr((string) $latest, 0, 10) : null;
    }
}
