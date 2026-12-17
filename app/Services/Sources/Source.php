<?php

namespace App\Services\Sources;

use App\Models\Region;
use Illuminate\Support\Collection;

interface Source
{
    /** Stored in the `source` column, e.g. BI_PIHPS. */
    public function key(): string;

    /** `harga` or `cuaca`. */
    public function domain(): string;

    public function label(): string;

    /**
     * Raw rows, not yet validated. Price rows carry region_id or location,
     * commodity_id or commodity, observed_on, price_idr and unit. Weather rows
     * carry region_id, observed_on, rainfall_mm, temp_avg_c, humidity_pct and kind.
     *
     * @param  Collection<int, Region>  $regions
     * @return list<array<string, mixed>>
     */
    public function fetch(Collection $regions, int $days): array;
}
