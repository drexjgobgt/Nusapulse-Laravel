<?php

namespace App\Services\Sources;

use App\Models\Commodity;
use Carbon\CarbonImmutable as Carbon;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Bank Indonesia PIHPS, read from the JSON endpoints behind bi.go.id/hargapangan.
 * One request per city returns every commodity for the whole date range.
 */
class BiPihpsSource implements Source
{
    public function key(): string
    {
        return 'BI_PIHPS';
    }

    public function domain(): string
    {
        return 'harga';
    }

    public function label(): string
    {
        return 'PIHPS Bank Indonesia';
    }

    public function fetch(Collection $regions, int $days): array
    {
        $commodities = Commodity::whereNotNull('bi_commodity_id')->get()
            ->keyBy(fn (Commodity $c) => $this->normalize($c->name));
        $end = now('Asia/Jakarta')->startOfDay();
        $start = $end->subDays($days - 1);

        $rows = [];
        $failures = 0;
        $targets = $regions->filter(fn ($r) => $r->bi_regency_id && $r->province?->bi_province_id);

        foreach ($targets as $region) {
            try {
                $response = Http::timeout(40)->retry(2, 1500, throw: false)
                    ->withUserAgent('NusaPulse/1.0 (academic project)')
                    ->get(config('nusapulse.sources.bi_pihps').'/TabelHarga/GetGridDataDaerah', [
                        'price_type_id' => 1,
                        'comcat_id' => '',
                        'province_id' => $region->province->bi_province_id,
                        'regency_id' => $region->bi_regency_id,
                        'market_id' => '',
                        'tipe_laporan' => 1,
                        'start_date' => $start->toDateString(),
                        'end_date' => $end->toDateString(),
                    ]);
            } catch (ConnectionException $e) {
                $failures++;
                Log::warning("BI PIHPS {$region->name} unreachable: {$e->getMessage()}");

                continue;
            }

            if (! $response->successful()) {
                $failures++;
                Log::warning("BI PIHPS {$region->name} returned HTTP {$response->status()}");

                continue;
            }

            $rows = [...$rows, ...$this->parse($response->json('data') ?? [], $region->id, $commodities)];
        }

        if ($targets->isNotEmpty() && $failures === $targets->count()) {
            throw new SourceException('Semua permintaan ke PIHPS Bank Indonesia gagal.');
        }

        return $rows;
    }

    /**
     * @param  array<int, array<string, mixed>>  $data
     * @param  Collection<string, Commodity>  $commodities
     * @return list<array<string, mixed>>
     */
    public function parse(array $data, int $regionId, Collection $commodities): array
    {
        $rows = [];
        foreach ($data as $item) {
            // Level 1 rows are category averages; only level 2 is a priced commodity.
            if ((int) ($item['level'] ?? 0) !== 2) {
                continue;
            }
            $commodity = $commodities->get($this->normalize((string) ($item['name'] ?? '')));
            foreach ($item as $key => $value) {
                if (! preg_match('#^\d{2}/\d{2}/\d{4}$#', (string) $key)) {
                    continue;
                }
                $price = $this->number($value);
                if ($price === null) {
                    continue;
                }
                $rows[] = [
                    'region_id' => $regionId,
                    'commodity_id' => $commodity?->id,
                    'commodity' => trim((string) $item['name']),
                    'observed_on' => Carbon::createFromFormat('d/m/Y', $key)->toDateString(),
                    'price_idr' => $price,
                    'unit' => $commodity?->unit,
                ];
            }
        }

        return $rows;
    }

    private function number(mixed $value): ?float
    {
        $digits = preg_replace('/[^0-9]/', '', (string) $value);

        return $digits === '' || $digits === '0' ? null : (float) $digits;
    }

    private function normalize(string $name): string
    {
        return mb_strtolower(preg_replace('/\s+/', ' ', trim($name)));
    }
}
