# The Ninth Seal — redesign verification

2026-11-30. This report supersedes the original portfolio's shallow-content acceptance report.

## Executed checks

| Check | Current result |
| --- | --- |
| Strict unused-symbol lint and typecheck | Passed |
| Model/platform tests | 9 passed |
| Production build | Passed; cache `416221da34ea61cc` |
| Complete Chromium + WebKit suite | 20 passed; no failures, flakes or skips |
| Portrait layouts | 320×640, 390×844 and 440×956 CSS pixels |

Production browser tests cover offline launch, waiting-worker updates, missing/corrupt cache repair, settings, pause/resume, reload, denied/corrupt storage and visibility suspension. The browser JSON records exact tests and timestamps. `Vue 3 + TypeScript` remains independently installable and buildable.

## Content, decisions and replay

12 finite authored dossiers, 72 evidence records and 36 separate conclusions, with authored relationships and contradictions.

All twelve dossiers complete through three evidence-backed conclusions each in Chromium and WebKit. Tests reject unsupported claims, verify authored contradictions and varied answer positions, and preserve partial conclusions through reload. Earlier records migrate. Story replay is finite; no procedural-mystery or unlimited-replay claim is made.

v4 case state preserves earlier best distinction and unlock records while retiring incompatible active deductions. Separate sound preferences remain intact. Only valid recorded conclusions restore.

## Evidence

[Unit JSON](evidence/unit-results.json), [complete browser JSON](evidence/browser-results.json). [Menu](evidence/chromium-menu.png), [gameplay](evidence/chromium-game.png), [settings](evidence/chromium-settings.png). The portfolio [quality report](../../QUALITY-REPORT.md) links the current comparison sheets and size measurements. Older unreferenced screenshots/logs may describe the prototype; the JSON and named redesign evidence govern this report.

## Size and measurement limits

Current distribution: **123.8 KiB raw**, **58.7 KiB gzip estimate**. The estimate sums each built file compressed independently at level 9; it is not a measured hosted download. Source fingerprint and build/cache identity are in [build-measurements.json](../../evidence/build-measurements.json).

Event-driven Vue interface with no continuous rendering or network data.

These are automated rule/policy comparisons and desktop-browser playthroughs using UI input. Controlled clocks make timed sequences reproducible; they do not measure human reaction or learning. RAF samples describe desktop callback cadence, not phone GPU time. No human replayability study, physical iPhone test or live deployment is claimed.
