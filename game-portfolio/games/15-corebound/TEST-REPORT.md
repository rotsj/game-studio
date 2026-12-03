# Corebound — overhaul verification

Verified locally on 2026-12-03. This overhaul has not been deployed or tested on a physical iPhone.

## Passing checks

- `npm run lint`: strict TypeScript and unused-symbol checks passed.
- `npm test`: 41 tests passed, including all 64 campaign routes, supported-shelf collapses, overdrive yield/cost, combo reset, one-time clear bonuses, legacy saves, and malformed rig rejection.
- `npm run build`: production build and integrity-checked offline service worker passed.
- `npx playwright test`: 32 checks passed across Chromium and WebKit at 440×956, mobile emulation and touch enabled.
- `git diff --check`: passed. Screenshots, evidence, and build output are ignored and untracked.

Browser coverage includes actual touch input, the first highlighted core, a model-selected legal shelf-breaking touch shot, combo feedback, an earned loss, instant retry, sequential progression, early/middle/final campaign routes, saved victories, pause/resume, cancellation, daily determinism, independent audio preferences, narrow portrait layouts, offline launch, denied/corrupt storage, and waiting-update/cache repair behavior.

## Measured mobile results

| Check | Chromium | WebKit |
| --- | --- | --- |
| Retry to visible cavern, including automation overhead | 52.4 ms | 37 ms |
| Cavern height / viewport | 79.9% | 79.8% |
| Document dimensions | 440×956 | 440×956 |
| Smallest gameplay button | 44×44 | 44×44 |
| Touch pointer events | Verified | Verified |
| Horizontal/vertical gameplay overflow | None | None |

Computed CSS matches the exact five manifest colors, `8px` radius, `2px #493344` rim, and `rgba(0,0,0,0.5) 0px 2px 4px 0px inset` shadow. The palette test scans the authored visuals, CSS, content, notice styling, and installation icon; the specified rim and black inset are the only exceptions to the five-color material LUT. Original SVG/Canvas artwork uses those same materials and alpha-derived shading.

## Inspected screenshots

The final Chromium captures were individually opened and visually inspected. The title CTA is dominant, the first valid core and ghost hand are visible without instruction text, combo/ore feedback remains readable, and the loss screen has an unobstructed retry. No overlap or clipped touch controls was observed.

- `screenshots/01-title.png`
- `screenshots/02-onboarding.png`
- `screenshots/03-gameplay.png`
- `screenshots/04-gameover.png`

Captures are 880×1912 pixels from the requested 440×956 viewport at device scale factor 2. WebKit comparison captures and structured measurements are in ignored `evidence/`; the full test result is `evidence/browser-results.json`. These are desktop emulation results, not physical-device performance or a live deployment claim.
