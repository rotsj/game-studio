# Tideglass

## Identity and baseline

- **Registered ID and entry** `01-tideglass`, `game-portfolio/games/01-tideglass`, `game-portfolio/games/01-tideglass/index.html` → `game-portfolio/games/01-tideglass/src/main.ts`.
- **Genre and perspective** Portrait, top-down pipe-routing puzzle rendered as a responsive SVG waterworks board.
- **Loop and controls** Rotate a touched rotary pipe, preview while held, then release to spend one turn. Water traces immediately from the fixed pump through matching ports, valves and linked rotaries. Seal all required lighthouse/island connections before the turn budget expires. Keyboard support is also wired in `game-portfolio/games/01-tideglass/src/main.ts`.
- **Systems and progression** New wet tiles score with an escalating 1–5× Surge. Each of six districts contains ten campaign charts. `game-portfolio/games/01-tideglass/src/game.ts` composes the first three and generates later layouts from level seeds. Campaign, replay, deterministic daily tide and seeded remixes are present. A profile stores unlocks, medals, records and settings in local storage, with v1–v3 migration and in-memory fallback.

## Implementation and presentation

TypeScript 7, Vite 8, SVG/DOM and CSS are actively used. `@nullbound/core` provides `EngineHost` state transitions in `game-portfolio/games/01-tideglass/src/game.ts`. `game-portfolio/games/01-tideglass/src/art.ts` produces procedural SVG art, `game-portfolio/games/01-tideglass/src/main.ts` handles pointer capture and rendering, and `game-portfolio/games/01-tideglass/src/platform.ts` supplies synthesized Web Audio, local storage and production service-worker registration. The interface scales with CSS and SVG view boxes. There are no raster gameplay art or music assets beyond PWA icons in `game-portfolio/games/01-tideglass/public`.

The visual language is diagrammatic nautical brass, coloured pipes, animated water and an SVG ghost gesture. This makes connection state legible, though it limits material richness, layered lighting and tactile surface variation. Sound is generated rather than recorded. The code exposes immediate board feedback, result panels, settings and reduced motion.

The chart has a 384 × 384 SVG viewBox and a fixed overhead viewpoint. A release applies one action and traces the connected ports. An incomplete network at the last available turn loses the chart. The animation shows this discrete result without advancing a fluid simulation. Sine tones distinguish a new connection from the terminal loss. `game-portfolio/games/01-tideglass/src/main.ts`, `game-portfolio/games/01-tideglass/src/game.ts`.

## Runtime observation

Rotating the hinted tile used one turn and awarded 100 points. A thin cream route crossed the dark green waterworks chart. The HUD showed three turns left and an unlit destination. The opening action registered in Chromium and WebKit. Each reopened the game document from its scoped service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment and recommendation

**Assessment.** Deterministic model/replay coverage and explicit touch cancellation are strong. The main renderer and interaction controller are concentrated in `game-portfolio/games/01-tideglass/src/main.ts`, so art, animation and interaction changes compete in one file. Dense SVG/DOM boards may become a rendering cost on larger remaster layouts.

**Recommendation** Retain and improve the existing TypeScript/Vite/SVG implementation. Phaser would add a scene framework without a demonstrated gain for discrete, pointer-led puzzle boards. Keep the current simulation and improve authored SVG/asset treatment, animation timing and audio within it. **Relative complexity** Medium. **Migration risks** save-schema compatibility and retained deterministic charts.

**Evidence paths** `game-portfolio/games/01-tideglass/GAME-DESIGN.md`, `game-portfolio/games/01-tideglass/src/game.ts`, `game-portfolio/games/01-tideglass/src/main.ts`, `game-portfolio/games/01-tideglass/src/art.ts`, `game-portfolio/games/01-tideglass/src/platform.ts`, `game-portfolio/games/01-tideglass/package.json`.

**Static footprint.** The built game contains 12 files totaling 140.2 KiB. Its application JavaScript accounts for 43.8 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
