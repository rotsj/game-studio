# Foldgarden — redesign verification

The Phase 3 report records the ceramic edition’s gameplay, renderer, audio, scoped installation and browser checks. The notes below describe the earlier edition. [Phase 3 results](../../../docs/remaster/results/10-foldgarden.md)


2026-11-30. This report supersedes the original portfolio's shallow-content acceptance report.

## Executed checks

| Check | Current result |
| --- | --- |
| Strict unused-symbol lint and typecheck | Passed |
| Model/platform tests | 10 passed |
| Production build | Passed; cache `529240e237c93c0e` |
| Complete Chromium + WebKit suite | 30 passed; no failures, flakes or skips |
| Portrait layouts | 320×640, 390×844 and 440×956 CSS pixels |

Production browser tests cover offline launch, waiting-worker updates, missing/corrupt cache repair, settings, pause/resume, reload, denied/corrupt storage and visibility suspension. The browser JSON records exact tests and timestamps. `Babylon.js + TypeScript` remains independently installable and buildable.

## Content, decisions and replay

48 gardens across six spatial chapters; three to five trees per garden, daily constellations and seeded chapter remixes.

960 distinct generated gardens have affordable valid solutions. A planner using only visible geometry and rules clears all 48 campaign gardens without consulting stored solutions. Plain-arrow planning clears 26/48; full spatial planning clears 48/48. Touch play completes gardens 1, 11, 20, 28, 36 and 47, including mid-arrangement save/reload, portal/gate chapters and lift controls.

v3 profile; v1/v2 preferences and seals retained while incompatible active gardens retire with notice. Saved height adjustments and paired rotations are validated against regenerated terrain.

## Evidence

[Unit JSON](evidence/unit-results.json), [complete browser JSON](evidence/browser-results.json). [Depth results](evidence/depth-policy.json). [Menu](evidence/chromium-menu.png), [gameplay](evidence/chromium-game.png), [settings](evidence/chromium-settings.png). The portfolio [quality report](../../QUALITY-REPORT.md) links the current comparison sheets and size measurements. Older unreferenced screenshots/logs may describe the prototype; the JSON and named redesign evidence govern this report.

## Size and measurement limits

Current distribution: **1689.1 KiB raw**, **417.8 KiB gzip estimate**. The estimate sums each built file compressed independently at level 9; it is not a measured hosted download. Source fingerprint and build/cache identity are in [build-measurements.json](../../evidence/build-measurements.json).

Babylon renders after actions until shaders are ready, then stops its render loop. Resolution is capped and a lower-quality setting is available.

These are automated rule/policy comparisons and desktop-browser playthroughs using UI input. Controlled clocks make timed sequences reproducible; they do not measure human reaction or learning. RAF samples describe desktop callback cadence, not phone GPU time. No human replayability study, physical iPhone test or live deployment is claimed.
