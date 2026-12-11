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

The [remaster report](../../../docs/remaster/results/18-clockwork-house.md) records current browser, asset and performance checks. The [original test report](TEST-REPORT.md) documents the earlier game. `room-routes.json` and `memory-routes.json` are verification artifacts, not player-authored saves.

## PWA and deployment

The build produces a standalone, offline-capable PWA. Static output is `dist`; the Cloudflare Pages project is deployed at [small-worlds-clockwork-house.pages.dev](https://small-worlds-clockwork-house.pages.dev). For normal installation, load it online in Safari, then choose Share → Add to Home Screen.

Read [GAME-DESIGN.md](GAME-DESIGN.md) for the systems and route guarantees, [ART-DIRECTION.md](ART-DIRECTION.md) for the original visual direction, and [ASSET-LICENSES.md](ASSET-LICENSES.md) for provenance.

## Cabinet production

Run the following from the game directory with Python, NumPy, Pillow, FFmpeg and the locked Node dependencies installed. The mesh exporter and resonator primitives come from the repository's asset-production tools. The 256 px porcelain source renders share the Babylon camera axes and a 77 px/unit scale at half resolution. The 128 px cells retain a common ground socket across eight facings and four figure poses.

```sh
python scripts/art/miniatures.py
python scripts/art/porcelain.py
python scripts/art/engraving.py
python scripts/art/resonators.py
node scripts/icons.mjs
python scripts/art/inventory.py
```

The two local font subsets and their OFL notices are already included. To reproduce them from their original distributions, run `npm pack @fontsource/cormorant-garamond@5.3.1 @fontsource/atkinson-hyperlegible-next@5.3.1 --pack-destination <directory>`, then `python scripts/art/fonts.py <directory>`.

For local browser tests, `CLOCKWORK_PORT` selects the standalone server and `CHROMIUM_PATH` selects a system Chromium. The Chromium project always includes `--mute-audio`. Use a muted OS sink for WebKit. The scoped arcade test assembles only this game's build, runs the actual arcade finalizer and verifies offline play under the shipped policy. For local visual evidence, run `node scripts/capture.mjs <port> final` and `node scripts/cabinet-review.mjs <port> final`. The latter accepts the captured pre-remaster checkpoint in the test fixtures.

For the Room 60 touch and frame sample, run `node scripts/profile-cabinet.mjs <port> chromium` or select `webkit`. `node scripts/profile-install.mjs` measures the built scope with a fresh Chromium profile, a shared 10 Mb/s transfer budget and 100 ms response delay. Full-resolution captures, the walkthrough and measurement JSON stay under `evidence/remaster/`.
