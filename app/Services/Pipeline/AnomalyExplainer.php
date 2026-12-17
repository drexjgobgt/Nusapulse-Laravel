<?php

namespace App\Services\Pipeline;

use App\Models\AnomalyEvent;
use App\Models\PriceMetric;
use App\Services\Ai\GeminiClient;
use App\Services\Sources\GoogleNewsSource;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Writes an explanation for each anomaly. Every explanation is a hypothesis:
 * the rule-based fallback says so, and the model is told to pick
 * TIDAK_DIKETAHUI when the context does not support a cause.
 */
class AnomalyExplainer
{
    public function __construct(private GeminiClient $gemini, private GoogleNewsSource $news) {}

    public function explainPending(bool $useAi): int
    {
        $pending = PriceMetric::query()
            ->with(['region', 'commodity', 'event'])
            ->where('is_anomaly', true)
            ->where(function ($q) use ($useAi) {
                $q->whereDoesntHave('event')
                    // Re-explain when the numbers changed after a later refresh.
                    ->orWhereHas('event', fn ($e) => $e->whereColumn('explained_wow_pct', '!=', 'price_metrics.wow_pct'));
                if ($useAi) {
                    $q->orWhereHas('event', fn ($e) => $e->where('provider', 'rule-based'));
                }
            })
            ->latest('observed_on')
            ->limit(config('nusapulse.max_ai_calls'))
            ->get();

        foreach ($pending as $metric) {
            $this->explain($metric, $useAi);
        }

        return $pending->count();
    }

    public function explain(PriceMetric $metric, bool $useAi): AnomalyEvent
    {
        $news = [];
        $result = null;
        $provider = 'rule-based';

        if ($useAi && $this->gemini->available()) {
            $news = $this->news->headlines($metric->commodity->name, $metric->region->name, $metric->observed_on);
            try {
                $result = $this->gemini->json($this->prompt($metric, $news), $this->schema());
                $provider = 'gemini';
            } catch (Throwable $e) {
                Log::warning("Gemini explanation fell back: {$e->getMessage()}");
            }
        }

        $result = $this->sanitize($result ?? $this->fallback($metric));

        return AnomalyEvent::updateOrCreate(
            ['price_metric_id' => $metric->id],
            [
                ...$result,
                'news' => $news,
                'provider' => $provider,
                'explained_wow_pct' => $metric->wow_pct,
            ],
        );
    }

    /** @return array<string, mixed> */
    public function fallback(PriceMetric $metric): array
    {
        $rain = $metric->rainfall_14d === null
            ? 'data hujan 14 hari belum lengkap'
            : 'curah hujan 14 hari '.number_format($metric->rainfall_14d, 0, ',', '.').' mm';

        return [
            'root_cause_category' => 'TIDAK_DIKETAHUI',
            'confidence_score' => 0.35,
            'summary' => sprintf(
                'Harga %s di %s naik %s%% dibanding sepekan sebelumnya, dengan %s. '
                .'Kenaikan ini belum bisa dikaitkan dengan satu penyebab tanpa data pasokan dan berita terverifikasi.',
                $metric->commodity->name, $metric->region->name,
                number_format((float) $metric->wow_pct, 1, ',', '.'), $rain,
            ),
            'recommended_action' => 'Pantau harga 3 hari ke depan dan cek pasokan dari wilayah sentra.',
        ];
    }

    /**
     * @param  array<string, mixed>  $result
     * @return array<string, mixed>
     */
    private function sanitize(array $result): array
    {
        $category = strtoupper(trim((string) ($result['root_cause_category'] ?? '')));

        return [
            'root_cause_category' => in_array($category, AnomalyEvent::CATEGORIES, true) ? $category : 'TIDAK_DIKETAHUI',
            // The Python version stored whatever the model returned; clamp to 0..1.
            'confidence_score' => max(0.0, min(1.0, (float) ($result['confidence_score'] ?? 0))),
            'summary' => mb_substr(trim((string) ($result['summary'] ?? $result['summary_explanation_id'] ?? '')), 0, 2000),
            'recommended_action' => mb_substr(trim((string) ($result['recommended_action'] ?? '')), 0, 1000),
        ];
    }

    /** @param list<array{title: string, link: string, published: string}> $news */
    private function prompt(PriceMetric $metric, array $news): string
    {
        $headlines = collect($news)->map(fn ($n) => "- {$n['title']}")->implode("\n") ?: '-';
        $rain = $metric->rainfall_14d === null ? 'tidak tersedia' : round($metric->rainfall_14d).' mm';

        return 'Kamu analis pangan Indonesia. Jelaskan anomali harga berikut secara ringkas dan faktual. '
            ."Tulis sebagai dugaan, bukan kepastian.\n\n"
            ."Komoditas: {$metric->commodity->name}\nWilayah: {$metric->region->name}\n"
            ."Tanggal: {$metric->observed_on->toDateString()}\nHarga: Rp ".round($metric->price_idr)."\n"
            .'Perubahan sepekan: '.round((float) $metric->wow_pct, 1)."%\n"
            ."Curah hujan 14 hari: {$rain}\n\n"
            ."Judul berita 7 hari sebelum tanggal itu:\n{$headlines}\n\n"
            .'Bila konteks tidak mendukung penyebab tertentu, pilih TIDAK_DIKETAHUI.';
    }

    /** @return array<string, mixed> */
    private function schema(): array
    {
        return [
            'type' => 'object',
            'properties' => [
                'root_cause_category' => ['type' => 'string', 'enum' => AnomalyEvent::CATEGORIES],
                'confidence_score' => ['type' => 'number'],
                'summary' => ['type' => 'string'],
                'recommended_action' => ['type' => 'string'],
            ],
            'required' => ['root_cause_category', 'confidence_score', 'summary', 'recommended_action'],
        ];
    }
}
