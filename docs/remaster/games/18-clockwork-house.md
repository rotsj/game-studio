# The Clockwork House

**Browser entry** `game-portfolio/games/18-clockwork-house/index.html` → `game-portfolio/games/18-clockwork-house/src/main.ts`.

## Identity and baseline

`18-clockwork-house` is a portrait turn-based 3D stealth puzzle. `game-portfolio/games/18-clockwork-house/src/main.ts` guides a courier through 60 authored rooms. Each movement, wait or action advances a beat. The player obtains a key and exits, with optional memory collection, crates/plates, levers, clock gates, lifts, lamps, bells, five keeper types, rewind and hint searches. Memory Workshop tightens each same-layout room’s goal. Daily selects an existing room by date. Sources include `game-portfolio/games/18-clockwork-house/src/rules.ts`, `game-portfolio/games/18-clockwork-house/src/rooms.json`, `game-portfolio/games/18-clockwork-house/src/hints.ts`, `game-portfolio/games/18-clockwork-house/GAME-DESIGN.md`.

## Implementation and presentation

The source uses TypeScript/Vite and Babylon.js 9.38.0. `game-portfolio/games/18-clockwork-house/src/house-view.ts` renders the dollhouse and `game-portfolio/games/18-clockwork-house/src/house-plan-view.ts` provides the plan representation. `game-portfolio/games/18-clockwork-house/src/rules.ts` and the `@nullbound/core` adapter in `game-portfolio/games/18-clockwork-house/src/sim/kernel.ts` manage deterministic turn state and replayable routes. UI controls are DOM/CSS. `game-portfolio/games/18-clockwork-house/src/platform.ts` uses localStorage, Web Audio and a production service worker. Room data is JSON and art is locally generated, with no external model or texture assets identified. Sources include `game-portfolio/games/18-clockwork-house/src/house-view.ts`, `game-portfolio/games/18-clockwork-house/src/house-plan-view.ts`, `game-portfolio/games/18-clockwork-house/src/rules.ts`, `game-portfolio/games/18-clockwork-house/src/platform.ts`, `game-portfolio/games/18-clockwork-house/package.json`.

The lamp must be lit to pick up a key or memory. Step onto the exit with the key. Workshop also requires the memory. Contact with a keeper, an effective sightline or an exposed gear on its fourth beat can lose the room. Par is a scoring reference. A discrete turn drives the hazards and rewind history. Babylon runs its render loop separately, with an orthographic FreeCamera, hemisphere and directional lighting and a DPR cap of two. The DOM plan offers a second representation of the same room. Reduced silhouettes and a small set of materials make the intended path harder to read behind higher objects. `game-portfolio/games/18-clockwork-house/src/rules.ts`, `game-portfolio/games/18-clockwork-house/src/house-view.ts`, `game-portfolio/games/18-clockwork-house/src/house-plan-view.ts`, `game-portfolio/games/18-clockwork-house/src/main.ts`.

## Runtime observation

Moving right advanced the room from beat zero to one. The HUD remained Calm and reported that the mechanism had advanced. Both browsers showed the geometric room in WebGL2, with a separate row of turn controls below it. The capture ended before keeper contact. This opening action registered in Chromium and WebKit, and both served the game document from its service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Assessment and decision

Retain and improve the TypeScript/Vite/Babylon implementation. Babylon already serves the specific 3D dollhouse requirement, with a plan view as an important readability aid. Presentation limitations arise from generated geometry, lighting and sound breadth. The main technical risks are WebGL capability and keeping 3D and plan views synchronized with exact turn/replay state. Complexity is **High** because every visual upgrade must preserve 60 route proofs, rewind and hint behavior.

**Static footprint.** The built game contains 44 files totaling 1,701.4 KiB. Its application JavaScript accounts for 1,661.0 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
