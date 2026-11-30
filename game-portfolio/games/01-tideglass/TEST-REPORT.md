# Tideglass — redesign verification

2026-11-30. This report supersedes the original portfolio's shallow-content acceptance report.

## Executed checks

| Check | Current result |
| --- | --- |
| Strict unused-symbol lint and typecheck | Passed |
| Model/platform tests | 10 passed |
| Production build | Passed; cache `a3a7266be6e18ec2` |
| Complete Chromium + WebKit suite | 30 passed; no failures, flakes or skips |
| Portrait layouts | 320×640, 390×844 and 440×956 CSS pixels |

Production browser tests cover offline launch, waiting-worker updates, missing/corrupt cache repair, settings, pause/resume, reload, denied/corrupt storage and visibility suspension. The browser JSON records exact tests and timestamps. `SVG + TypeScript` remains independently installable and buildable.

## Content, decisions and replay

60 charts in six mechanical districts, plus daily networks and seeded district remixes.

1,200 distinct generated networks have affordable sealed solutions. A solver that reads visible ports, arrows and link labels clears all 60 campaign charts without reading stored answers. A pipe-only policy clears 36/60; full-rule planning clears 60/60. Touch UI playthroughs complete charts 1, 13, 26, 37, 46 and 58, including reload mid-solution.

v3 profile; v1/v2 preferences and records retained, incompatible active networks retired with notice.

## Evidence

[Unit JSON](evidence/unit-results.json), [complete browser JSON](evidence/browser-results.json). [Depth results](evidence/depth-policy.json). [Menu](evidence/chromium-menu.png), [gameplay](evidence/chromium-game.png), [settings](evidence/chromium-settings.png). The portfolio [quality report](../../QUALITY-REPORT.md) links the current comparison sheets and size measurements. Older unreferenced screenshots/logs may describe the prototype; the JSON and named redesign evidence govern this report.

## Size and measurement limits

Current distribution: **41.6 KiB raw**, **23.3 KiB gzip estimate**. The estimate sums each built file compressed independently at level 9; it is not a measured hosted download. Source fingerprint and build/cache identity are in [build-measurements.json](../../evidence/build-measurements.json).

SVG redraws on action; no idle gameplay loop.

These are automated rule/policy comparisons and desktop-browser playthroughs using UI input. Controlled clocks make timed sequences reproducible; they do not measure human reaction or learning. RAF samples describe desktop callback cadence, not phone GPU time. No human replayability study, physical iPhone test or live deployment is claimed.
