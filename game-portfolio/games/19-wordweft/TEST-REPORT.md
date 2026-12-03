# Wordweft overhaul verification

Verified locally on 2026-12-03. This overhaul has not been deployed or tested on a physical iPhone.

## Checks run

- `npm run lint`: passed TypeScript and unused-symbol checks.
- `npm test`: 18 tests passed. Coverage includes all 120 authored campaigns through the placement reducer, independent dictionary solving, alternative accepted solutions, inventory constraints, chain rewards, assisted-score farming prevention, stitch-budget exhaustion, legacy save migration, and platform storage handling.
- `npm run build`: passed; generated the complete offline cache with 9 assets. Main application JS is 259.83 kB raw / 84.08 kB gzip; CSS is 13.36 kB raw / 3.77 kB gzip.
- `npx playwright test`: 32 checks passed across Chromium and WebKit. Both emulate 440×956 portrait, touch enabled, mobile mode, and 2× pixel density. The suite also checks narrower portrait widths, offline startup, save continuation, independent audio preferences, suspension, waiting updates, and corrupt-cache repair.
- After final palette polish, `npx playwright test tests/overhaul.spec.ts`: all 6 checks passed across both engines.

## Mobile journey

The overhaul test starts from a fresh title screen, enters actual gameplay without a tutorial modal, verifies the ghost letter and hand, holds a letter to inspect its landing preview, cancels without committing, and then places letters using touch events. It reaches a ×4 chain and 1,240 points, consumes the remaining stitch budget with checks, and reaches a loss with one letter left. Retry rebuilds the same puzzle in 3.1 ms in Chromium and 2.0 ms in WebKit, measured from pointer release to the game-board DOM appearing. These are emulated DOM transition measurements, not physical-device presentation latency.

A separate real-input journey completes the weave, verifies its unused-thread bonus, advances into Tight Warp, and reloads the saved next stage. Representative touch tests also finish campaign weaves 62 and 120.

## Screenshot review

Captured and visually inspected the requested local files:

- `screenshots/01-title.png`: linen title, original loom illustration, dominant terracotta start action.
- `screenshots/02-onboarding.png`: preselected ghost letter, matching tray tile and ghost hand; no instruction modal.
- `screenshots/03-gameplay.png`: ×2 crossing chain, woven word marks, score and remaining-stitch hierarchy.
- `screenshots/04-gameover.png`: truthful one-letter near miss and prominent immediate retry.

Each PNG is 880×1912 pixels from the requested 440×956 viewport at 2× density. Final captures have no overlapping controls; the active grid and letter tray remain separated and the bottom action bar fits inside the viewport. Enabled gameplay controls measure at least 44×44 CSS pixels. The initial oversized loom was reduced after screenshot review revealed bottom-control overflow.

The palette audit checks source colors against the five manifest hex values and its explicit `#c9bda8` tile-lip exception. Computed styles verify 6px tile corners, the tactile `0 2px 0` lip and Georgia glyphs. Static artwork, inactive controls, icons, metadata and notices share the same LUT; faint onboarding animation and antialiasing naturally blend those colors.

Screenshots, browser evidence and build output are ignored by Git and are not tracked. No workflow artifacts or deployments were created by this task.
