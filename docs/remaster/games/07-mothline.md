# Mothline

## Identity and baseline

- **Registered ID and entry** `07-mothline`, `game-portfolio/games/07-mothline`, `game-portfolio/games/07-mothline/index.html` → `game-portfolio/games/07-mothline/src/main.ts`.
- **Genre and perspective** Portrait garden tower defense, top-down route view.
- **Loop and mechanics** Place Amber, Moon or Prism lamps in sockets, choose upgrade branches or refund with Replant, then release waves. Five moth types and resistances interact with lamps. Resonance kills build chain/multiplier and an optional lured wave raises reward and enemy count (`game-portfolio/games/07-mothline/GAME-DESIGN.md`, `game-portfolio/games/07-mothline/src/rules.ts`).
- **Failure/progression/controls** Leaks reset active chain, loss retries the reached garden, and surviving a win awards petals/unlocks. Tap socket then card or drag a card, with free cancelled drags. Twenty gardens across four route forms store progression/settings locally in a v3 profile (`game-portfolio/games/07-mothline/src/main.ts`, `game-portfolio/games/07-mothline/src/platform.ts`).

## Implementation and presentation

Active technology is TypeScript 7/Vite 8 with a device-pixel-ratio Canvas 2D garden renderer, DOM controls and CSS. `@nullbound/core` actively hosts build, upgrade, sell, wave and tick actions in `game-portfolio/games/07-mothline/src/sim/kernel.ts`. Rules live in `game-portfolio/games/07-mothline/src/rules.ts` and visual rendering in `game-portfolio/games/07-mothline/src/garden-view.ts`/`game-portfolio/games/07-mothline/src/art.ts`. `GardenView` resizes through `ResizeObserver`. Animation frames feed the wave simulation in fixed 50 ms steps. Platform code offers generated AudioContext effects, storage and a service worker. The game draws its garden procedurally and packages install icons.

The nocturnal garden, trails, sockets, lamps, attacks and preview/drag affordances give clear feedback. Canvas effects are visually readable, while the presentation uses custom-drawn rather than engine-provided particle or asset-animation systems.

A moth reaching the end takes one health and breaks the chain. Zero health loses, and clearing the last wave with health remaining wins. The fixed board scales up to 2× DPR. Occupied lamps and attack flashes brighten against the night field, while the unoccupied sockets and moth path are much dimmer. Sine-wave backing and attack cues supplement the light, health and resonance counters. `game-portfolio/games/07-mothline/src/rules.ts`, `game-portfolio/games/07-mothline/src/garden-view.ts`, `game-portfolio/games/07-mothline/src/main.ts`.

## Runtime observation

Placing the first Amber lamp changed the saved garden from empty to a level-one lamp in slot five. Wide Glow, Hot Flame and Replant became available. A bright ring highlighted the occupied slot above the still-dark route. The wave was still waiting for release. The opening action registered in Chromium and WebKit. Each reopened the game document from its scoped service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment and recommendation

**Assessment.** Deterministic action/tick architecture and explicit system interactions make this a solid functional baseline. Many simultaneous moths and beams raise Canvas draw cost if later visual density grows. Wave pacing and effects are coupled to the view update path.

**Recommendation** Refactor within TypeScript/Vite/Canvas for a bounded visual polish pass. A Phaser migration could benefit high-entity effects, but current source does not show a performance need that justifies rerender and save risk. **Relative complexity** High. **Migration risks** tick determinism, wave composition, resistance behavior and v3 persistence.

**Evidence paths** `game-portfolio/games/07-mothline/GAME-DESIGN.md`, `game-portfolio/games/07-mothline/src/main.ts`, `game-portfolio/games/07-mothline/src/rules.ts`, `game-portfolio/games/07-mothline/src/sim/kernel.ts`, `game-portfolio/games/07-mothline/src/garden-view.ts`, `game-portfolio/games/07-mothline/src/art.ts`, `game-portfolio/games/07-mothline/src/platform.ts`, `game-portfolio/games/07-mothline/package.json`.

**Static footprint.** The built game contains 12 files totaling 115.2 KiB. Its application JavaScript accounts for 45.8 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
