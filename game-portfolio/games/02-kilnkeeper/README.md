# Kilnkeeper

Kilnkeeper is a portrait pottery-batching game: select up to three vessels, set the kiln heat, and commit a firing inside a small action budget. Twelve authored commissions form one persistent workshop journey.

## Run locally

Requires Node 22.18+ and npm.

```sh
cd game-portfolio/games/02-kilnkeeper
npm ci
npm run dev -- --port 4311
```

Open `http://127.0.0.1:4311`. To build and validate the installable production version:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4311
npx playwright install chromium webkit
npm run test:e2e
```

Service workers register only from the production build. The [remaster report](../../../docs/remaster/results/02-kilnkeeper.md) records the current browser and offline checks. The [baseline test report](TEST-REPORT.md) covers the earlier studio.

## Play

Each commission sets a renown goal, a move budget, starting heat, draft strength, and cooling modifier. An exact-temperature vessel earns 3 renown; one step away earns 2; anything farther cracks. All-intact same-glaze batches add +3 for a pair or +9 for a trio. Perfect firings build a chain worth an additional +1 per step, capped at +4. Each firing then applies that stage's cooling modifier.

Clearing a commission grants a base seal; no cracked work adds a second; a perfect combo finish adds the third. Spare actions become a 2-per-action finishing bonus. The opening board silently highlights its first pair and shows a ghost tap path; the affordance disappears on first touch. Pot presses lift and preview the batch before release. There is no text tutorial.

## Persistence and offline play

The v5 profile saves the current commission, unlocked path, seals, audio and reduced-motion settings in local storage. v4 saves migrate by retaining valid settings and starting a clean v5 workshop. Invalid or unavailable storage falls back to a playable in-memory session.

The scoped manifest, icons, and generated integrity-checked service worker cache the complete game shell for offline launch after an initial online visit. The game has no accounts, analytics, runtime CDN dependencies, or external gameplay services.

## Hosting scope

Kilnkeeper remains an independently buildable game within the portfolio. The aggregate arcade build places it at `/games/kilnkeeper/`; this document does not claim that a deployment was made. Install from its deployed HTTPS route in Safari with Share → Add to Home Screen. Physical iPhone behavior has not been verified.

Design: [GAME-DESIGN.md](GAME-DESIGN.md). Visual system: [ART-DIRECTION.md](ART-DIRECTION.md). Asset provenance: [ASSET-LICENSES.md](ASSET-LICENSES.md).
