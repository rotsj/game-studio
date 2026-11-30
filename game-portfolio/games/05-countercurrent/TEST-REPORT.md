# Countercurrent — redesign verification

2026-11-30. This report supersedes the original portfolio's shallow-content acceptance report.

## Executed checks

| Check | Current result |
| --- | --- |
| Strict unused-symbol lint and typecheck | Passed |
| Model/platform tests | 9 passed |
| Production build | Passed; cache `883d496b3d210408` |
| Complete Chromium + WebKit suite | 22 passed; no failures, flakes or skips |
| Portrait layouts | 320×640, 390×844 and 440×956 CSS pixels |

Production browser tests cover offline launch, waiting-worker updates, missing/corrupt cache repair, settings, pause/resume, reload, denied/corrupt storage and visibility suspension. The browser JSON records exact tests and timestamps. `Three.js + TypeScript` remains independently installable and buildable.

## Content, decisions and replay

18 heats across slalom, fork and rapids course families; 8–16 gates per heat, moving obstacles, three hulls and seeded daily remixes.

An adaptive gate-reading policy qualifies in all eighteen heats; passive center steering qualifies in none. Fork tests separate cleared gates from early lane commitments and compare boosted versus safe-water consequences. Actual pointer-rudder browser play completes heat 1 (slalom), heat 8 (fork) and heat 18 (rapids), with persisted win-state assertions, plus bank-strike and no-input losses.

v3 profiles validate race bounds and lane commitment. Incompatible earlier active races reset as documented; records and preferences use local storage.

## Evidence

[Unit JSON](evidence/unit-results.json), [complete browser JSON](evidence/browser-results.json). [Depth results](evidence/depth-policy.json). [Menu](evidence/chromium-menu.png), [gameplay](evidence/chromium-game.png), [settings](evidence/chromium-settings.png). The portfolio [quality report](../../QUALITY-REPORT.md) links the current comparison sheets and size measurements. Older unreferenced screenshots/logs may describe the prototype; the JSON and named redesign evidence govern this report.

## Size and measurement limits

Current distribution: **577.2 KiB raw**, **161.8 KiB gzip estimate**. The estimate sums each built file compressed independently at level 9; it is not a measured hosted download. Source fingerprint and build/cache identity are in [build-measurements.json](../../evidence/build-measurements.json).

Three.js uses capped DPR, optional lower resolution, reused geometry and no postprocessing. Physics, rendering and sound suspend while paused or hidden.

These are automated rule/policy comparisons and desktop-browser playthroughs using UI input. Controlled clocks make timed sequences reproducible; they do not measure human reaction or learning. RAF samples describe desktop callback cadence, not phone GPU time. No human replayability study, physical iPhone test or live deployment is claimed.
