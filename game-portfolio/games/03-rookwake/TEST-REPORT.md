# Rookwake — redesign verification

2026-11-30. This report supersedes the original portfolio's shallow-content acceptance report.

## Executed checks

| Check | Current result |
| --- | --- |
| Strict unused-symbol lint and typecheck | Passed |
| Model/platform tests | 11 passed |
| Production build | Passed; cache `6b92eb3f5a57fb00` |
| Complete Chromium + WebKit suite | 32 passed; no failures, flakes or skips |
| Portrait layouts | 320×640, 390×844 and 440×956 CSS pixels |

Production browser tests cover offline launch, waiting-worker updates, missing/corrupt cache repair, settings, pause/resume, reload, denied/corrupt storage and visibility suspension. The browser JSON records exact tests and timestamps. `Phaser + TypeScript` remains independently installable and buildable.

## Content, decisions and replay

30 operations across three districts, six terrain templates and three distinct objective families; two playable loadouts.

Legal tactical search completes all 30 operations with both loadouts. A generic nearest-lantern escort policy clears 14/30; objective-aware planning clears 30/30. Scout finds shorter solutions in 18/30 operations. Touch play completes operations 1, 2, 3, 15, 23 and 30, covering every objective and district; the final operation and next-operation buttons are checked.

v4 profile; v2/v3 settings, medals and unlocks retained while incompatible active operations reset.

## Evidence

[Unit JSON](evidence/unit-results.json), [complete browser JSON](evidence/browser-results.json). [Depth results](evidence/depth-policy.json). [Menu](evidence/chromium-menu.png), [gameplay](evidence/chromium-game.png), [settings](evidence/chromium-settings.png). The portfolio [quality report](../../QUALITY-REPORT.md) links the current comparison sheets and size measurements. Older unreferenced screenshots/logs may describe the prototype; the JSON and named redesign evidence govern this report.

## Size and measurement limits

Current distribution: **1373.5 KiB raw**, **363.6 KiB gzip estimate**. The estimate sums each built file compressed independently at level 9; it is not a measured hosted download. Source fingerprint and build/cache identity are in [build-measurements.json](../../evidence/build-measurements.json).

Phaser presents at 30 Hz; paused and result scenes sleep after their first render.

These are automated rule/policy comparisons and desktop-browser playthroughs using UI input. Controlled clocks make timed sequences reproducible; they do not measure human reaction or learning. RAF samples describe desktop callback cadence, not phone GPU time. No human replayability study, physical iPhone test or live deployment is claimed.
