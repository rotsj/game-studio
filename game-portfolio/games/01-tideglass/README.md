# Tideglass

Tideglass is a portrait puzzle about bringing a quiet coast to life. Turn ceramic pipe tiles to carry sea-glass water from the pump to every lighthouse and island, without leaving an open channel.

It contains 60 charts across six districts, a daily tide, and seeded remixes of unlocked charts.

## Run independently

Requires Node 22.18+ and npm. No parent package or other game is required.

```sh
cd game-portfolio/games/01-tideglass
npm ci
npm run dev -- --port 4310
```

Open `http://localhost:4310`. For an installable, offline production build:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4310
```

`lint` uses TypeScript's strict unused-symbol checks. The service worker registers only in a production build.

## Play

The opening three charts are authored to teach with the board itself: the first useful rotary is outlined, a brief ghost touch gesture shows the motion, and water previews before release. There is no text tutorial or instruction modal.

Water is always live. A turn that seals the network wins immediately; spending the final turn without sealing it loses immediately. Newly wetted tiles build a Surge multiplier up to 5× and score once per chart. Turning a dry downstream piece can prepare a larger future cascade, but it breaks the Surge, so each turn asks whether to take a small connection now or set up a stronger one. Completing a chart also awards 75 points for every spare turn.

Harbours, island deliveries, one-way valves, split supply, and linked brass rotaries arrive across the six districts. Earn up to three stars, unlock the next chart, or replay an unlocked chart as a fresh seeded remix.

On touch, a rotary lifts to 1.06× with a deeper shadow and a 90-degree preview. Dragging out of the tile cancels the move. The first touch unlocks the local WebAudio context; each successful turn produces a short glass-and-brass cue whose pitch rises one semitone with the Surge.

## Saves, installation, and offline play

Progress, settings, chart scores, and the active v4 chart are saved locally. v1–v3 saves retain prior medals and settings; their incompatible active chart is retired with a notice. The game stays playable if storage is unavailable, but that session cannot be saved. There are no accounts, analytics, cloud saves, or runtime CDNs.

The PWA uses portrait standalone metadata, `viewport-fit=cover`, safe-area-aware layouts, original local icons, and a content-hashed service worker generated during `npm run build`. Once a production build has loaded online, the cached app shell can launch offline. For iPhone installation, open a deployed HTTPS URL in Safari and use Share → Add to Home Screen. Installed-device behavior remains a physical-device verification step.

## Browser checks

```sh
npx playwright install chromium webkit
npm run test:e2e
```

The Playwright configuration uses a 440×956 touch portrait viewport. Local Chromium uses installed Google Chrome; CI uses Playwright Chromium. Set `CI=1` to use downloaded Chromium locally. Browser evidence is written to ignored `evidence/` output; see [TEST-REPORT.md](TEST-REPORT.md) for recorded verification and limitations.

## Implementation

`src/game.ts` owns deterministic chart construction, rotation, connectivity, scoring, save reconstruction, and the visible-board hint. `src/main.ts` renders SVG and routes input without embedding game rules. `src/platform.ts` owns local persistence, WebAudio, and PWA registration.

The waterworks visual system uses original local SVG art and no external assets. [GAME-DESIGN.md](GAME-DESIGN.md) describes the rules and progression; [ART-DIRECTION.md](ART-DIRECTION.md) documents the art system; [ASSET-LICENSES.md](ASSET-LICENSES.md) records provenance.

## Cloudflare Pages

The independent project is **ten-worlds-tideglass**, production branch `main`, output directory `dist`. Create that Pages project once, then deploy a validated build:

```sh
npx wrangler pages project create ten-worlds-tideglass --production-branch main
npm run deploy -- --project-name ten-worlds-tideglass --branch main
```

Authenticate Wrangler locally or supply `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The repository workflow validates only affected games. No Cloudflare dashboard Git integration is needed. No live deployment has been performed in this workspace.
