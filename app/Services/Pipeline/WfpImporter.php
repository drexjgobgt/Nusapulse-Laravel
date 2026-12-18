<?php

namespace App\Services\Pipeline;

use App\Models\Commodity;
use App\Models\IngestRun;
use App\Models\MonthlyMarketPrice;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

/**
 * WFP VAM monthly market prices for Indonesia, published on HDX as one CSV.
 * Only markets in tracked regions and the national average are imported.
 */
class WfpImporter
{
    public function run(?string $file = null, ?User $by = null): IngestRun
    {
        $run = IngestRun::create([
            'domain' => 'harga', 'source' => 'WFP', 'status' => 'running',
            'triggered_by' => $by?->id, 'started_at' => now(),
        ]);

        $path = null;
        try {
            $path = $file ?? $this->download();
            [$fetched, $stored, $latest] = $this->import($path);
            $run->fill([
                'rows_fetched' => $fetched, 'rows_valid' => $stored, 'latest_date' => $latest,
                'status' => $stored > 0 ? 'ok' : 'empty',
            ]);
        } catch (Throwable $e) {
            Log::error('WFP import failed', ['error' => $e->getMessage()]);
            $run->fill(['status' => 'failed', 'error' => mb_substr($e->getMessage(), 0, 500)]);
        } finally {
            if ($path !== null && ! $file) {
                @unlink($path);
            }
        }

        $run->finished_at = now();
        $run->save();

        return $run;
    }

    private function download(): string
    {
        $path = storage_path('app/private/wfp_food_prices_idn_'.Str::uuid().'.csv');
        @mkdir(dirname($path), 0775, true);

        try {
            $response = Http::timeout(120)->sink($path)->get(config('nusapulse.sources.wfp_csv'));
            if (! $response->successful()) {
                throw new RuntimeException("Unduhan WFP gagal (HTTP {$response->status()}).");
            }
        } catch (Throwable $e) {
            @unlink($path);

            throw $e;
        }

        return $path;
    }

    /** @return array{0: int, 1: int, 2: ?string} rows read, rows stored, latest month */
    public function import(string $path): array
    {
        $handle = fopen($path, 'r');
        if (! $handle) {
            throw new RuntimeException('File WFP tidak bisa dibuka.');
        }

        $header = fgetcsv($handle, escape: '');
        if (! $header || ! in_array('commodity_id', $header, true)) {
            throw new RuntimeException('Format CSV WFP tidak dikenali.');
        }

        $resolver = new RegionResolver('WFP');
        $commodities = Commodity::whereNotNull('wfp_name')->pluck('id', 'wfp_name');
        $now = now();
        $buffer = [];
        $read = 0;
        $stored = 0;
        $latest = null;

        while (($line = fgetcsv($handle, escape: '')) !== false) {
            if (count($line) !== count($header)) {
                continue;
            }
            $row = array_combine($header, $line);
            // HDX files carry a second header row of HXL tags (#date, ...).
            if (str_starts_with($row['date'], '#')) {
                continue;
            }
            $read++;

            $national = $row['market'] === 'National Average';
            $regionId = $national ? null : $resolver->resolve($row['admin2']);
            if (! $national && ! $regionId) {
                continue;
            }
            if ($row['currency'] !== 'IDR' || ! is_numeric($row['price'])) {
                continue;
            }
            $commodityId = $commodities[$row['commodity']] ?? null;
            if ($commodityId === null) {
                continue;
            }

            $buffer[] = [
                'region_id' => $regionId,
                'commodity_id' => $commodityId,
                'month' => $row['date'],
                'province' => $row['admin1'] ?: null,
                'admin2' => $row['admin2'] ?: null,
                'market' => $row['market'],
                'wfp_market_id' => (int) $row['market_id'],
                'wfp_commodity' => $row['commodity'],
                'wfp_commodity_id' => (int) $row['commodity_id'],
                'unit' => $row['unit'],
                'price_type' => $row['pricetype'],
                'price_flag' => $row['priceflag'],
                'price_idr' => (float) $row['price'],
                'price_usd' => is_numeric($row['usdprice']) ? (float) $row['usdprice'] : null,
                'created_at' => $now,
                'updated_at' => $now,
            ];
            $latest = max($latest ?? '', $row['date']);

            if (count($buffer) >= 500) {
                $stored += $this->flush($buffer);
                $buffer = [];
            }
        }
        fclose($handle);
        $stored += $this->flush($buffer);

        return [$read, $stored, $latest];
    }

    /** @param list<array<string, mixed>> $rows */
    private function flush(array $rows): int
    {
        if (! $rows) {
            return 0;
        }
        MonthlyMarketPrice::upsert(
            $rows,
            ['wfp_market_id', 'wfp_commodity_id', 'month', 'price_type', 'unit'],
            ['region_id', 'commodity_id', 'price_idr', 'price_usd', 'price_flag', 'updated_at'],
        );

        return count($rows);
    }
}
