# Bramble Atlas — redesign verification

2026-11-30. This report supersedes the original portfolio's shallow-content acceptance report.

## Executed checks

| Check | Current result |
| --- | --- |
| Strict unused-symbol lint and typecheck | Passed |
| Model/platform tests | 12 passed |
| Production build | Passed; cache `5903154b8341bb3b` |
| Complete Chromium + WebKit suite | 24 passed; no failures, flakes or skips |
| Portrait layouts | 320×640, 390×844 and 440×956 CSS pixels |

Production browser tests cover offline launch, waiting-worker updates, missing/corrupt cache repair, settings, pause/resume, reload, denied/corrupt storage and visibility suspension. The browser JSON records exact tests and timestamps. `React + TypeScript` remains independently installable and buildable.

## Content, decisions and replay

30 distinct cards, three asymmetric starter decks, twelve encounters per run, four biomes and four guardian rule sets.

Across 60 seeded runs (20 per starter), the former generic card policy wins 8; a guardian-aware policy wins 30. Aware results are 7/20 Keeper, 14/20 Wayfarer and 9/20 Herbalist. These are fixed policy comparisons, not player win-rate estimates. Each starter completes a full twelve-encounter run through actual browser input. Direct tests isolate armor, reflection, poison immunity and travel evasion.

v4 profile preserves prior settings and records while resetting incompatible active expeditions. Saved card identities and phases are validated.

## Evidence

[Unit JSON](evidence/unit-results.json), [complete browser JSON](evidence/browser-results.json). [Depth results](evidence/depth-policy.json). [Menu](evidence/chromium-menu.png), [gameplay](evidence/chromium-game.png), [settings](evidence/chromium-settings.png). The portfolio [quality report](../../QUALITY-REPORT.md) links the current comparison sheets and size measurements. Older unreferenced screenshots/logs may describe the prototype; the JSON and named redesign evidence govern this report.

## Size and measurement limits

Current distribution: **271.0 KiB raw**, **101.9 KiB gzip estimate**. The estimate sums each built file compressed independently at level 9; it is not a measured hosted download. Source fingerprint and build/cache identity are in [build-measurements.json](../../evidence/build-measurements.json).

React renders after actions; there is no continuous gameplay animation loop.

These are automated rule/policy comparisons and desktop-browser playthroughs using UI input. Controlled clocks make timed sequences reproducible; they do not measure human reaction or learning. RAF samples describe desktop callback cadence, not phone GPU time. No human replayability study, physical iPhone test or live deployment is claimed.
