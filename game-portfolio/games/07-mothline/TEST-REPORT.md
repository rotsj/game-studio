# Mothline — Nocturne overhaul verification

Verified locally on 2026-12-03. This supersedes the earlier bright-garden redesign report.

| Check | Result |
| --- | --- |
| Unused-symbol lint and TypeScript check | Passed |
| Rules, campaign-policy and platform unit tests | 15 passed |
| Chromium + WebKit mobile browser suite | 32 passed, no skips, failures or flakes |
| Production build | Passed; offline cache `c7e374f31bdfa8e0` |
| Source palette audit | Five assigned LUT hues, alpha blends, and the prescribed CSS-only `#3c345a` rim |
| Required mobile capture | 440×956 CSS pixels, `isMobile: true`, touch enabled |
| Retry measurement | 5.96 ms Chromium; 6.84 ms WebKit |

Retry is measured with the test runner’s real monotonic clock around the retry handler, two controlled-clock animation frames, and the resulting build-state read. It includes browser IPC and is not a physical iPhone display-latency measurement.

## Visual inspection

All four final screenshots were opened and inspected:

- [01-title.png](screenshots/01-title.png): Palatino display, moon/moth illustration, garden progression, clear primary action.
- [02-onboarding.png](screenshots/02-onboarding.png): no instruction dialog; ghost hand, amber card highlight, selected socket ghost and matching range preview appear immediately. First placement lands on that socket.
- [03-gameplay.png](screenshots/03-gameplay.png): real lured flight with a 10-step resonance chain, ×3 multiplier, tower beams and score. Floating wave/life pill and bottom three-slot dock remain separate from play targets.
- [04-gameover.png](screenshots/04-gameover.png): actual moon-only defense loss, remaining-wing count, run results, and one prominent retry action.

The five source colours are `#141020`, `#221c35`, `#efe8d8`, `#7ce0c3` and `#f4a236`. Antialiasing, opacity and gradients blend those colours. The manifest’s additional rim colour appears only in CSS. Browser assertions verify the 12px tower corners, rim, ambient shadow and compact sans-serif HUD. Screenshot inspection confirms clear hierarchy and no control/text overlap at 440×956.

The responsive checks also exercise 320×640 and 390×844. A separate Chromium/WebKit check injects 59px top and 34px bottom safe-area values at 440×956 and 320×640 and verifies every socket clears the heading and dock while retaining at least 44px touch targets.

## Behavioral coverage

The mobile overhaul flow uses real UI actions to preview and cancel a drag, plant Amber/Moon/Prism, activate a risk flight, build a combo, complete a garden, advance to the next garden, lose a weak defense, and retry. The full campaign tests complete gardens 1, 6, 11, 18 and 20 in both browsers, including branch upgrades and saved continuation. Unit policy comparisons verify a winning adapted build for all 20 gardens.

Production browser checks passed for offline launch, waiting-worker updates, missing/corrupt cache repair, independent sound/music settings, corrupt/denied storage, pause/resume, reload, visibility suspension and rendering without WebGL. Canvas2D replaces the former Pixi runtime dependency. PNG PWA icons were rasterized from the new local SVG.

## Local evidence and limits

Generated screenshots, browser reports, traces and distribution output remain ignored by Git. Supporting files are `evidence/browser-results.json`, `evidence/depth-policy.json`, `evidence/palette-audit.json` and `evidence/size-audit.json`.

The final distribution is 94,431 bytes raw, with a 61,740-byte estimate from independently gzipping each file. This is not a hosted transfer measurement.

No deployment, physical iPhone test, App Store review or human replayability study was performed. Desktop mobile emulation verifies the local behavior and layout, not on-device ergonomics or battery use.
