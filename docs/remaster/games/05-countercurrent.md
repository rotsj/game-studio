# Countercurrent

## Identity and baseline

- **Registered ID and entry** `05-countercurrent`, `game-portfolio/games/05-countercurrent`, `game-portfolio/games/05-countercurrent/index.html` → `game-portfolio/games/05-countercurrent/src/main.ts`.
- **Genre and perspective** Portrait, top-down river racing/slalom game.
- **Loop and mechanics** Hold/steer the foil along current seams, pass gates, avoid banks and obstacles, and finish each timed heat. Clean and centered gates create chain/charge, while held Surge trades faster speed for tighter margins. Fork and rapid variants have separate qualification rules (`game-portfolio/games/05-countercurrent/GAME-DESIGN.md`, `game-portfolio/games/05-countercurrent/src/rules.ts`, `game-portfolio/games/05-countercurrent/src/steering.ts`).
- **Progression and persistence** Eighteen fixed-index courses are constructed in `game-portfolio/games/05-countercurrent/src/rules.ts`, then unlocked through campaign medals/best times/scores. A seeded daily current is available. A fixed-step `Race` state validates and saves locally with migration. The first pointer press launches, held steering produces a simulated forecast and a second pointer enables Surge.

## Implementation and presentation

TypeScript 7/Vite 8 and a custom HTML Canvas renderer are active. `game-portfolio/games/05-countercurrent/src/rules.ts` owns deterministic fixed-step racing and its `EngineHost`, while `game-portfolio/games/05-countercurrent/src/canvas-river.ts` draws the cut banks, currents, gates and foil. `game-portfolio/games/05-countercurrent/src/main.ts` creates the host. `game-portfolio/games/05-countercurrent/src/art.ts` and CSS support the interface. `@nullbound/core` is active. `game-portfolio/games/05-countercurrent/src/platform.ts` handles generated Web Audio, storage and offline service worker. The build packages its drawing code and install icons locally.

The canvas treatment gives continuous motion, current seams, active forecasts, hull feedback and a clear race HUD. No third-party physics engine, 3D camera, shader stack, recorded music or external track assets appears in the inspected source.

The race advances in 1/60-second steps. The camera follows the foil along the river and the Canvas backing scales to the viewport at up to 2× DPR. Losing hull, timing out or crossing the finish without the required gates/fast lines ends a heat. Rapids additionally require at least two hull bars at the finish. The low sine accompaniment and moving gate lines communicate pace, while the physical bank and the speed line compete for a narrow part of the course. `game-portfolio/games/05-countercurrent/src/rules.ts`, `game-portfolio/games/05-countercurrent/src/main.ts`, `game-portfolio/games/05-countercurrent/src/canvas-river.ts`.

## Runtime observation

Pressing starboard changed the helm control’s reported value from 0 to 50. The gate counter was still 0/7. A compact orange foil sat between converging banks above the broad bottom steering controls. This check covered entry and steering. The opening action registered in Chromium and WebKit. Each reopened the game document from its scoped service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment and recommendation

**Assessment.** Fixed-step separation from drawing and explicit input forecast are strong foundations. Canvas suits the moving gates, foil and obstacles, but it limits ready-made animation, particles and asset pipelines, so richer remaster effects need custom work. The inspected source contains no device-performance budget for the full-course renderer plus forecast.

**Recommendation** Refactor within the existing TypeScript/Vite/custom Canvas stack. Phaser could accelerate asset/animation tooling, but would require porting a functioning continuous model with no demonstrated necessity. **Relative complexity** High. **Migration risks** frame-rate-independent steering, deadline behavior and existing local race saves.

**Evidence paths** `game-portfolio/games/05-countercurrent/GAME-DESIGN.md`, `game-portfolio/games/05-countercurrent/src/main.ts`, `game-portfolio/games/05-countercurrent/src/rules.ts`, `game-portfolio/games/05-countercurrent/src/steering.ts`, `game-portfolio/games/05-countercurrent/src/canvas-river.ts`, `game-portfolio/games/05-countercurrent/src/save.ts`, `game-portfolio/games/05-countercurrent/src/platform.ts`, `game-portfolio/games/05-countercurrent/package.json`.

**Static footprint.** The built game contains 12 files totaling 140.2 KiB. Its application JavaScript accounts for 45.9 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
