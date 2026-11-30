# Mothline — redesign verification

2026-11-30. This report supersedes the original portfolio's shallow-content acceptance report.

## Executed checks

| Check | Current result |
| --- | --- |
| Strict unused-symbol lint and typecheck | Passed |
| Model/platform tests | 11 passed |
| Production build | Passed; cache `0814ef42460d4572` |
| Complete Chromium + WebKit suite | 26 passed; no failures, flakes or skips |
| Portrait layouts | 320×640, 390×844 and 440×956 CSS pixels |

Production browser tests cover offline launch, waiting-worker updates, missing/corrupt cache repair, settings, pause/resume, reload, denied/corrupt storage and visibility suspension. The browser JSON records exact tests and timestamps. `PixiJS + TypeScript` remains independently installable and buildable.

## Content, decisions and replay

20 gardens, four flight corridors and terrain layouts, five moth species, three towers with six selectable upgrade branches, and three to six waves per garden.

All 20 gardens clear with adapted builds. The previous amber policy wins 11/20; none of eight fixed candidate builds clears every garden (best fixed build: 16/20). The complete policy matrix records health and outcomes. Touch play completes gardens 1, 6, 11, 18 and 20, including visible branch purchases and save/reload between waves.

v3 profile; v2 settings, medals and unlocks retained while the incompatible active garden resets.

## Evidence

[Unit JSON](evidence/unit-results.json), [complete browser JSON](evidence/browser-results.json). [Depth results](evidence/depth-policy.json). [Menu](evidence/chromium-menu.png), [gameplay](evidence/chromium-game.png), [settings](evidence/chromium-settings.png). The portfolio [quality report](../../QUALITY-REPORT.md) links the current comparison sheets and size measurements. Older unreferenced screenshots/logs may describe the prototype; the JSON and named redesign evidence govern this report.

## Size and measurement limits

Current distribution: **574.9 KiB raw**, **187.2 KiB gzip estimate**. The estimate sums each built file compressed independently at level 9; it is not a measured hosted download. Source fingerprint and build/cache identity are in [build-measurements.json](../../evidence/build-measurements.json).

Pixi renders on action during building, then through RAF during waves. Pausing stops simulation and audio.

These are automated rule/policy comparisons and desktop-browser playthroughs using UI input. Controlled clocks make timed sequences reproducible; they do not measure human reaction or learning. RAF samples describe desktop callback cadence, not phone GPU time. No human replayability study, physical iPhone test or live deployment is claimed.
