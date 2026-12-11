# Mothline

An offline portrait PWA tower defense set in a moonlit botanical garden. It contains 20 gardens over meadow, switchback, crosswind, and split routes. Build Amber, Moon, and Prism lights; combine their overlap for resonance chains, choose larger lured flights for higher reward, and balance upgrades against light held in reserve.

Tap a socket then a tower card, or drag a card to an empty socket. Select an occupied tower for its two branch upgrades or Replant refund. The first valid move is shown by an in-world ghost-hand cue, without a tutorial dialog.

## Run

```sh
cd game-portfolio/games/07-mothline
npm ci
npm run dev -- --port 4316
```

For a production build:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4316
```

The garden uses a locally bundled PixiJS sprite view with an atlas-backed Canvas fallback. Both views read the same 50 ms combat snapshots. A game-scoped worker installs the local artwork, Spectral font, and Ogg score. [Asset sources and visual verification](../../../asset-production/mothline/README.md)

## Mobile visual check

Run the Playwright suite with the required browsers installed:

```sh
npx playwright install chromium webkit
npm run test:e2e
```

The Chromium mobile audit uses a 440×956 touch viewport and writes local verification captures to `screenshots/01-title.png`, `screenshots/02-onboarding.png`, `screenshots/03-gameplay.png`, and `screenshots/04-gameover.png`. Generated screenshots are ignored by Git. See [GAME-DESIGN.md](GAME-DESIGN.md), [ART-DIRECTION.md](ART-DIRECTION.md), and [ASSET-LICENSES.md](ASSET-LICENSES.md).
