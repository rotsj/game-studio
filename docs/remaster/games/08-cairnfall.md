# Cairnfall

## Identity and baseline

- **Registered ID and entry** `08-cairnfall`, `game-portfolio/games/08-cairnfall`, `game-portfolio/games/08-cairnfall/index.html` → `game-portfolio/games/08-cairnfall/src/main.ts`.
- **Genre and perspective** Physics construction puzzle shown in a side-on alpine landscape.
- **Loop and mechanics** Aim horizontally, tilt vertically, release slabs, pillars, wedges or keystones, then let bodies settle for two seconds. Trials ask for stable towers, spans, shelters, offset stacks or specified leaning structures. Finite stone supplies, wind, platforms and shape sequences determine success (`game-portfolio/games/08-cairnfall/GAME-DESIGN.md`, `game-portfolio/games/08-cairnfall/src/rules.ts`).
- **Progression and controls** Twenty-four authored trials unlock and award medals. Drag controls and separate aim/level/drop controls support dropping, with a ghost reflecting actual geometry. A loss occurs only after stones are exhausted and every live body has remained settled for 120 60 Hz steps without fulfilling the objective. v4 saves unlocks, medals and restoring body positions/velocities locally.

## Implementation and presentation

TypeScript 7/Vite 8, Canvas 2D and Matter.js 0.20 are active. `game-portfolio/games/08-cairnfall/src/rules.ts` creates and steps native Matter bodies at 60 Hz. `game-portfolio/games/08-cairnfall/src/landscape.ts` renders the landscape and stones. `@nullbound/core` is actively used by `game-portfolio/games/08-cairnfall/src/sim/host.ts` for actions, observations and snapshots while Matter remains the continuous physics authority. `requestAnimationFrame` runs the renderer. Platform code provides generated sound, local saves and offline registration. Aside from PWA icons, scenery and bodies are custom/procedural rather than loaded models/textures.

The landscape renderer supplies guides, ghost object, terrain and feedback around real collision behavior. There is no 3D scene, material lighting or authored audio library, which bounds visual depth.

A non-moving side camera shows the landing surface, dashed drop ghost and incoming stone. Canvas backing resolution is capped at twice CSS size. Matter can carry a stone beyond the platform. Exhaustion is evaluated against the stones still in the world. The guide predicts initial placement, while the actual settlement depends on collisions after release. `game-portfolio/games/08-cairnfall/src/landscape.ts`, `game-portfolio/games/08-cairnfall/src/rules.ts`, `game-portfolio/games/08-cairnfall/src/sim/host.ts`.

## Runtime observation

Dropping the first stone changed the remaining supply from five to four. An orange slab appeared above the dashed ghost. The fixed side view still showed zero of the two stable stones required. The capture ended before settlement. The opening action registered in Chromium and WebKit. Each reopened the game document from its scoped service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment and recommendation

**Assessment.** The project already makes the correct separation between Matter physics and deterministic bookkeeping. Physics response is sensitive to browser/device timing and future visual complexity must preserve the 60 Hz step. Canvas rendering can be enriched but would need custom particle/material work.

**Recommendation** Retain and improve existing TypeScript/Vite/Matter/Canvas. The external continuous rigid-body engine is a concrete reason to avoid a simulation or framework migration. **Relative complexity** High. **Migration risks** feel, collision geometry, body restoration and trial validity.

**Evidence paths** `game-portfolio/games/08-cairnfall/GAME-DESIGN.md`, `game-portfolio/games/08-cairnfall/src/main.ts`, `game-portfolio/games/08-cairnfall/src/rules.ts`, `game-portfolio/games/08-cairnfall/src/landscape.ts`, `game-portfolio/games/08-cairnfall/src/sim/host.ts`, `game-portfolio/games/08-cairnfall/src/platform.ts`, `game-portfolio/games/08-cairnfall/package.json`.

**Static footprint.** The built game contains 12 files totaling 161.5 KiB. Its application JavaScript accounts for 127.6 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
