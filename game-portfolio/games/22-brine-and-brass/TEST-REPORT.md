# Brine & Brass — overhaul verification

Verified locally on 2026-12-03. Scope: game 22 only.

## Rules and build

`npm run lint`, `npm run typecheck`, `npm test` and the production build pass. The 19 unit tests cover deterministic spatial catches, all six current profiles and species effects, cargo limits, winch failure, catch-chain values and resets, safe-return rewards, old version 2 saves, banking exactly once, redive exploit prevention, equipment, daily isolation and progression.

All 48 warrants have legally landed solutions. Twelve sequential earned warrants unlock all six regions. All 180 policy voyages landed with at least two catches. Across 120 equal seeds, a visible-target/shear-aware policy earned 537 tags versus 316 for centered steering. These are deterministic rule probes, not human win-rate measurements.

## Browser and visual acceptance

Playwright uses `440×956`, `hasTouch: true`, `isMobile: true`, device scale 2, and both Chromium and WebKit. It exercises real pointer steering and held winch controls, early/middle/final-region landings, rewards and reload, overheat loss, instant retry, rescue warrants, equipment swapping, pause, independent sound/music toggles, reduced motion settings, corrupt/old/denied storage, offline reload, waiting updates and corrupt-cache repair. Smaller 320×740 gameplay is also checked.

The first gameplay frame remains frozen while its sonar ring and ghost gesture identify the first fish. A real touchscreen tap at that target produces a catch. Screenshot gameplay reaches a two-catch ×1.25 combo through ordinary inputs. Retry is measured using wall-clock time outside Playwright's fake browser clock and must finish in under 300 ms.

Four required captures are saved as 880×1912 PNGs (440×956 logical pixels):

- `screenshots/01-title.png`: porthole title, six-region route, visible primary action and secondary navigation.
- `screenshots/02-onboarding.png`: frozen first frame, highlighted target, ghost hand, no tutorial modal.
- `screenshots/03-gameplay.png`: real two-catch combo, live cargo/warrant/heat readouts, unobstructed fish path.
- `screenshots/04-gameover.png`: overheat loss, distance from safety, lost cargo and prominent retry.

The screenshots are inspected for palette, hierarchy and overlap. Computed checks enforce the five LUT variables, 8px hull corners, 999px gauges, 2px bezels, system display font and reachable pedal. A separate source audit found no hex pigments outside the assigned five; translucency and sonar gradients derive from them. Installed icons, HTML chrome and manifest use the same palette.

Generated images, browser reports and simulation traces remain ignored local outputs. They are not added to Git or uploaded as workflow artifacts. The complete regression run passed 34/34 tests across Chromium and WebKit, with no skipped, failed or flaky tests (117.97 seconds). That report is preserved as `evidence/full-browser-results.json`. The focused capture/gesture checks are rerun after final layout changes and recorded separately in `evidence/browser-results.json`.

Final focused verification passed 8/8 checks (four per engine) on the final build. It explicitly verifies title/art/map bounds, footer visibility, held preview, cancelled gesture recovery, a real touch catch and standard-equipment daily retry. Final Chromium retry measured **34.4 ms**, including test-driver overhead. `screenshots/verification.json` records that measurement; `screenshots/05-preview.png` additionally documents the held trajectory. All five captures were visually inspected.

## Production artifact

The final build contains 113 KB of local output, including install icons and the integrity-checked service worker. Main JavaScript is 37.80 KB (14.77 KB gzip); CSS is 12.23 KB (3.25 KB gzip). Build cache revision: `a8c2ca383eef92bb`.

## Limits

No deployment, physical iPhone test, battery/thermal measurement or long-term human play study was performed. Mobile Safari coverage is WebKit emulation, not an installed iPhone test.
