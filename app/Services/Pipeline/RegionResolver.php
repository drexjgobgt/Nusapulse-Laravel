<?php

namespace App\Services\Pipeline;

use App\Models\Region;
use App\Models\RegionAlias;

/** Maps messy source location names onto region ids. */
class RegionResolver
{
    /** @var array<string, int> */
    private array $map = [];

    public function __construct(?string $source = null)
    {
        foreach (Region::all(['id', 'name']) as $region) {
            $this->map[self::normalize($region->name)] = $region->id;
        }
        foreach (RegionAlias::query()->when($source, fn ($q) => $q->where('source', $source))->get(['raw_name', 'region_id']) as $alias) {
            $this->map[self::normalize($alias->raw_name)] = $alias->region_id;
        }
    }

    public static function normalize(?string $value): string
    {
        $text = mb_strtolower((string) $value);
        $text = str_replace(['prov.', 'kab.'], ['provinsi', 'kabupaten'], $text);
        $text = preg_replace('/[^a-z0-9\s]/', ' ', $text);

        return trim(preg_replace('/\s+/', ' ', $text));
    }

    public function resolve(?string $raw): ?int
    {
        $key = self::normalize($raw);
        if ($key === '') {
            return null;
        }
        if (isset($this->map[$key])) {
            return $this->map[$key];
        }

        // Close spelling only (typos, extra spaces), never a loose guess.
        $best = null;
        $bestScore = 0.0;
        foreach ($this->map as $name => $id) {
            similar_text($key, $name, $percent);
            if ($percent > $bestScore) {
                [$best, $bestScore] = [$id, $percent];
            }
        }

        return $bestScore >= 90 ? $best : null;
    }
}
