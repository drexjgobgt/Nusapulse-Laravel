<?php

use App\Models\AnomalyEvent;
use App\Models\Commodity;
use App\Models\PriceMetric;
use App\Models\Region;
use App\Services\Pipeline\AnomalyExplainer;
use Illuminate\Support\Facades\Http;

beforeEach(fn () => seedReference());

function anomalyFixture(array $attributes = []): PriceMetric
{
    $region = Region::first();
    $commodity = Commodity::where('name', 'Cabai Rawit Merah')->first();

    return PriceMetric::create([
        'region_id' => $region->id,
        'commodity_id' => $commodity->id,
        'observed_on' => '2026-12-18',
        'price_idr' => 87000,
        'source' => 'BI_PIHPS',
        'wow_pct' => 20,
        'z_score' => 3,
        'is_anomaly' => true,
        ...$attributes,
    ]);
}

function geminiPayload(array $payload): array
{
    return ['candidates' => [['content' => ['parts' => [['text' => json_encode($payload)]]]]]];
}

it('sanitizes Gemini output and keeps only http news links', function () {
    config(['nusapulse.gemini.key' => 'test-key']);
    Http::fake([
        'news.google.com/*' => Http::response(
            '<rss><channel>'
            .'<item><title>Harga cabai naik</title><link>https://example.id/a</link><pubDate>Fri, 18 Dec 2026</pubDate></item>'
            .'<item><title>Jebakan</title><link>javascript:alert(1)</link></item>'
            .'</channel></rss>',
        ),
        'generativelanguage.googleapis.com/*' => Http::response(geminiPayload([
            'root_cause_category' => 'BANJIR',
            'confidence_score' => 7,
            'summary' => 'Harga naik karena pasokan terbatas.',
            'recommended_action' => 'Pantau pasokan.',
        ])),
    ]);

    $event = app(AnomalyExplainer::class)->explain(anomalyFixture(), true);

    expect($event->provider)->toBe('gemini')
        ->and($event->root_cause_category)->toBe('TIDAK_DIKETAHUI')
        ->and($event->confidence_score)->toBe(1.0)
        ->and($event->summary)->toBe('Harga naik karena pasokan terbatas.')
        ->and($event->news)->toHaveCount(1)
        ->and($event->news[0]['link'])->toBe('https://example.id/a');
});

it('falls back to rule based when Gemini returns an empty summary', function () {
    config(['nusapulse.gemini.key' => 'test-key']);
    Http::fake([
        'news.google.com/*' => Http::response('<rss><channel></channel></rss>'),
        'generativelanguage.googleapis.com/*' => Http::response(geminiPayload([
            'root_cause_category' => 'CUACA_EKSTREM',
            'confidence_score' => 0.8,
            'summary' => '   ',
            'recommended_action' => 'Pantau.',
        ])),
    ]);

    $event = app(AnomalyExplainer::class)->explain(anomalyFixture(), true);

    expect($event->provider)->toBe('rule-based')
        ->and($event->root_cause_category)->toBe('TIDAK_DIKETAHUI')
        ->and($event->summary)->not->toBe('')
        ->and($event->news)->toBe([]);
});

it('falls back to rule based when Gemini is unreachable or returns invalid JSON', function () {
    config(['nusapulse.gemini.key' => 'test-key']);
    Http::fake([
        'news.google.com/*' => Http::response('<rss><channel></channel></rss>'),
        'generativelanguage.googleapis.com/*' => Http::response(
            ['candidates' => [['content' => ['parts' => [['text' => 'not json']]]]]],
        ),
    ]);

    $event = app(AnomalyExplainer::class)->explain(anomalyFixture(), true);
    expect($event->provider)->toBe('rule-based')
        ->and($event->summary)->not->toBe('');

    Http::fake([
        'news.google.com/*' => Http::response('<rss><channel></channel></rss>'),
        'generativelanguage.googleapis.com/*' => Http::response('down', 500),
    ]);

    $second = app(AnomalyExplainer::class)->explain(anomalyFixture(['observed_on' => '2026-12-17']), true);
    expect($second->provider)->toBe('rule-based')
        ->and($second->summary)->not->toBe('');
});

it('explains all pending anomalies with rules even when max_ai_calls is small', function () {
    config(['nusapulse.max_ai_calls' => 2]);
    for ($i = 0; $i < 12; $i++) {
        anomalyFixture(['observed_on' => now()->parse('2026-11-01')->addDays($i)->toDateString()]);
    }

    $explainer = app(AnomalyExplainer::class);

    expect($explainer->explainPending(false))->toBe(12)
        ->and(AnomalyEvent::count())->toBe(12)
        ->and(AnomalyEvent::where('provider', 'rule-based')->count())->toBe(12)
        ->and($explainer->explainPending(true))->toBe(0);
});

it('caps Gemini calls per run while still explaining the rest with rules', function () {
    config(['nusapulse.gemini.key' => 'test-key', 'nusapulse.max_ai_calls' => 2]);
    Http::fake([
        'news.google.com/*' => Http::response('<rss><channel></channel></rss>'),
        'generativelanguage.googleapis.com/*' => Http::response(geminiPayload([
            'root_cause_category' => 'TIDAK_DIKETAHUI',
            'confidence_score' => 0.4,
            'summary' => 'Dugaan sementara.',
            'recommended_action' => 'Pantau.',
        ])),
    ]);
    for ($i = 0; $i < 4; $i++) {
        anomalyFixture(['observed_on' => now()->parse('2026-11-01')->addDays($i)->toDateString()]);
    }

    expect(app(AnomalyExplainer::class)->explainPending(true))->toBe(4)
        ->and(AnomalyEvent::count())->toBe(4)
        ->and(AnomalyEvent::where('provider', 'gemini')->count())->toBe(2)
        ->and(AnomalyEvent::where('provider', 'rule-based')->count())->toBe(2);
});
