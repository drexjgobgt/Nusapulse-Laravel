<?php

use Illuminate\Support\Facades\Schedule;

// PIHPS publishes the day's prices in the morning; 06:30 WIB matches the old project.
Schedule::command('nusapulse:ingest')
    ->dailyAt('06:30')
    ->timezone('Asia/Jakarta')
    ->withoutOverlapping(60);

// WFP updates monthly.
Schedule::command('nusapulse:import-wfp')
    ->monthlyOn(20, '07:00')
    ->timezone('Asia/Jakarta')
    ->withoutOverlapping(60);
