# The Clockwork House

An original portrait 3D turn-based stealth puzzle: guide a courier through 60 clockwork rooms, one deliberate beat at a time.

## Run

Requires Node 22.12+.

```sh
npm ci
npm run dev -- --port 4327
```

For a production build: `npm run build`. Preview it with `npm run preview -- --port 4327`.

## Verify

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

The recorded results and the scope of their evidence are in [TEST-REPORT.md](TEST-REPORT.md). `room-routes.json` and `memory-routes.json` are verification artifacts, not player-authored saves.

## PWA and deployment

The build produces a standalone, offline-capable PWA. Static output is `dist`; the Cloudflare Pages project is deployed at [small-worlds-clockwork-house.pages.dev](https://small-worlds-clockwork-house.pages.dev). For normal installation, load it online in Safari, then choose Share → Add to Home Screen.

Read [GAME-DESIGN.md](GAME-DESIGN.md) for the systems and route guarantees, [ART-DIRECTION.md](ART-DIRECTION.md) for the original visual direction, and [ASSET-LICENSES.md](ASSET-LICENSES.md) for provenance.
