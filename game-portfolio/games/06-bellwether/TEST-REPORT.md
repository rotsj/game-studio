# Bellwether — redesign verification

2026-11-30. This report supersedes the original portfolio's shallow-content acceptance report.

## Executed checks

| Check | Current result |
| --- | --- |
| Strict unused-symbol lint and typecheck | Passed |
| Model/platform tests | 14 passed |
| Production build | Passed; cache `fb1a8d998593aebd` |
| Complete Chromium + WebKit suite | 22 passed; no failures, flakes or skips |
| Portrait layouts | 320×640, 390×844 and 440×956 CSS pixels |

Production browser tests cover offline launch, waiting-worker updates, missing/corrupt cache repair, settings, pause/resume, reload, denied/corrupt storage and visibility suspension. The browser JSON records exact tests and timestamps. `Canvas 2D + Web Audio + TypeScript` remains independently installable and buildable.

## Content, decisions and replay

30 distinct phrases across six rhythm families, three rounds per phrase, practice mode and seeded daily variations.

All thirty distinct phrases complete across three rounds with legal press/release timing. Tests reject early and overlong releases, staggered chord attacks and releasing the first chord pad before its partner. Browser play completes pulse, chord, hold and mutation phrases through pad handlers, and verifies failure and cancellation paths. Daily remixes preserve distinct chord pads; 99 seeds are checked for chord integrity and 30 daily performances complete with perfect legal timing. Browser completion asserts a win, zero misses and the full three-round hit count.

v4 profile retains v3 settings, timing offset and compatible records while resetting active performances; pending physical inputs are cleared safely on suspension.

## Evidence

[Unit JSON](evidence/unit-results.json), [complete browser JSON](evidence/browser-results.json). [Menu](evidence/chromium-menu.png), [gameplay](evidence/chromium-game.png), [settings](evidence/chromium-settings.png). The portfolio [quality report](../../QUALITY-REPORT.md) links the current comparison sheets and size measurements. Older unreferenced screenshots/logs may describe the prototype; the JSON and named redesign evidence govern this report.

## Size and measurement limits

Current distribution: **54.6 KiB raw**, **34.9 KiB gzip estimate**. The estimate sums each built file compressed independently at level 9; it is not a measured hosted download. Source fingerprint and build/cache identity are in [build-measurements.json](../../evidence/build-measurements.json).

Canvas 2D uses capped DPR and clamped deltas; gameplay and sound suspend while paused or hidden. Sound starts from a user gesture.

These are automated rule/policy comparisons and desktop-browser playthroughs using UI input. Controlled clocks make timed sequences reproducible; they do not measure human reaction or learning. RAF samples describe desktop callback cadence, not phone GPU time. No human replayability study, physical iPhone test or live deployment is claimed.
