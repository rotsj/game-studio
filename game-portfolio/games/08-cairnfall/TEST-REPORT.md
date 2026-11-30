# Cairnfall — redesign verification

2026-11-30. This report supersedes the original portfolio's shallow-content acceptance report.

## Executed checks

| Check | Current result |
| --- | --- |
| Strict unused-symbol lint and typecheck | Passed |
| Model/platform tests | 11 passed |
| Production build | Passed; cache `972adcd83be0819a` |
| Complete Chromium + WebKit suite | 34 passed; no failures, flakes or skips |
| Portrait layouts | 320×640, 390×844 and 440×956 CSS pixels |

Production browser tests cover offline launch, waiting-worker updates, missing/corrupt cache repair, settings, pause/resume, reload, denied/corrupt storage and visibility suspension. The browser JSON records exact tests and timestamps. `Matter.js + Canvas 2D + TypeScript` remains independently installable and buildable.

## Content, decisions and replay

24 authored physics trials; five objective families; four physical stone shapes; finite supplies, varied platforms and wind.

Nominal player-input plans physically complete all 24 trials. The old centered-drop policy completes 4/24. Perturbing every planned x coordinate by −2 or +2 pixels yields 43/48 successful runs, with five unfinished plans concentrated in trials 6, 9 and 21. Touch-browser play completes trials 1, 3, 4, 5, 7, 12, 19 and 24. A real-time bridge run and an off-plinth failure also pass in both browsers.

v4 trials retain valid unlocks and medals from earlier saves, resetting incompatible active geometry. Separate audio preferences are retained. Body position, angle and velocities support restoration.

## Evidence

[Unit JSON](evidence/unit-results.json), [complete browser JSON](evidence/browser-results.json). [Depth results](evidence/depth-physics.json). [Menu](evidence/chromium-menu.png), [gameplay](evidence/chromium-game.png), [settings](evidence/chromium-settings.png). The portfolio [quality report](../../QUALITY-REPORT.md) links the current comparison sheets and size measurements. Older unreferenced screenshots/logs may describe the prototype; the JSON and named redesign evidence govern this report.

## Size and measurement limits

Current distribution: **122.3 KiB raw**, **46.6 KiB gzip estimate**. The estimate sums each built file compressed independently at level 9; it is not a measured hosted download. Source fingerprint and build/cache identity are in [build-measurements.json](../../evidence/build-measurements.json).

Fixed 60 Hz physics, capped catch-up and bounded bodies. Physics, drawing and sound suspend while paused or hidden.

These are automated rule/policy comparisons and desktop-browser playthroughs using UI input. Controlled clocks make timed sequences reproducible; they do not measure human reaction or learning. RAF samples describe desktop callback cadence, not phone GPU time. No human replayability study, physical iPhone test or live deployment is claimed.
