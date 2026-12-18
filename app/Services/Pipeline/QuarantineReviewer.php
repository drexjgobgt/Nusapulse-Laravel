<?php

namespace App\Services\Pipeline;

use App\Models\QuarantinedRecord;
use App\Models\User;
use App\Models\WeatherObservation;

/**
 * "Proses ulang" validates a quarantined row again with the current master data
 * (for example after an admin added a missing region alias). It never bypasses
 * the quality gate: a row that still breaks a rule stays in quarantine.
 */
class QuarantineReviewer
{
    public function __construct(private IngestPipeline $pipeline) {}

    /** @return array{ok: bool, rules: ?string} */
    public function reprocess(QuarantinedRecord $record, User $by): array
    {
        $gate = new QualityGate(new RegionResolver($record->source));
        [$valid, $rejected] = $record->domain === 'harga'
            ? $gate->prices([$record->payload])
            : $gate->weather([$record->payload]);

        if ($rejected) {
            $record->update(['rules' => $rejected[0]['rules']]);

            return ['ok' => false, 'rules' => $rejected[0]['rules']];
        }

        $this->pipeline->finishWith(function () use ($record, $by, $valid) {
            if ($record->domain === 'harga') {
                $this->pipeline->store($record->source, $valid);
            } else {
                WeatherObservation::upsert(
                    array_map(fn ($r) => [...$r, 'source' => $record->source, 'created_at' => now(), 'updated_at' => now()], $valid),
                    ['region_id', 'observed_on', 'source'],
                    ['kind', 'rainfall_mm', 'temp_avg_c', 'humidity_pct', 'updated_at'],
                );
            }

            $record->update([
                'status' => QuarantinedRecord::REPROCESSED,
                'reviewed_by' => $by->id,
                'reviewed_at' => now(),
                'review_note' => 'Lolos validasi ulang',
            ]);
        }, useAi: true);

        return ['ok' => true, 'rules' => null];
    }

    public function reject(QuarantinedRecord $record, User $by, ?string $note): void
    {
        $record->update([
            'status' => QuarantinedRecord::REJECTED,
            'reviewed_by' => $by->id,
            'reviewed_at' => now(),
            'review_note' => $note,
        ]);
    }
}
