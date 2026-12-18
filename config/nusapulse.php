<?php

return [
    // Validation ranges (quality gate).
    'price_min' => 1_000,
    'price_max' => 500_000,
    'rain_max' => 500,
    'temp_min' => 10,
    'temp_max' => 45,

    // Anomaly rule: z-score above the threshold against the previous 30 calendar
    // days (at least 10 observations), and a week-on-week rise of at least 15%.
    'z_threshold' => 2.5,
    'wow_threshold' => 15.0,
    'min_history' => 10,

    // A previous price may be at most this many days older than the target
    // (t-1 and t-7), so weekends and holidays do not erase the comparison.
    'dod_tolerance_days' => 3,
    'wow_tolerance_days' => 3,

    'history_days' => (int) env('NUSAPULSE_HISTORY_DAYS', 90),
    'max_ai_calls' => (int) env('NUSAPULSE_MAX_AI_CALLS', 10),
    'stale_after_days' => 3,

    'seed' => [
        'admin_email' => env('NUSAPULSE_ADMIN_EMAIL', 'admin@nusapulse.test'),
        'admin_password' => env('NUSAPULSE_ADMIN_PASSWORD', 'password'),
    ],

    'sources' => [
        'bi_pihps' => 'https://www.bi.go.id/hargapangan/WebSite',
        'pihps_mirror' => 'https://harga-pangan.fly.dev',
        'open_meteo' => 'https://api.open-meteo.com/v1/forecast',
        'nasa_power' => 'https://power.larc.nasa.gov/api/temporal/daily/point',
        'bmkg' => 'https://api.bmkg.go.id/publik/prakiraan-cuaca',
        'news_rss' => 'https://news.google.com/rss/search',
        'wfp_csv' => env(
            'NUSAPULSE_WFP_CSV',
            'https://data.humdata.org/dataset/72cc0659-142b-41af-821a-cb981a852617/resource/2c0e732c-1d93-4366-8f19-0397064ac5d7/download/wfp_food_prices_idn.csv'
        ),
    ],

    'gemini' => [
        'key' => env('GEMINI_API_KEY'),
        'model' => env('GEMINI_MODEL', 'gemini-flash-lite-latest'),
    ],
];
