# Wordweft

**Browser entry** `game-portfolio/games/19-wordweft/index.html` → `game-portfolio/games/19-wordweft/src/main.ts`.

## Identity and baseline

`19-wordweft` is a portrait crossing-word puzzle with regional letter spools. `game-portfolio/games/19-wordweft/src/main.ts` lets touch players select a cell, place exact spool letters and make valid across/down dictionary words. Placements, corrections, checks and hints consume stitch budget, pencil marks are free, crossings increase chain reward, and assistance breaks it. A stage fails when the final stitch is spent without completion. The 120-stage campaign spans six books, with daily, generated Remix and timed Sprint. Sources include `game-portfolio/games/19-wordweft/src/rules.ts`, `game-portfolio/games/19-wordweft/src/campaign-layouts.json`, `game-portfolio/games/19-wordweft/src/grid-library.json`, `game-portfolio/games/19-wordweft/src/lexicon.json`, `game-portfolio/games/19-wordweft/GAME-DESIGN.md`.

## Implementation and presentation

Vue 3.5.46 is actively used. `game-portfolio/games/19-wordweft/src/main.ts` imports `createApp`, creates the reactive component tree and mounts it at `#app`. The absence of `.vue` files means templates are render-function VNodes rather than SFCs. `game-portfolio/games/19-wordweft/src/sim/rules.ts` and `game-portfolio/games/19-wordweft/src/sim/topology.ts` handle the deterministic weave through `game-portfolio/games/19-wordweft/src/sim/kernel.ts`. Offline dictionaries and layouts are JSON shipped with the application. `game-portfolio/games/19-wordweft/src/art.ts`, CSS and generated Web Audio form the presentation. `game-portfolio/games/19-wordweft/src/platform.ts` stores versioned saves and registers a service worker. Vue renders discrete board changes without a dedicated physics or scene engine. Sources include `game-portfolio/games/19-wordweft/src/main.ts`, `game-portfolio/games/19-wordweft/src/sim/rules.ts`, `game-portfolio/games/19-wordweft/src/platform.ts`, `game-portfolio/games/19-wordweft/package.json`.

Choose an open cell, then a regional spool letter. Mirrored cells, rivets and vowel restrictions constrain later weaves. A complete weave can win with any allowed across/down words and legal inventory. The responsive face-on board, regional outlines, ghost hand, pencil notes and generated tones share a fixed two-dimensional view. A one-second interval records elapsed play time. Sprint exposes that clock while placements still use the stitch rules. In cramped cells, a pencil mark, restriction and crossing feedback compete with the letter. `game-portfolio/games/19-wordweft/src/main.ts`, `game-portfolio/games/19-wordweft/src/sim/rules.ts`, `game-portfolio/games/19-wordweft/src/style.css`.

## Runtime observation

Selecting the first spool letter put A in the first blank cell. Chromium displayed eleven stitches remaining and reported that across and down must both read as words. The face-on grid and separate spool remained visible in the portrait layout. This opening action registered in Chromium and WebKit, and both served the game document from its service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Assessment and decision

Retain and improve the existing TypeScript/Vite/Vue implementation. The asset-heavy dictionaries make first load and bundle size a source-based concern, while static letter-grid treatment and tone-based audio are source-observed presentation limits. Complexity is **Medium**, with high data-integrity sensitivity around lexicon compatibility, saved boards and deterministic retries. The proposed React profile could render the same grid, but it would still ship the lexicon and would need to replicate spool selection, focus and saved pencil marks.

**Static footprint.** The built game contains 13 files totaling 402.3 KiB. Its application JavaScript accounts for 338.4 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
