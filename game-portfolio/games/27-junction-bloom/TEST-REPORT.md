# Junction Bloom verification — 2026-12-03

## Executed checks

- `npm run lint` passed (TypeScript plus unused-symbol checking).
- `npm test` passed: 12 tests in three files, including all 48 solvable services, route constraints, chain growth/reset, no repeat-station payouts, no failed-arrival score, optional-stop awards, completion bonuses, legacy board acceptance and one-semitone audio increments.
- `npm run build` passed; the final build generated content-addressed offline cache `f6523d67a504b27d`.
- The complete Playwright suite passed 26/26 cases in Chromium and WebKit. Each browser completed all 48 services using real touch controls, including daily/endless progression, reload persistence, background pause, independent sound settings, corrupted/denied storage, 320×640 and 440×956 layouts, and offline/update/cache repair.
- After the final bonus-count animation and uncapped combo-tone adjustment, the focused overhaul/offline suite passed 10/10 cases across both browsers. The completion display was checked against the board's final score; claiming a legacy completed save survives another reload.
- `git diff --check` passed. Screenshots, test output and production output are ignored and untracked.

## Required visual evidence

The final build was captured with a 440×956 viewport, `isMobile: true`, `hasTouch: true`, and device scale factor 2. Actual pointer events were verified as touch input.

- `screenshots/01-title.png`: transit-poster wordmark, original rail illustration, clear primary Start control.
- `screenshots/02-onboarding.png`: live first frame, zero instructional text, pulsing first destination and ghost hand.
- `screenshots/03-gameplay.png`: actual three-stop chain, score, next route and active junction switch.
- `screenshots/04-gameover.png`: actual timetable failure, remaining-stop count and instant Retry.

All four final Chromium images were opened and visually inspected. WebKit equivalents are saved with the `webkit-` prefix; onboarding and game-over images were also opened and inspected. No overlapping HUD or thumb controls were found. The map, timetable and bottom control bar remain distinct. The computed-style audit found zero colors outside the five-color LUT and zero drop shadows. Minimum measured visible gameplay control dimensions were 48×48 CSS pixels. Source colors in UI, SVG and metadata are limited to the assigned LUT.

Retry-to-next-frame measurements: Chromium 15.6 ms; WebKit 13.0 ms (both below 300 ms). No browser runtime errors were reported by the capture tests. Holding previews without spending a beat; moving off cancels; release commits exactly once.

## Limits

These are local browser-emulation results. No physical iPhone installation, App Store review, production deployment or human retention study was performed. Generated evidence is local and is not published as a workflow artifact.
