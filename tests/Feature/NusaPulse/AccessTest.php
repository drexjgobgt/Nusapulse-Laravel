<?php

use App\Models\Commodity;
use App\Models\PriceMetric;
use App\Models\Region;
use App\Models\User;
use App\Models\Watchlist;
use App\Notifications\PriceAlert;
use App\Services\Pipeline\AlertEvaluator;
use App\Services\Pipeline\MetricsBuilder;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    seedReference();
    $calm = [50000, 50500, 49800, 50200, 50100, 49900, 50300, 50000, 50400, 49700, 50100, 50200, 49800, 50000, 50300];
    priceSeries(Region::first(), Commodity::where('name', 'Cabai Rawit Merah')->first(), [...$calm, 62000]);
    app(MetricsBuilder::class)->rebuild();
});

it('renders every console page for a signed-in user', function (string $route) {
    $this->actingAs(User::factory()->create())->get(route($route))->assertOk();
})->with(['dashboard', 'prices.index', 'compare', 'basket', 'signals', 'anomalies.index', 'ask', 'sources', 'watchlist.index', 'api-tokens.index']);

it('renders an anomaly detail page', function () {
    $metric = PriceMetric::where('is_anomaly', true)->first();

    $this->actingAs(User::factory()->create())->get(route('anomalies.show', $metric))->assertOk();
});

it('shows the public landing page', function () {
    $this->get(route('home'))->assertOk();
});

it('keeps admin pages for admins', function (string $route) {
    $this->actingAs(User::factory()->create())->get(route($route))->assertForbidden();
    $this->actingAs(admin())->get(route($route))->assertOk();
})->with(['admin.commodities.index', 'admin.regions.index', 'admin.aliases.index', 'admin.quarantine.index', 'admin.runs.index']);

it('exports filtered prices as CSV', function () {
    $response = $this->actingAs(User::factory()->create())->get(route('prices.export'));

    $response->assertOk();
    expect($response->headers->get('content-type'))->toContain('text/csv')
        ->and($response->streamedContent())->toContain('Cabai Rawit Merah');
});

it('answers a question with the local parser', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('ask', ['q' => 'anomali cabai rawit merah 30 hari']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('ask')->where('result.rows.0.commodity', 'Cabai Rawit Merah'));
});

it('lets users manage only their own watchlist', function () {
    $owner = User::factory()->create();
    $watch = Watchlist::create(['user_id' => $owner->id, 'commodity_id' => Commodity::first()->id, 'threshold_pct' => 10, 'direction' => 'up']);

    $this->actingAs(User::factory()->create())->delete(route('watchlist.destroy', $watch))->assertForbidden();
    $this->actingAs($owner)->delete(route('watchlist.destroy', $watch))->assertRedirect();
    expect(Watchlist::count())->toBe(0);
});

it('validates new watches', function () {
    $this->actingAs(User::factory()->create())
        ->post(route('watchlist.store'), ['commodity_id' => 999, 'threshold_pct' => 0, 'direction' => 'sideways'])
        ->assertSessionHasErrors(['commodity_id', 'threshold_pct', 'direction']);
});

it('sends a price alert once per metric date', function () {
    Notification::fake();
    $user = User::factory()->create();
    Watchlist::create(['user_id' => $user->id, 'commodity_id' => Commodity::where('name', 'Cabai Rawit Merah')->value('id'), 'threshold_pct' => 10, 'direction' => 'up']);

    expect(app(AlertEvaluator::class)->evaluate())->toBe(1)
        ->and(app(AlertEvaluator::class)->evaluate())->toBe(0);
    Notification::assertSentToTimes($user, PriceAlert::class, 1);
});

it('requires a token with the read ability for the API', function () {
    $this->getJson('/api/v1/prices')->assertUnauthorized();

    Sanctum::actingAs(User::factory()->create(), ['write']);
    $this->getJson('/api/v1/prices')->assertForbidden();

    Sanctum::actingAs(User::factory()->create(), ['read']);
    $this->getJson('/api/v1/anomalies')->assertOk()->assertJsonPath('data.0.commodity.name', 'Cabai Rawit Merah');
});

it('issues an API token and shows it once', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('api-tokens.store'), ['name' => 'laptop'])->assertRedirect();

    expect($user->tokens()->first()->abilities)->toBe(['read']);
});

it('seeds a verified admin and a local demo user', function () {
    $this->seed(DatabaseSeeder::class);

    $admin = User::where('email', config('nusapulse.seed.admin_email'))->firstOrFail();
    $demo = User::where('email', 'pengguna@nusapulse.test')->firstOrFail();

    expect($admin->isAdmin())->toBeTrue()
        ->and($admin->email_verified_at)->not->toBeNull()
        ->and($demo->email_verified_at)->not->toBeNull()
        ->and($demo->isAdmin())->toBeFalse();
});
