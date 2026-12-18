<?php

namespace App\Services\Sources;

use App\Models\Commodity;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Unofficial PIHPS aggregator (harga-pangan.fly.dev). Kept as a fallback: it
 * needs one request per province and commodity and has fewer cities than BI.
 */
class PihpsMirrorSource implements Source
{
    public function key(): string
    {
        return 'PIHPS_MIRROR';
    }

    public function domain(): string
    {
        return 'harga';
    }

    public function label(): string
    {
        return 'PIHPS mirror (tidak resmi)';
    }

    public function fetch(Collection $regions, int $days): array
    {
        $commodities = Commodity::all();
        $provinces = $regions->pluck('province.name')->filter()->unique()->values()->all();
        $targets = array_values(array_map('strval', $regions->pluck('name')->all()));

        $rows = [];
        $attempts = 0;
        $failures = 0;
        foreach ($provinces as $province) {
            foreach ($commodities as $commodity) {
                $attempts++;
                try {
                    $response = Http::timeout(30)->retry(2, 1500, throw: false)
                        ->get(config('nusapulse.sources.pihps_mirror').'/harga/historis', [
                            'komoditas' => $commodity->name,
                            'provinsi' => $province,
                            'hari' => $days,
                        ]);
                } catch (ConnectionException $e) {
                    $failures++;

                    continue;
                }
                if (! $response->successful()) {
                    $failures++;
                    Log::warning("PIHPS mirror {$province}/{$commodity->name}: HTTP {$response->status()}");

                    continue;
                }
                $rows = [...$rows, ...$this->parse($response->json() ?? [], $targets)];
            }
        }

        if ($attempts > 0 && $failures === $attempts) {
            throw new SourceException('PIHPS mirror tidak bisa diakses.');
        }

        return $rows;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @param  list<string>  $targets
     * @return list<array<string, mixed>>
     */
    public function parse(array $payload, array $targets): array
    {
        $rows = [];
        foreach ($payload['data'] ?? [] as $block) {
            $region = $block['wilayah'] ?? [];
            if (($region['level'] ?? null) !== 'kabupaten_kota' || ! in_array($region['nama'] ?? '', $targets, true)) {
                continue;
            }
            foreach ($block['riwayat'] ?? [] as $point) {
                $rows[] = [
                    'location' => $region['nama'],
                    'commodity' => $block['komoditas']['nama'] ?? null,
                    'observed_on' => $point['tanggal'] ?? null,
                    'price_idr' => $point['harga'] ?? null,
                    'unit' => $block['komoditas']['satuan'] ?? null,
                ];
            }
        }

        return $rows;
    }
}
