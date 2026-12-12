# Rookwake — overhaul verification

The [Phase 3 report](../../../docs/remaster/results/03-rookwake.md) covers the engraved chart remaster.

Verified 2026-12-03. Scope: only `game-portfolio/games/03-rookwake`. Existing modifications in other games were preserved. No production deployment was performed.

## Executed checks

| Check | Result |
| --- | --- |
| Strict unused-symbol lint and TypeScript | Passed |
| Vitest model, persistence and audio tests | 17 passed across 4 files |
| Production build | Passed; local SVG/DOM runtime, no Phaser bundle |
| Full Chromium + WebKit browser suite | 57 passed, 1 intentionally skipped, 0 failures |
| Touch campaign playthrough | All 18 watches completed in each browser |
| Campaign search | Winning and three-star routes verified for every watch |
| Portrait layout | 320×640, 390×844, 440×956; no page overflow; controls fully visible |
| Retry → next rendered frame | Chromium 15.7 ms; WebKit 7.0 ms |
| Generated-output hygiene | Evidence/dist/test-results ignored; none tracked |

The skipped check is the Chromium CDP touch-drag/cancel sequence under WebKit, where CDP is unavailable. WebKit still completes all 18 watches through touchscreen taps and verifies held target previews with real pointer input.

The complete browser suite ran in 44.4 seconds with one worker. A subsequent targeted Chromium/WebKit keyboard check verifies the final Escape pause/audio lifecycle correction. Timing results are local desktop emulation, not physical iPhone latency.

## Behavior covered

- Fresh launch opens a playable board without a tutorial modal; a glowing first target and ghost gesture provide the initial cue.
- Pointerdown reveals the route and consequence while leaving the move count unchanged. The pressed tile reaches the 1.06 scale. Release commits once; a cancelled real touch drag consumes no turn.
- Three consecutive pickups earn the ward and extra tide move. A live combo persists through reload.
- Unprotected damage breaks the chain before pickup scoring. A ward absorbs damage, and a new earned ward can replace the one spent. Spare-move bonus occurs only on a successful finish.
- Winning unlocks the next watch. The final watch has a campaign ending. A loss one move from the lighthouse produces a near-miss result and immediate retry.
- Keyboard tile focus survives a move. Pause/results make the background inert. Music and effects save independently, backgrounding pauses play, and storage denial remains playable.
- Full offline reload, waiting worker updates without interrupting play, cache-entry repair and corruption recovery pass in both browser engines. Update tests also serve the build under the project's restrictive CSP.
- Audio unit tests verify semitone pitch ratios, mute behavior, legacy Safari AudioContext fallback, and leaving result bells active while stopping ambience.

## Inspected visual evidence

The final 440×956 touch captures were opened and visually inspected. The first pass revealed a clipped footer; responsive chart sizing corrected it, and strict portrait bounds now pass. The final chart, controls, chain meter and threat patterns remain legible without instruction text. Additional WebKit opening and held-target captures were inspected.

- [Title](evidence/title.png)
- [Onboarding](evidence/onboarding.png)
- [Held-target preview](evidence/preview.png)
- [Gameplay / chain](evidence/gameplay.png)
- [Victory](evidence/victory.png)
- [Game over](evidence/gameover.png)
- [Storm Shelf](evidence/storm-shelf.png)

Generated files are local evidence and intentionally excluded from Git. The full browser run was saved as `evidence/browser-results-full.json`; retry measurements are in `evidence/chromium-retry.json` and `evidence/webkit-retry.json`.

## Limits

Desktop touch emulation and WebKit verification do not establish physical iPhone 17 Pro Max hardware feel, audio quality, Dynamic Island placement, or installed Home Screen behavior. Those remain device checks. No App Store review, human replayability study, external deployment, or physical-device performance claim is made.
