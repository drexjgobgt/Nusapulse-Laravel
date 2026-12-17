<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AnomalyEvent extends Model
{
    public const CATEGORIES = [
        'CUACA_EKSTREM', 'GANGGUAN_DISTRIBUSI', 'TREN_MUSIMAN', 'KENAIKAN_BIAYA_PRODUKSI', 'TIDAK_DIKETAHUI',
    ];

    protected $fillable = [
        'price_metric_id', 'root_cause_category', 'confidence_score', 'summary',
        'recommended_action', 'news', 'provider', 'explained_wow_pct',
    ];

    protected function casts(): array
    {
        return ['news' => 'array', 'confidence_score' => 'float', 'explained_wow_pct' => 'float'];
    }

    /** @return BelongsTo<PriceMetric, $this> */
    public function metric(): BelongsTo
    {
        return $this->belongsTo(PriceMetric::class, 'price_metric_id');
    }
}
