# Rookwake

A tactical rescue across eighteen coastal charts. Sail a brass cutter with a rook-shaped cabin, link lantern pickups, and reach the lighthouse before the tide. The first watch is immediately playable; its glowing target and ghost gesture teach the opening move without a tutorial screen.

## Run

Requires Node 22.18+ and npm. This game runs independently of the portfolio.

```sh
npm ci
npm run dev -- --port 4312
```

Production/offline verification:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Playwright uses installed Chrome locally and downloaded Chromium in CI, plus WebKit. Install browsers with `npx playwright install chromium webkit` if needed. Production preview runs at `http://127.0.0.1:4312`; service workers are production-only.

## The voyage

18 authored watches across Salt Quay, Gale Reach, and Storm Shelf. Three storm patterns, distinct later routes, increasing lantern counts, finite move budgets, three-star citations, and a final campaign ending.

- Move up to four clear squares along a rank or file. Tap a destination, or drag from the rook. Holding a target previews the route and consequence; release commits, moving off the board or cancellation leaves the turn untouched.
- Land on lanterns consecutively for ×1, ×2, then ×3 points. The third pickup earns one extra tide move and a ward. An empty move breaks the chain. An unprotected storm strike breaks the chain before the pickup; a ward absorbs one strike.
- Storm hatching marks the destination tiles that will be hit on the next action. Time passes only when you move or wait. Sailing through a threatened tile is safe; landing on it takes the strike.
- Collect every lantern and reach the lighthouse. Each spare move contributes 50 bonus points. Three stars require an efficient rescue with at least two hull remaining and a three-lantern chain.

Every action saves locally. Reopening restores the current chart or result. Older v2–v4 profiles retain settings, unlocked watches (capped to the new campaign), and medal values; incompatible active missions restart at the new opening watch. Fonts, audio and chart plates are bundled beneath the game route.

## Implementation

`src/rules.ts` owns the deterministic campaign and EngineHost transitions. `src/save.ts` validates and migrates the existing local profile. `src/main.ts` registers pointer, keyboard, projection and settlement against the same thirty cell buttons. Turns keep the chart, controls and focused tile mounted. The compass, twelve current cuts, six headlands and actor plates use local art. The desktop layout places the watch ledger beside the chart.

The sound control toggles effects. Field settings also control optional music and harbour atmosphere. Audio begins after a gesture and pauses when the rescue leaves the foreground. Reduced motion respects the saved setting and the system preference.

## PWA and release

`viewport-fit=cover`, safe-area padding, a portrait standalone manifest and local icons support iPhone installation. The existing content-hashed service worker precaches the complete game, verifies cached asset integrity, and keeps updates waiting until the running app closes. Saves remain separate from caches.

Build output, screenshots, traces and reports are ignored by Git. This work does not publish or deploy the game. The existing Small Worlds arcade release path remains in place. Physical iPhone installation, hardware audio and Home Screen behavior require device verification.

See [GAME-DESIGN.md](GAME-DESIGN.md), [ART-DIRECTION.md](ART-DIRECTION.md), [TEST-REPORT.md](TEST-REPORT.md), and [ASSET-LICENSES.md](ASSET-LICENSES.md).
