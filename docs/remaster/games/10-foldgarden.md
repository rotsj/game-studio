# Foldgarden

## Identity and baseline

- **Registered ID and entry** `10-foldgarden`, `game-portfolio/games/10-foldgarden`, `game-portfolio/games/10-foldgarden/index.html` → `game-portfolio/games/10-foldgarden/src/main.ts`.
- **Genre and perspective** Spatial routing puzzle with an orthographic 3D terrace view and a DOM/CSS-grid plan fallback when WebGL is unavailable (`game-portfolio/games/10-foldgarden/src/main.ts`, `game-portfolio/games/10-foldgarden/src/garden-view.ts`).
- **Loop and mechanics** Turn and raise terraces, then Release seed. `game-portfolio/games/10-foldgarden/src/sim/garden.ts` follows the resulting path across one-height steps, portals, runes, numbered gates and paired hinges. A release wins only if that path reaches home after every tree. A failed release consumes one of three attempts, while reaching the move budget only blocks further turn/lift actions. Tap a terrace/numbered selector then turn or raise it. Four camera views and clear letter/symbol labels support depth reading.
- **Progression and persistence** Forty-eight generated campaign levels span six chapters, with seals, replay and seeded daily/remix arrangements. Validated v3 saves retain preferences/seals and reconstruct adjusted terrain from the seed.

## Implementation and presentation

TypeScript 7/Vite 8 and Babylon.js Core 9.38 are active, producing the primary 3D terrace scene through `game-portfolio/games/10-foldgarden/src/garden-view.ts`. That view uses an `ArcRotateCamera` in orthographic mode and caps device-pixel-ratio scaling, with a user-controlled lower-resolution setting. `@nullbound/core` actively hosts topology/entity actions in `game-portfolio/games/10-foldgarden/src/sim/kernel.ts`, and `game-portfolio/games/10-foldgarden/src/sim/garden.ts` supplies puzzle generation/rules. `game-portfolio/games/10-foldgarden/src/main.ts` checks WebGL and substitutes a DOM plan grid if no context exists. Production PWA support includes local save, generated audio and a service worker. The scene uses generated geometry/material treatment rather than external model/texture/audio assets, with PWA icons in `game-portfolio/games/10-foldgarden/public/`.

Camera switching, labelled portals/gates/hinges, height markers and a 2D fallback make a 3D rule set legible. The authored geometry palette provides form and colour, but lacks texture/material variety, advanced lighting/shaders and authored music.

The Babylon renderer runs independently of the turn rules. Hemispheric light models the terrace steps and dynamic textures label their functions. The board remains still between actions apart from view/effect updates. A WebGL-unavailable session uses numbered DOM terrace selectors, so visible height, numbering and the active tile have to agree in both views. `game-portfolio/games/10-foldgarden/src/garden-view.ts`, `game-portfolio/games/10-foldgarden/src/main.ts`, `game-portfolio/games/10-foldgarden/src/sim/garden.ts`.

## Runtime observation

Rotating the hinted terrace changed its saved direction. The HUD reported a quarter turn, 18 turns remaining and three seeds. Small trees and route markers occupied the cream block terraces above the number keys. Both browsers used WebGL2 for this opening. The opening action registered in Chromium and WebKit. Each reopened the game document from its scoped service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment and recommendation

**Assessment.** Babylon already supplies the proposed 3D profile and the `webglAvailable` branch in `game-portfolio/games/10-foldgarden/src/main.ts` provides a functional DOM plan when the context is absent. The current view deliberately exposes four rotation angles, keeping camera control bounded. 3D initialization, device variance and camera/input readability remain the main compatibility risks. Generated terraces avoid downloading model assets, while the Babylon entry script is the largest individual file in this build.

**Recommendation** Retain and improve within TypeScript/Vite/Babylon.js. A reimplementation would discard an appropriate 3D renderer and deterministic simulation for no demonstrated benefit. **Relative complexity** High. **Migration risks** generated-garden determinism, v3 saves, 2D fallback parity and mobile WebGL performance.

**Evidence paths** `game-portfolio/games/10-foldgarden/GAME-DESIGN.md`, `game-portfolio/games/10-foldgarden/src/main.ts`, `game-portfolio/games/10-foldgarden/src/game.ts`, `game-portfolio/games/10-foldgarden/src/garden-view.ts`, `game-portfolio/games/10-foldgarden/src/sim/garden.ts`, `game-portfolio/games/10-foldgarden/src/sim/kernel.ts`, `game-portfolio/games/10-foldgarden/src/platform.ts`, `game-portfolio/games/10-foldgarden/package.json`.

**Static footprint.** The built game contains 37 files totaling 1,721.9 KiB. Its application JavaScript accounts for 1,684.0 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
