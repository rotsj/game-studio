# Countercurrent — verification report

The [Phase 3 report](../../../docs/remaster/results/05-countercurrent.md) contains current renderer, offline, browser and performance results. The historical checks below describe the preceding Canvas release.

Verified locally on 2026-12-03. Changes are confined to game 05.

## Checks

| Check | Result |
| --- | --- |
| Strict TypeScript lint and typecheck | Passed |
| Rules, steering, platform, and save tests | 20 passed: 10 rules, 3 steering, 4 platform, 3 save |
| Production build | Passed; JavaScript 13.60 kB gzip, CSS 4.64 kB gzip |
| Chromium + WebKit browser suite | 22 / 22 passed at 440×956, touch enabled |
| Narrow portrait layouts | Passed at 320×640, 390×844, and 440×956 |
| Campaign model sweep | 108 / 108 recommended-hull runs cleared |
| Retry wall-clock measurement | Chromium 52.1 ms; WebKit 31.7 ms |
| Formatting and final diff checks | Passed for the changed source/tests; no whitespace errors |
| Generated-output hygiene | Evidence/builds ignored; none tracked |

The 108-run model sweep used Drifter and Bulwark, seeds `0`, `42`, and `20261203`, across all 18 heats. Its policy tracks the current gate and holds Surge at 35% charge or more, refreshing both held controls every 200 ms. This establishes reachable requirements under that policy, not human reaction or enjoyment. The unit suite separately checks that passive centre steering loses all 18 heats, while an adaptive, surge-aware policy wins them. Regressions cover time-scaled Surge on and off the seam, non-overlapping seeded fork lanes, exact-deadline finishes, and momentum-aware previews that do not promise an unreachable gate.

## Gameplay and visual inspection

The browser suite plays the opening, middle fork (heat 8), and final rapids (heat 18) through the real helm controls. Chromium uses browser-dispatched touch points, including simultaneous steering and Surge; WebKit uses pointer steering and keyboard-held Surge because Playwright does not expose an equivalent touch-drag API there. Both browser contexts have touch enabled; buttons are also exercised with touch taps.

The fresh opening stays frozen until steering begins, including after pause/resume and reload/continue. Tests verify the disappearing ghost, measured 1.06× held-control feedback, a grip that stays inside its track, a three-gate chain, 72% accumulated charge, charge spent on Surge, an earned loss, and retry. Pause and result overlays make background controls inert. Audio instrumentation confirms unlock on pointer input and a frequency ratio of `2^(1/12)` between successive combo tones.

The four requested screenshots were captured and visually inspected after the final art build: `evidence/title.png`, `evidence/onboarding.png`, `evidence/gameplay.png`, and `evidence/gameover.png`. The title has one primary launch action; onboarding has no dialog or instruction paragraphs; the race keeps gates, remaining time, hull, and helm visible; the result shows the exact gate shortfall. WebKit gameplay was also visually inspected. Touch feedback includes a lifted 1.06× helm grip and foil, projected steering line, gate ripple, and brief hull-impact cue. Fast fork lanes have a bolt marker; safe lanes have a circle.

The final complete browser run passed in both browsers. Wall-clock time includes the Playwright tap, synchronous reset/render, and a 20 ms controlled animation-clock advance: 52.1 ms in Chromium and 31.7 ms in WebKit. Controlled-clock pointer-up-to-first-frame readings were 2 ms and 10 ms. These are desktop emulation measurements, not physical iPhone touch latency.

## PWA, persistence, and scope

Production preview checks passed for offline launch and saved continuation, manifest scope, denied/corrupt storage, audio/hull preference persistence, pointer cancellation, keyboard input, suspension, safe waiting service-worker updates, and online repair of missing/corrupt cached assets. The game also remains fully playable with WebGL unavailable. v3 campaign records migrate into v4; incompatible in-progress v3 races restart.

`viewport-fit=cover`, safe-area insets, portrait standalone metadata, local icon assets, and the integrity-checked content-hashed service worker are retained. The renderer is now dependency-free Canvas/SVG; the unused Three.js renderer and dependencies were removed.

No deployment or physical iPhone 17 Pro Max installation test was performed. No claim is made about App Store approval, human retention, battery use, or phone frame rate. Generated screenshots, reports, traces, and builds remain ignored local evidence; no GitHub workflow artifacts were uploaded.
