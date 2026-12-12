# Countercurrent

An offline portrait river racer for the Small Worlds arcade. Drag the helm to launch, steer through gates, build a clean chain, and hold Surge with a second finger after charging it. Eighteen authored heats escalate from readable slalom lines through fast/safe forks to hull-preserving rapids.

## Play and progression

Each heat has a hard countdown, a visible gate target, and a finish condition. Slalom and fork heats require 82% of gates; forks also require fast-line clears. Rapids require 70% of gates and two intact hull bars. Clean and perfect gates build score, chain, and charge. Missing a gate or striking a bank breaks the chain. Surge spends charge for speed while narrowing the safe bank margin.

The first numbered gate carries inward pennants, and a fading drag gesture shows how to move the helm. Both river renderers draw a steering preview while the helm is held. Saves retain unlocked heats, medals, times, scores, selected foil, and preferences on this device. Version 3 saves preserve eligible campaign records while discarding the incompatible active race.

## Develop locally

Requires Node 22.18+ and npm.

```sh
cd game-portfolio/games/05-countercurrent
npm ci
npm run dev -- --port 4314
```

For the production PWA and its offline cache:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4314
```

Open `http://localhost:4314`. The manifest is portrait standalone with `viewport-fit=cover`; production builds generate the content-hashed service worker. Development mode does not register it.

## Verification

```sh
npx playwright install chromium webkit
npm run test:e2e
```

Browser checks use touch portrait viewports, including 440×956. Generated screenshots and reports remain ignored local evidence. See [TEST-REPORT.md](TEST-REPORT.md) for original checks and the [remaster report](../../../docs/remaster/results/05-countercurrent.md) for current measurements and device limits.

## Architecture

`src/rules.ts` owns the deterministic race model. `src/steering.ts` shares the helm controller and physics forecast between live input and the preview. `src/main.ts` owns screens, input, persistence and sound. `src/relief.ts` draws the glTF course in Three.js, while `src/canvas-river.ts` draws its baked plates, craft and forecast. Both use `src/projection.ts`. `src/platform.ts` manages Web Audio, local storage and PWA registration. `src/save.ts` validates and migrates v4 saves. `scripts/finalize.mjs` creates the integrity-checked offline worker.

Countercurrent is released with the combined [Small Worlds arcade](../../README.md), where `/games/countercurrent/` has a scoped offline cache and a game-specific save key on the shared arcade origin. Use the [arcade release guide](../../ARCADE.md) for deployment; the package retains its legacy Pages configuration for compatibility.

Design: [GAME-DESIGN.md](GAME-DESIGN.md). Visuals: [ART-DIRECTION.md](ART-DIRECTION.md). Provenance: [ASSET-LICENSES.md](ASSET-LICENSES.md).
