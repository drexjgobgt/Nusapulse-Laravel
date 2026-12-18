# NusaPulse Laravel: design

Date: 2026-12-17. Status: approved in conversation ("pas, langsung build").

## Intent

A university assignment whose only stated requirement is "use the latest Laravel".
NusaPulse (Python + FastAPI + DuckDB + React) is rebuilt as a Laravel 13 app in a
new repository. The old repository stays untouched as a reference.

## Goals

- All business logic in Laravel: ingestion, validation, anomaly scoring, alerts.
- Keep what the old product did: prices, weather, anomaly detection, source health,
  Gemini explanations framed as hypotheses, asking questions about the data.
- Add: auth with roles, master-data CRUD, watchlist alerts, quarantine review,
  pipeline history with manual runs, cross-region comparison, CSV export,
  token-protected read-only API.
- Add food data sources that were verified to work on 2026-12-17.

## Non-goals and anti-goals

- No mobile app, interactive map or payments.
- No source that was not tested (Bapanas Panel Harga and SP2KP return 401 without a key).
- No fabricated numbers on any page. Seed data is labelled SEED and excluded as soon
  as any live price exists.
- LLM output never runs as SQL.

## Constraints

- Laravel 13 needs PHP 8.3+. The machine has XAMPP PHP 8.2 first on PATH and
  Herd Lite PHP 8.5; the app is run with Herd Lite PHP.
- Default database is SQLite so the app runs with no setup; MySQL (XAMPP) is a
  documented switch. Code stays database-agnostic.

## Approaches considered

- A. Full Laravel, React kept through Inertia (picked). One backend language,
  scheduler and queue in Laravel, the existing console design carries over.
- B. Full Laravel with Blade + Livewire. Most "classic", but discards the console.
- C. Laravel as a web layer over the Python pipeline. Least work, but the core is
  not Laravel and graders must run two runtimes.

## Data sources (tested 2026-12-17)

| Source                                         | What                                          | Access                   |
| ---------------------------------------------- | --------------------------------------------- | ------------------------ |
| PIHPS Bank Indonesia (official site endpoints) | daily retail price, province and city         | keyless JSON             |
| PIHPS mirror (harga-pangan.fly.dev)            | daily retail price, kabupaten/kota            | keyless JSON, unofficial |
| WFP VAM via HDX                                | monthly market prices since 2007, IDR and USD | keyless CSV              |
| Open-Meteo                                     | daily weather history                         | keyless                  |
| NASA POWER                                     | gridded daily weather                         | keyless                  |
| BMKG                                           | 3-day forecast, never used as history         | keyless                  |
| Google News RSS                                | headlines for explanation context             | keyless                  |
| Gemini                                         | explanation + question parsing                | optional key             |

Prices are stored per source. Daily metrics use one price per region, commodity
and date by priority: BI official, then mirror, then SEED.

## Audit of the old project (fixed in the rewrite)

1. Day-on-day and week-on-week change used the exact calendar day. PIHPS has no
   weekend or holiday rows, so Monday DoD and post-holiday WoW were empty and
   anomalies were missed. Fix: compare with the latest price at or before t-k,
   within a tolerance (DoD 4 days, WoW 7 to 10 days).
2. Only one price row per key, so a second source overwrote the first. Fix: per-source rows.
3. Bapanas fallback hit an endpoint that now requires an API key: dead code. Removed.
4. Gemini `confidence_score` was not clamped to 0..1. Fix: clamp.
5. Quarantined food rows defaulted to source "BAPANAS" when unlabeled. Fix: explicit source.
6. Ask Data ran LLM-written SQL behind a regex blocklist. Fix: the model (or a local
   parser) returns a validated intent; queries are built with Eloquent.
7. The refresh endpoint had no authentication and the origin check skipped requests
   without an Origin header. Fix: admin-only route with CSRF and a policy.
8. The browser downloaded a ~6 MB snapshot of the whole warehouse. Fix: paginated,
   filtered server queries.
9. The write lock was in-process only, so the CLI and API could collide on DuckDB.
   Fix: relational database plus `withoutOverlapping` and a cache lock.

## Features

- Roles: `admin`, `user`. Admin-only pages behind a Gate.
- Master data CRUD: commodities, regions, region aliases.
- Watchlist: commodity, optional region, threshold %, direction. After each metric
  rebuild, a crossing notifies once per (watch, date) through database + mail
  notifications (mail goes to the log in development).
- Quarantine review: reprocess with current master data, or reject with a note.
- Pipeline history per source with duration and error; admin can queue a run.
- Compare: one commodity across regions on one date; WFP monthly long-term trend.
- CSV export of filtered prices and anomalies (streamed).
- API: `/api/v1/*` read-only, Sanctum tokens, rate limited; tokens managed in settings.

## Design direction

Ported from the old `DESIGN.md`: warm white surfaces, ink text, one muted olive
accent, solid ink reserved for the single urgent element. Dials ENERGY 2 / RHYTHM 2
/ MOTION 1. The starter kit's light/dark toggle stays, so both themes must work.

## Left to the builder

Component structure, exact query shapes, test layout, seed generator details.
