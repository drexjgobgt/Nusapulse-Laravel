<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class IngestRun extends Model
{
    protected $fillable = [
        'domain', 'source', 'status', 'rows_fetched', 'rows_valid', 'rows_quarantined',
        'latest_date', 'error', 'triggered_by', 'started_at', 'finished_at',
    ];

    protected function casts(): array
    {
        return ['latest_date' => 'date', 'started_at' => 'datetime', 'finished_at' => 'datetime'];
    }

    /** @return BelongsTo<User, $this> */
    public function trigger(): BelongsTo
    {
        return $this->belongsTo(User::class, 'triggered_by');
    }

    public function durationMs(): ?int
    {
        return $this->finished_at ? (int) $this->started_at->diffInMilliseconds($this->finished_at) : null;
    }
}
