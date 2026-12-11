# Corebound

**Browser entry** `game-portfolio/games/15-corebound/index.html` → `game-portfolio/games/15-corebound/src/main.ts`.

## Identity and baseline

`15-corebound` is a portrait ricochet-excavation game. `game-portfolio/games/15-corebound/src/main.ts` presents a 64-world campaign where the player drags or taps to aim a finite volley through destructible terrain at a magma core. Matter collision resolves impacts and falling support shelves. Three-break chains improve rewards, and a two-shot Overdrive trades ammunition for impact and double ore. Unbanked ore is lost on a failed world. Twelve gear modules, eight planetary strata, world conditions, daily and endless modes provide progression. Touch, keyboard arrows and Space are supported. Sources include `game-portfolio/games/15-corebound/src/game.ts`, `game-portfolio/games/15-corebound/src/main.ts`, `game-portfolio/games/15-corebound/GAME-DESIGN.md`.

## Implementation and presentation

TypeScript/Vite uses Matter.js 0.20.0 for its continuous physics engine in `game-portfolio/games/15-corebound/src/game.ts`, a canvas renderer in `game-portfolio/games/15-corebound/src/main.ts`, and `requestAnimationFrame` to step and draw. `@nullbound/core` is present in `game-portfolio/games/15-corebound/src/sim/kernel.ts` for non-physics deterministic concerns. `game-portfolio/games/15-corebound/src/art.ts` makes local procedural art. `game-portfolio/games/15-corebound/src/platform.ts` supplies localStorage, synthesized Web Audio and a service worker. CSS fits the portrait cavern to the available viewport. Sources include `game-portfolio/games/15-corebound/src/game.ts`, `game-portfolio/games/15-corebound/src/main.ts`, `game-portfolio/games/15-corebound/src/art.ts`, `game-portfolio/games/15-corebound/src/platform.ts`, `game-portfolio/games/15-corebound/package.json`.

The play renderer fits a 420 × 700 logical world to the portrait viewport. Its backing dimensions multiply those coordinates by DPR capped at three. Drag direction and distance set aim and power. Matter advances in 1/60-second steps, with contacts changing block health, ore and terrain support. Breaking the core wins. Running out of volleys with no ball still in flight loses. Debris effects, a trajectory guide and short sine tones carry the impact feedback. A damaged block and a collapsing support must remain distinguishable while multiple balls ricochet. `game-portfolio/games/15-corebound/src/main.ts`, `game-portfolio/games/15-corebound/src/art.ts`, `game-portfolio/games/15-corebound/src/game.ts`.

## Runtime observation

Releasing the opening drill shot advanced shots taken from zero to one. Chromium showed 101° aim, 81% power and four shots remaining. Both browsers used a 420 × 700 Canvas backing at DPR 1. The square core and launcher stood apart inside the dark cavern. This opening action registered in Chromium and WebKit, and both served the game document from its service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Assessment and decision

Matter is actively used and governs the game feel, so retain and improve the current TypeScript/Vite/Matter/Canvas stack. A migration to Phaser or Babylon would introduce a high physics-parity risk without a demonstrated gain. Procedural cavern art, canvas-only effects and generated audio constrain depth, impact texture and environmental animation. Physics body count and per-frame drawing are the main performance risks. Complexity is **High** because remaster work must preserve the 64 physical layouts, ricochet feel and legacy saves.

**Static footprint.** The built game contains 12 files totaling 175.5 KiB. Its application JavaScript accounts for 138.8 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
