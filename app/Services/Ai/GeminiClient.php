<?php

namespace App\Services\Ai;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/** Minimal Gemini REST client with structured JSON output and a model fallback chain. */
class GeminiClient
{
    public function available(): bool
    {
        return filled(config('nusapulse.gemini.key'));
    }

    /**
     * @param  array<string, mixed>  $schema
     * @return array<string, mixed>
     */
    public function json(string $prompt, array $schema, int $timeout = 30): array
    {
        if (! $this->available()) {
            throw new RuntimeException('Gemini belum dikonfigurasi.');
        }

        $models = array_values(array_unique([config('nusapulse.gemini.model'), 'gemini-flash-lite-latest']));
        $lastError = null;
        foreach ($models as $model) {
            try {
                $response = Http::timeout($timeout)
                    ->withHeaders(['x-goog-api-key' => config('nusapulse.gemini.key')])
                    ->retry(2, 1200, fn ($e) => in_array(optional($e->response ?? null)->status(), [429, 500, 502, 503, 504], true), throw: false)
                    ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", [
                        'contents' => [['parts' => [['text' => $prompt]]]],
                        'generationConfig' => [
                            'temperature' => 0.2,
                            'responseMimeType' => 'application/json',
                            'responseSchema' => $schema,
                        ],
                    ]);
            } catch (ConnectionException $e) {
                $lastError = $e->getMessage();

                continue;
            }

            if (! $response->successful()) {
                $lastError = "HTTP {$response->status()}";

                continue;
            }

            $text = $response->json('candidates.0.content.parts.0.text');
            $decoded = is_string($text) ? json_decode($text, true) : null;
            if (is_array($decoded)) {
                return $decoded;
            }
            $lastError = 'Respons bukan JSON';
        }

        throw new RuntimeException("Gemini gagal: {$lastError}");
    }
}
