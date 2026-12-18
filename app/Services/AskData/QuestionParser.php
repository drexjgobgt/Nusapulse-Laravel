<?php

namespace App\Services\AskData;

use App\Models\Commodity;
use App\Models\Region;
use App\Services\Ai\GeminiClient;
use App\Services\Pipeline\RegionResolver;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Reads a question into a QuestionIntent. Gemini is used when configured; the
 * local keyword parser always works and is the fallback. Either way the result
 * is checked against known ids and types before any query runs.
 */
class QuestionParser
{
    public function __construct(private GeminiClient $gemini) {}

    public function parse(string $question): QuestionIntent
    {
        if ($this->gemini->available()) {
            try {
                return $this->withGemini($question);
            } catch (Throwable $e) {
                Log::info("Ask Data fell back to local parser: {$e->getMessage()}");
            }
        }

        return $this->locally($question);
    }

    public function locally(string $question): QuestionIntent
    {
        $text = RegionResolver::normalize($question);

        $type = match (true) {
            (bool) preg_match('/anomali|lonjakan|melonjak|janggal/', $text) => 'anomalies',
            (bool) preg_match('/termurah|paling murah|terendah/', $text) => 'cheapest',
            (bool) preg_match('/naik paling|kenaikan terbesar|paling naik|naik tertinggi|kenaikan tertinggi/', $text) => 'biggest_rise',
            (bool) preg_match('/termahal|paling mahal|tertinggi/', $text) => 'most_expensive',
            (bool) preg_match('/tren|perkembangan|grafik|riwayat|sejak/', $text) => 'trend',
            default => 'latest',
        };

        $days = 30;
        if (preg_match('/(\d{1,3})\s*hari/', $text, $m)) {
            $days = (int) $m[1];
        } elseif (preg_match('/(\d{1,2})\s*minggu/', $text, $m)) {
            $days = (int) $m[1] * 7;
        } elseif (preg_match('/(\d{1,2})\s*bulan/', $text, $m)) {
            $days = (int) $m[1] * 30;
        } elseif (str_contains($text, 'minggu ini') || str_contains($text, 'sepekan')) {
            $days = 7;
        }

        return new QuestionIntent($type, $this->findCommodity($text), $this->findRegion($text), $this->clampDays($days), 'lokal');
    }

    private function withGemini(string $question): QuestionIntent
    {
        $commodities = Commodity::orderBy('name')->pluck('name', 'id');
        $regions = Region::orderBy('name')->pluck('name', 'id');

        $result = $this->gemini->json(
            "Ubah pertanyaan tentang harga pangan menjadi intent JSON. Jangan menulis SQL.\n"
            .'type: latest (harga terbaru), trend (riwayat harga), anomalies (lonjakan), cheapest, most_expensive, '
            ."biggest_rise (kenaikan sepekan terbesar).\n"
            ."commodity dan region harus persis salah satu dari daftar, atau string kosong.\n"
            .'Komoditas: '.$commodities->implode('; ')."\nWilayah: ".$regions->implode('; ')."\n"
            ."days: rentang hari, 1 sampai 365.\n\nPertanyaan: ".mb_substr($question, 0, 500),
            [
                'type' => 'object',
                'properties' => [
                    'type' => ['type' => 'string', 'enum' => QuestionIntent::TYPES],
                    'commodity' => ['type' => 'string'],
                    'region' => ['type' => 'string'],
                    'days' => ['type' => 'integer'],
                ],
                'required' => ['type', 'commodity', 'region', 'days'],
            ],
            20,
        );

        $type = in_array($result['type'] ?? null, QuestionIntent::TYPES, true) ? $result['type'] : 'latest';
        $commodityId = $commodities->search($result['commodity'] ?? '', true);
        $regionId = $regions->search($result['region'] ?? '', true);

        return new QuestionIntent(
            $type,
            is_int($commodityId) ? $commodityId : null,
            is_int($regionId) ? $regionId : null,
            $this->clampDays((int) ($result['days'] ?? 30)),
            'gemini',
        );
    }

    private function findCommodity(string $text): ?int
    {
        // Longest name first, so "cabai rawit merah" wins over "cabai rawit".
        $best = null;
        $bestLength = 0;
        foreach (Commodity::all(['id', 'name', 'category']) as $commodity) {
            foreach ([$commodity->name, $commodity->category] as $candidate) {
                $needle = RegionResolver::normalize($candidate);
                if ($needle !== '' && str_contains($text, $needle) && strlen($needle) > $bestLength) {
                    [$best, $bestLength] = [$commodity->id, strlen($needle)];
                }
            }
        }

        return $best;
    }

    private function findRegion(string $text): ?int
    {
        foreach (Region::all(['id', 'name']) as $region) {
            $short = trim(preg_replace('/^(kota|kab|kabupaten)\s+/', '', RegionResolver::normalize($region->name)));
            if ($short !== '' && preg_match('/\b'.preg_quote($short, '/').'\b/', $text)) {
                return $region->id;
            }
        }

        return null;
    }

    private function clampDays(int $days): int
    {
        return max(1, min(365, $days));
    }
}
