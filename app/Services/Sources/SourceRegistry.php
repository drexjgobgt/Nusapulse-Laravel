<?php

namespace App\Services\Sources;

use InvalidArgumentException;

class SourceRegistry
{
    /** Daily run order. The mirror is only used when BI returns nothing. */
    public const DAILY = ['BI_PIHPS', 'OPEN_METEO', 'NASA_POWER', 'BMKG'];

    /** @var array<string, class-string<Source>> */
    private const MAP = [
        'BI_PIHPS' => BiPihpsSource::class,
        'PIHPS_MIRROR' => PihpsMirrorSource::class,
        'OPEN_METEO' => OpenMeteoSource::class,
        'NASA_POWER' => NasaPowerSource::class,
        'BMKG' => BmkgSource::class,
    ];

    public function get(string $key): Source
    {
        $class = self::MAP[strtoupper($key)] ?? throw new InvalidArgumentException("Sumber tidak dikenal: {$key}");

        return app($class);
    }

    /** @return list<string> */
    public function keys(): array
    {
        return array_keys(self::MAP);
    }

    /** @return array<string, array{label: string, domain: string}> */
    public function describe(): array
    {
        $out = [];
        foreach ($this->keys() as $key) {
            $source = $this->get($key);
            $out[$key] = ['label' => $source->label(), 'domain' => $source->domain()];
        }
        $out['WFP'] = ['label' => 'WFP VAM (HDX), bulanan', 'domain' => 'harga'];

        return $out;
    }
}
