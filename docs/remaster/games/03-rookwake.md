# Rookwake

## Identity and baseline

- **Registered ID and entry** `03-rookwake`, `game-portfolio/games/03-rookwake`, `game-portfolio/games/03-rookwake/index.html` → `game-portfolio/games/03-rookwake/src/main.ts`.
- **Genre and perspective** Portrait tactical grid rescue, viewed as a top-down coastal chart built from a 5×6 CSS grid of button tiles in `game-portfolio/games/03-rookwake/src/main.ts` and `game-portfolio/games/03-rookwake/src/style.css`.
- **Loop and rules** Move the rook up to four unobstructed orthogonal cells, collect every lantern, then enter the lighthouse before tide moves or three hull points run out. Telegraphed storms, an optional wait, one absorbent ward, pickup chains and scored remaining moves create the tactical layer (`game-portfolio/games/03-rookwake/GAME-DESIGN.md`, `game-portfolio/games/03-rookwake/src/rules.ts`).
- **Progression and controls** Eighteen authored watches unlock in order and replay after unlock. Press-hold shows a dotted route, ghost rook and consequence preview, release commits and cancellation does nothing. Save validation retains campaign/settings locally (`game-portfolio/games/03-rookwake/src/save.ts`, `game-portfolio/games/03-rookwake/src/platform.ts`).

## Implementation and presentation

Active technology is TypeScript 7, Vite 8, DOM/CSS and a small SVG route-overlay. The playable chart is a CSS-grid DOM board, while `game-portfolio/games/03-rookwake/src/main.ts` uses SVG for the route arrow and `game-portfolio/games/03-rookwake/src/art.ts` for coastal illustrations. `@nullbound/core` actively hosts `START_WATCH`, `MOVE` and `WAIT` transitions in `game-portfolio/games/03-rookwake/src/rules.ts`. Pointer capture, keyboard commands and screen rendering are in `game-portfolio/games/03-rookwake/src/main.ts`. Platform code supplies local save, generated Web Audio and a production service worker in `game-portfolio/games/03-rookwake/src/platform.ts`. Assets are procedural/SVG plus PWA icons and manifest in `game-portfolio/games/03-rookwake/public/`.

Lanterns, storm hatching, hull/chain sections, guide gesture and route preview communicate the state without a text tutorial. Synthesized bells and ambience exist, while no recorded soundscape or raster environment art is loaded.

Movement is a turn-based line test. The CSS grid stays fixed in frame, while the animated rook and SVG route show destination and intermediate tiles. Triangle-wave cues accompany the lantern chain. The screen must keep the storm forecast legible after the release animation replaces the held route. `game-portfolio/games/03-rookwake/src/main.ts`, `game-portfolio/games/03-rookwake/src/rules.ts`, `game-portfolio/games/03-rookwake/src/style.css`.

## Runtime observation

The first legal rook move advanced the tide from one to two, collected one of three lanterns and scored 100. Small lantern symbols and the printed route occupied the grid, with hull and remaining moves shown above it. The opening action registered in Chromium and WebKit. Each reopened the game document from its scoped service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment and recommendation

**Assessment.** The explicit deterministic model, authored campaign and mobile gesture semantics form a strong retainable core. `game-portfolio/games/03-rookwake/src/main.ts` rebuilds the DOM board during rendering and uses a short Web Animations rook transition. More entities or elaborate tile effects would raise layout/paint pressure. The present board has a route overlay rather than a pan/zoom camera, and procedural art avoids an asset-loading pipeline.

**Recommendation** Retain and improve the TypeScript/Vite/DOM-grid implementation. Phaser may help only if remaster scope requires substantially denser animated coastal scenes, which the current mechanics do not require. Preserve `EngineHost` and saves. **Relative complexity** Medium. **Migration risks** exact storm/ward ordering, campaign saves and screen-reader/keyboard behavior.

**Evidence paths** `game-portfolio/games/03-rookwake/GAME-DESIGN.md`, `game-portfolio/games/03-rookwake/src/main.ts`, `game-portfolio/games/03-rookwake/src/rules.ts`, `game-portfolio/games/03-rookwake/src/art.ts`, `game-portfolio/games/03-rookwake/src/save.ts`, `game-portfolio/games/03-rookwake/src/platform.ts`, `game-portfolio/games/03-rookwake/package.json`.

**Static footprint.** The built game contains 12 files totaling 141.0 KiB. Its application JavaScript accounts for 40.3 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
