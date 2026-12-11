# Technology assessment

The three proposed profiles all support a static Vite build. The choice depends on what must stay accurate, whether that is the turn rules, physical contacts or the interaction between a layout and its controls. Replacing the wrong layer would leave the presentation problem in place and introduce a second problem of gameplay parity. The [game-by-game decisions](PORTFOLIO.md) follow from the inspected implementations and opening interactions.

## What executes today

Direct versions below come from the individual `package.json` and `package-lock.json` files, checked against installed versions. An active designation requires a reachable import or a build/test command that uses the package. A compiled lazy renderer branch can ship without running on the sampled device. Each linked game report identifies its exact entry and supporting paths.

| Technology | Use in this revision | Evidence |
| --- | --- | --- |
| TypeScript, Vite | All 28 use Vite **8.4.0**. TypeScript **7.0.2** in 26 games, **6.0.3** in Kilnkeeper and Crown & Consequence. React JSX, Svelte components and Vue render functions compile to static JS. | `game-portfolio/games/02-kilnkeeper/package-lock.json`, `game-portfolio/games/14-crown-and-consequence/package-lock.json`, `game-portfolio/games/23-vellum-oath/package-lock.json` |
| Native DOM, SVG, CSS | Responsive board controls, cards, maps, menus and HUDs. Tideglass emits an SVG chart. Rookwake’s interactive surface is a button grid with an SVG route overlay. Junction Bloom draws a directed-rail diagram. | `game-portfolio/games/01-tideglass/src/main.ts`, `game-portfolio/games/03-rookwake/src/main.ts`, `game-portfolio/games/27-junction-bloom/src/main.ts` |
| Canvas 2D | Direct drawing for 05, 06, 07, 08, 11, 12, 15, 21, 22 and 24 at the opening. It also serves as a fallback in other games. Independent of whether rules use continuous physics. | `game-portfolio/games/05-countercurrent/src/canvas-river.ts`, `game-portfolio/games/12-ashen-expedition/src/dungeon-view.ts`, `game-portfolio/games/24-switchback-links/src/main.ts` |
| React and React DOM **19.3.1** | Active in Bramble Atlas, Lucky Factory and Vellum Oath. All use client rendering. Static files contain everything needed to construct the UI. | `game-portfolio/games/04-bramble-atlas/src/main.tsx`, `game-portfolio/games/13-lucky-factory/src/main.tsx`, `game-portfolio/games/23-vellum-oath/src/main.tsx` |
| Svelte **5.59.2** | Active in Kilnkeeper and Crown & Consequence. Their Vite plugin **7.3.2** and svelte-check **4.7.8** are build/check dependencies. | `game-portfolio/games/02-kilnkeeper/vite.config.ts`, `game-portfolio/games/14-crown-and-consequence/src/App.svelte`, `game-portfolio/games/14-crown-and-consequence/package.json` |
| Vue **3.5.46** | Active in The Ninth Seal and Wordweft. Both import `createApp` and build VNodes with `h`. Both declare **@vitejs/plugin-vue 6.0.11** as a dev dependency but neither Vite config registers it, and neither app has single-file Vue components. | `game-portfolio/games/09-the-ninth-seal/src/main.ts`, `game-portfolio/games/09-the-ninth-seal/vite.config.ts`, `game-portfolio/games/19-wordweft/src/main.ts`, `game-portfolio/games/19-wordweft/vite.config.ts` |
| Matter.js **0.20.0** | Active in Cairnfall, Corebound and Ricochet Radio. Contact and body state are part of gameplay. Rendering is custom Canvas. | `game-portfolio/games/08-cairnfall/src/rules.ts`, `game-portfolio/games/15-corebound/src/game.ts`, `game-portfolio/games/21-ricochet-radio/src/rules.ts` |
| Babylon.js Core **9.38.0** | Foldgarden and The Clockwork House import cameras, meshes, materials and lights. Each has another playable board representation. | `game-portfolio/games/10-foldgarden/src/garden-view.ts`, `game-portfolio/games/18-clockwork-house/src/house-view.ts`, `game-portfolio/games/18-clockwork-house/src/house-plan-view.ts` |
| Three.js **0.187.0** | Sunward City renders parcels in WebGL and raycasts taps. Its 2D fallback has a separate projection/picking implementation. | `game-portfolio/games/17-sunward-city/src/city-view.ts`, `game-portfolio/games/17-sunward-city/src/canvas-city-view.ts` |
| PixiJS **8.23.0** | Dreadkeep uses Graphics and Containers, imports the strict-CSP adapter and requests WebGL followed by Canvas. A WebGPU chunk in the output does not establish that it was selected. Both sampled browsers used WebGL2. | `game-portfolio/games/20-dreadkeep/src/keep-view.ts`, `game-portfolio/arcade/tests/pixi-csp.spec.ts` |
| Phaser **4.2.1** | Declared and locked in Redline Descent. No Phaser import in its application path. Its controls, simulation and paint loop are custom TypeScript/Canvas. No current title demonstrated Phaser play. | `game-portfolio/games/11-redline-descent/package.json`, `game-portfolio/games/11-redline-descent/package-lock.json`, `game-portfolio/games/11-redline-descent/src/main.ts`, `game-portfolio/games/11-redline-descent/src/art.ts` |
| @nullbound/core **0.1.1** | All 28 have reachable simulation imports from the local npm archive. Use ranges from action handling and seeded layouts to topology, checkpoints and replay. A deterministic host consuming Matter observations does not prove that a new physics solver reproduces the same observations. | `vendor/README.md`, `vendor/nullbound-core-0.1.1.tgz`, `game-portfolio/games/02-kilnkeeper/src/sim/index.ts`, `game-portfolio/games/21-ricochet-radio/src/sim/kernel.ts` |
| Browser tooling | Vitest **5.1.2**, Playwright Test **1.65.1**, Wrangler **4.169.1** in every game. CI pins Node **26.13.0**. Root formatting uses Prettier **3.10.1** and prettier-plugin-svelte **4.2.0**. Type definitions for React **19.3.3**, React DOM **19.3.0**, Matter **0.20.2** and Three **0.187.0** are compile-time packages in their respective games. | `game-portfolio/package.json`, `game-portfolio/arcade/package.json`, `.github/workflows/_game-ci.yml`, `game-portfolio/games/15-corebound/package.json`, `game-portfolio/games/17-sunward-city/package.json` |

## Proposed profiles against the actual workloads

**2D · TypeScript, Vite, Phaser.** Phaser scenes provide display lists, cameras, input, tweening and sprite animation. Redline Descent and Mothline are the clearest candidates on paper because they combine moving entities, targeting and combat feedback. Redline’s first shot, however, changes a bespoke recoil/landing economy. Mothline advances moths and lamp attacks in fixed rule ticks. Improving how the current views communicate a shot or target is possible independently of changing those clocks. For the three Matter titles a new world, collider geometry or event ordering would change outcomes. Retaining Matter and the existing renderer avoids that transition. DOM/SVG remains particularly suitable for labels and native targets on Rookwake and Junction Bloom. A Phaser comparison would need a like-for-like first action, input preview/cancel, mobile frame timing and an installed-size measurement on the same board. There is no measured migration benefit in this audit. [Phaser scene capabilities](https://phaser.io/oss/docs/phaser/concepts/scenes)

**3D · TypeScript, Vite, Babylon.js.** Foldgarden and The Clockwork House already use this profile, with orthographic projection and generated geometry. Their cost is visible in both entry JS and the set of shader/loader chunks included in offline caches. The production-quality opportunity is legibility of terrace heights, occluded tiles, doors, sight lines and object transitions. Existing lights/materials can support this. GPU cost depends on scene construction, draw calls, resolution and device. Bundle size alone cannot predict it. Sunward City already uses Three for projected parcels, overlays, raycasting and an isometric fallback. Replacing those with Babylon would require matching the projection and input on both paths. Keep Three for this game. [Babylon scene and shader performance guide](https://doc.babylonjs.com/features/featuresDeepDive/scene/optimize_your_scene/)

**UI-driven · TypeScript, Vite, React.** React is already a good fit for Vellum Oath’s law slots, projected card outcomes and drag zones, Bramble Atlas’s hand and encounter, and Lucky Factory’s bag and production ledger. Render frequency and component boundaries still matter during a drag. Kilnkeeper’s Svelte state, Crown & Consequence’s gesture cards and the two Vue render-function apps already provide reactive DOM semantics. Moving them to React would require rebuilding pointer capture, focus, in-progress selections and save restoration. For small trays and dashboards such as Velvet Vault or Saffron Shift, stable DOM controls can preserve focus and animate a changed value with very little script. The evidence supports either retaining the current UI or refactoring the frequently replaced sections in place. All of these client-side approaches work with Vite’s static output and require no SSR service. [React rendering and DOM commits](https://react.dev/learn/render-and-commit) · [Vite static deployment](https://vite.dev/guide/static-deploy.html)

## Measured distribution

Fresh aggregate directory at revision `28709ec`, site build `10eaf5a29b129e46`. Each row includes the whole scoped game, including icons, navigation and worker, in **Scope**. **App JS** sums all `assets/*.js`, including lazy chunks and hint workers. **HTML entry JS** measures the HTML-referenced Vite script alone. **Gzip** is the sum of independently compressed app JS files at level 9. Values are KiB (1,024 bytes). These are file measurements, not observed network transfers or time-to-interactive. Input paths and packaging rules are in `game-portfolio/games.json` and `game-portfolio/tools/arcade-build.mjs`.

| Game | Files | Scope KiB | App JS files | App JS KiB | Gzip KiB | HTML entry JS KiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Tideglass](games/01-tideglass.md) | 12 | 140.2 | 1 | 43.8 | 16.4 | 43.8 |
| [Kilnkeeper](games/02-kilnkeeper.md) | 12 | 281.0 | 1 | 95.1 | 34.4 | 95.1 |
| [Rookwake](games/03-rookwake.md) | 12 | 141.0 | 1 | 40.3 | 14.7 | 40.3 |
| [Bramble Atlas](games/04-bramble-atlas.md) | 12 | 642.7 | 1 | 262.2 | 82.4 | 262.2 |
| [Countercurrent](games/05-countercurrent.md) | 12 | 140.2 | 1 | 45.9 | 17.2 | 45.9 |
| [Bellwether](games/06-bellwether.md) | 12 | 89.4 | 1 | 43.6 | 15.4 | 43.6 |
| [Mothline](games/07-mothline.md) | 12 | 115.2 | 1 | 45.8 | 16.5 | 45.8 |
| [Cairnfall](games/08-cairnfall.md) | 12 | 161.5 | 1 | 127.6 | 40.8 | 127.6 |
| [The Ninth Seal](games/09-the-ninth-seal.md) | 12 | 279.7 | 1 | 121.7 | 44.4 | 121.7 |
| [Foldgarden](games/10-foldgarden.md) | 37 | 1721.9 | 26 | 1684.0 | 407.0 | 1413.3 |
| [Redline Descent](games/11-redline-descent.md) | 12 | 73.8 | 1 | 46.1 | 18.0 | 46.1 |
| [Ashen Expedition](games/12-ashen-expedition.md) | 12 | 96.0 | 1 | 62.8 | 21.7 | 62.8 |
| [Lucky Factory](games/13-lucky-factory.md) | 12 | 303.9 | 1 | 265.0 | 83.1 | 265.0 |
| [Crown & Consequence](games/14-crown-and-consequence.md) | 12 | 171.7 | 1 | 135.9 | 49.9 | 135.9 |
| [Corebound](games/15-corebound.md) | 12 | 175.5 | 1 | 138.8 | 45.8 | 138.8 |
| [Tint Tactics](games/16-tint-tactics.md) | 13 | 91.5 | 2 | 53.6 | 18.2 | 46.4 |
| [Sunward City](games/17-sunward-city.md) | 12 | 630.5 | 1 | 576.7 | 147.6 | 576.7 |
| [The Clockwork House](games/18-clockwork-house.md) | 44 | 1701.4 | 33 | 1661.0 | 400.7 | 1216.3 |
| [Wordweft](games/19-wordweft.md) | 13 | 402.3 | 1 | 338.4 | 92.3 | 338.4 |
| [Dreadkeep](games/20-dreadkeep.md) | 22 | 691.7 | 11 | 643.7 | 194.5 | 388.8 |
| [Ricochet Radio](games/21-ricochet-radio.md) | 12 | 165.4 | 1 | 126.0 | 40.4 | 126.0 |
| [Brine & Brass](games/22-brine-and-brass.md) | 12 | 131.7 | 1 | 49.8 | 18.6 | 49.8 |
| [Vellum Oath](games/23-vellum-oath.md) | 13 | 877.2 | 1 | 268.9 | 85.2 | 268.9 |
| [Switchback Links](games/24-switchback-links.md) | 12 | 80.1 | 1 | 45.8 | 16.2 | 45.8 |
| [Velvet Vault](games/25-velvet-vault.md) | 12 | 76.4 | 1 | 39.7 | 14.6 | 39.7 |
| [Ember Choir](games/26-ember-choir.md) | 12 | 83.6 | 1 | 42.6 | 15.0 | 42.6 |
| [Junction Bloom](games/27-junction-bloom.md) | 12 | 290.6 | 1 | 43.0 | 15.8 | 43.0 |
| [Saffron Shift](games/28-saffron-shift.md) | 12 | 84.1 | 1 | 45.3 | 15.8 | 45.3 |

Across the portfolio, 96 application JS files total 7,263,498 bytes raw and 2,030,049 bytes under this gzip method. The median game’s entry script is about 79 KiB raw. Foldgarden and The Clockwork House each exceed 1.6 MiB of app JS across their chunks. Vellum Oath’s largest asset is its portrait sheet, while Wordweft’s text data travels inside its bundle. The library itself loads neither deep game rules nor render engines on its initial route. No application bundles were requested by the fresh home-page session.

## Engineering targets and migration risks

These are proposed comparison criteria for a future remaster. They are separate from the [Cloudflare limits](AUDIT.md#cloudflare-constraints).

- **Download and offline cost.** Use each game’s row above as its baseline. For example, an engine change to Velvet Vault should justify growing a 39.7 KiB raw app. A texture change to Foldgarden should be compared against the full 37-file scope. Measure time to first actionable frame, first-install bytes and peak decoded texture memory on a target phone. The 25 MiB host cap says little about interaction latency.
- **Input and visual timing.** Preserve release/cancel previews, multi-pointer chords, physical contacts, drag distances, and the distinction between an elapsed second and a simulation tick. For 60 Hz renderers, 16.7 ms is a useful per-frame reference. Compare frame-time tails under the existing busy state, such as a late wave or multiball. For a turn-based dossier, measure input-to-visible selection and focus continuity. No device performance target was verified here.
- **Offline and optional decoders.** Keep CSS, images, fonts, sound and any future Wasm binary under the game’s relative base. Include all needed files in the scoped integrity manifest. A renderer that lazily contacts a decoder CDN, demands dynamic evaluation or assumes a root-relative asset path would conflict with current offline and CSP behavior. Check the real built subpath and screen reload, including after an update.
- **Continuity.** Preserve the public route, manifest ID, cache prefix, local save schema, replay inputs, PRNG state and score validation as applicable to the game. Dreadkeep’s optional scorebook additionally requires compatible replay verification in its Worker handler. A freshly playable blank save is insufficient evidence of upgrade compatibility. See `game-portfolio/games/20-dreadkeep/src/replay.ts`, `game-portfolio/games/20-dreadkeep/functions/api/leaderboard.ts` and `game-portfolio/games/22-brine-and-brass/tests/persistence.spec.ts`.
