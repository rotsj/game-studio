# Tideglass — mobile overhaul verification

Verified 2026-12-03. Scope: `games/01-tideglass` only. This report supersedes the earlier prototype results.

## Executed checks

| Check | Result |
| --- | --- |
| Strict TypeScript / unused-symbol lint | Passed |
| Model and platform suite | 17 tests passed |
| Production build | Passed; offline cache `dacca7b1de3aad31` |
| Chromium + WebKit mobile suite | 32 passed, no failures or skips |
| Final island-goal typography adjustment | Four affected chart playthroughs and screenshots passed after the adjustment |
| Portrait layout checks | 320×640, 390×844, 440×956; no horizontal overflow; board and pause remain visible |
| Repository scope and generated output | Only Tideglass source/docs/assets changed; screenshots, build, and test output remain ignored and untracked |

Browser projects use `isMobile: true`, touch enabled, a 440×956 CSS-pixel viewport, and 2× device scale. The full-suite JSON is in [browser-results.json](evidence/browser-results.json). The final typography pass used a console reporter to preserve that complete report.

## Direct gameplay evidence

- Completed three opening charts consecutively through real touch input, preserving medals, unlocks, and continuation after reload.
- Completed charts 1, 13, 26, 37, 46, and 58 from a solver that reads visible ports, arrows, and linked-gear labels; each move was checked against the pure rules state, including mid-chart reloads.
- Captured a visible 2× Surge before winning chart one. Forward flow scores 975; reverse-order preparation scores 475 for the same solved opening. Repeated disconnect/reconnect cannot farm score.
- Reached a genuine one-turn-away loss with `[11, 11, 11, 12]`; retry reset the board in **15.8 ms Chromium / 15 ms WebKit**, measured from pointerup to the next animation-frame callback. These are local browser observations, not physical iPhone latency measurements.
- Verified held-touch preview, 1.06× lift, unchanged turn count while held, cancellation, and exactly one committed move on release. Chromium uses native held-touch input; WebKit uses touchscreen taps plus its supported held-mouse path for the preview/cancel assertion.
- Fixed a release/click collision in which the winning touch could activate a newly displayed result button. All per-move assertions now pass with reduced motion enabled as well as normal motion.

## Visual review

Captured and opened the required [title](evidence/title.png), [onboarding](evidence/onboarding.png), [gameplay](evidence/gameplay.png), and [game-over](evidence/gameover.png) screenshots. Reviewed the [pressed preview](evidence/chromium-touch-preview.png), WebKit equivalents, and charts [26](evidence/webkit-chart-26.png) and [58](evidence/chromium-chart-58.png).

The first playable frame has one highlighted rotary and a disappearing ghost gesture, with no text tutorial or instruction modal. The board remains the primary surface. Combined valve/delivery tiles show both symbols; linked rotaries retain lettered brass tags. The final pass corrected the label size when an island-delivery counter is present.

## Rules, sound, persistence, and PWA

- 1,200 seeded networks remain solvable within their tightened budgets. All 60 campaign charts are solvable without reading stored answers. The pipe-only comparison clears 39/60; the full visible-rule solver clears 60/60. See [depth-policy.json](evidence/depth-policy.json).
- Unit coverage verifies automatic budget-edge wins/losses, Surge reset/cap, score farming prevention, deterministic remixes, reward-ledger restoration, and one-semitone audio pitch increments using a mock AudioContext.
- Browser checks cover production offline reload and continued saved play, standalone manifest metadata, waiting service-worker updates, missing/corrupt cache repair, denied/corrupt storage, v3 profile migration, audio/motion preferences, and visibility suspension.
- Final distribution: **119.1 KiB raw**, **83.3 KiB summed gzip estimate**, including icons and service worker. This is a local file measurement, not a hosted transfer measurement. Details: [overhaul-build.json](evidence/overhaul-build.json).

## Limits

No live deployment or physical iPhone installation was performed. Safe-area CSS, standalone metadata, offline behavior, and mobile browser input were verified locally; installed Safari behavior, hardware audio, and touch comfort still require an iPhone check. No human retention study or App Store quality rating is claimed.
