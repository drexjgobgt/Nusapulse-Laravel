<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 16)->default('user')->after('email');
        });

        Schema::create('provinces', function (Blueprint $table) {
            $table->id();
            $table->string('bps_code', 8)->unique();
            $table->string('name');
            $table->string('iso_code', 8)->nullable();
            // Bank Indonesia PIHPS uses its own province ids, not BPS codes.
            $table->unsignedInteger('bi_province_id')->nullable();
            $table->timestamps();
        });

        Schema::create('regions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('province_id')->constrained()->restrictOnDelete();
            $table->string('bps_code', 8)->unique();
            $table->string('name');
            $table->decimal('latitude', 9, 6)->nullable();
            $table->decimal('longitude', 9, 6)->nullable();
            $table->boolean('is_production_hub')->default(false);
            $table->string('bmkg_adm4_code', 20)->nullable();
            $table->unsignedInteger('bi_regency_id')->nullable();
            $table->timestamps();
        });

        Schema::create('commodities', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->string('category');
            $table->string('unit', 16)->default('kg');
            $table->string('bi_commodity_id', 16)->nullable();
            $table->string('wfp_name')->nullable();
            $table->timestamps();
        });

        Schema::create('region_aliases', function (Blueprint $table) {
            $table->id();
            $table->string('source', 32);
            $table->string('raw_name');
            $table->foreignId('region_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['source', 'raw_name']);
        });

        Schema::create('price_observations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('region_id')->constrained()->cascadeOnDelete();
            $table->foreignId('commodity_id')->constrained()->cascadeOnDelete();
            $table->date('observed_on');
            $table->decimal('price_idr', 12, 2);
            $table->string('source', 32);
            $table->string('source_unit', 16)->nullable();
            $table->timestamps();
            // One row per source: a second source never overwrites the first.
            $table->unique(['region_id', 'commodity_id', 'observed_on', 'source'], 'price_obs_unique');
            $table->index(['commodity_id', 'observed_on']);
        });

        Schema::create('weather_observations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('region_id')->constrained()->cascadeOnDelete();
            $table->date('observed_on');
            $table->string('source', 32);
            $table->string('kind', 24);
            $table->decimal('rainfall_mm', 7, 2)->nullable();
            $table->decimal('temp_avg_c', 5, 2)->nullable();
            $table->decimal('humidity_pct', 5, 2)->nullable();
            $table->timestamps();
            $table->unique(['region_id', 'observed_on', 'source'], 'weather_obs_unique');
        });

        Schema::create('monthly_market_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('region_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('commodity_id')->nullable()->constrained()->nullOnDelete();
            $table->date('month');
            $table->string('province')->nullable();
            $table->string('admin2')->nullable();
            $table->string('market');
            $table->unsignedInteger('wfp_market_id');
            $table->string('wfp_commodity');
            $table->unsignedInteger('wfp_commodity_id');
            $table->string('unit', 16);
            $table->string('price_type', 16);
            $table->string('price_flag', 16);
            $table->decimal('price_idr', 12, 2);
            $table->decimal('price_usd', 10, 2)->nullable();
            $table->timestamps();
            $table->unique(['wfp_market_id', 'wfp_commodity_id', 'month', 'price_type', 'unit'], 'wfp_unique');
            $table->index(['commodity_id', 'month']);
        });

        Schema::create('price_metrics', function (Blueprint $table) {
            $table->id();
            $table->foreignId('region_id')->constrained()->cascadeOnDelete();
            $table->foreignId('commodity_id')->constrained()->cascadeOnDelete();
            $table->date('observed_on');
            $table->decimal('price_idr', 12, 2);
            $table->string('source', 32);
            $table->double('dod_pct')->nullable();
            $table->double('wow_pct')->nullable();
            $table->double('mean_30')->nullable();
            $table->double('std_30')->nullable();
            $table->double('z_score')->nullable();
            $table->double('rainfall_7d')->nullable();
            $table->double('rainfall_14d')->nullable();
            $table->boolean('is_anomaly')->default(false);
            $table->timestamps();
            $table->unique(['region_id', 'commodity_id', 'observed_on'], 'metric_unique');
            $table->index(['observed_on', 'is_anomaly']);
        });

        Schema::create('anomaly_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('price_metric_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('root_cause_category', 32);
            $table->double('confidence_score');
            $table->text('summary');
            $table->text('recommended_action');
            $table->json('news')->nullable();
            $table->string('provider', 32);
            $table->double('explained_wow_pct')->nullable();
            $table->timestamps();
        });

        Schema::create('quarantined_records', function (Blueprint $table) {
            $table->id();
            $table->string('domain', 16);
            $table->string('source', 32);
            $table->json('payload');
            $table->string('rules');
            $table->string('status', 16)->default('pending');
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->string('review_note')->nullable();
            $table->timestamps();
            $table->index(['status', 'created_at']);
        });

        Schema::create('ingest_runs', function (Blueprint $table) {
            $table->id();
            $table->string('domain', 16);
            $table->string('source', 32);
            $table->string('status', 16)->default('running');
            $table->unsignedInteger('rows_fetched')->default(0);
            $table->unsignedInteger('rows_valid')->default(0);
            $table->unsignedInteger('rows_quarantined')->default(0);
            $table->date('latest_date')->nullable();
            $table->text('error')->nullable();
            $table->foreignId('triggered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('started_at');
            $table->timestamp('finished_at')->nullable();
            $table->timestamps();
            $table->index(['source', 'started_at']);
        });

        Schema::create('watchlists', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('commodity_id')->constrained()->cascadeOnDelete();
            $table->foreignId('region_id')->nullable()->constrained()->cascadeOnDelete();
            $table->decimal('threshold_pct', 5, 2);
            $table->string('direction', 8)->default('up');
            $table->boolean('notify_email')->default(true);
            $table->date('last_notified_on')->nullable();
            $table->timestamps();
        });

        Schema::create('notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('type');
            $table->morphs('notifiable');
            $table->text('data');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach ([
            'notifications', 'watchlists', 'ingest_runs', 'quarantined_records', 'anomaly_events',
            'price_metrics', 'monthly_market_prices', 'weather_observations', 'price_observations',
            'region_aliases', 'commodities', 'regions', 'provinces',
        ] as $table) {
            Schema::dropIfExists($table);
        }

        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('role'));
    }
};
