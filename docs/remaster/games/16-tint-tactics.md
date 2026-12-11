# Tint Tactics

**Browser entry** `game-portfolio/games/16-tint-tactics/index.html` → `game-portfolio/games/16-tint-tactics/src/main.ts`.

## Identity and baseline

`16-tint-tactics` is a portrait swipe puzzle. `game-portfolio/games/16-tint-tactics/src/main.ts` advances a grid one cell per swipe. One and two merge to three, then equal values double. Authored contracts add anchors, breakable glass, wilds, rotating lane closures and rotating input directions. The campaign comprises 48 boards in six families, with par routes and three-star outcomes. Hints use a worker search, undo is unlimited, and daily is deterministic while endless adds a known next tile. A stage fails when its move allowance is exhausted. Sources include `game-portfolio/games/16-tint-tactics/src/rules.ts`, `game-portfolio/games/16-tint-tactics/src/puzzles.json`, `game-portfolio/games/16-tint-tactics/src/hints.ts`, `game-portfolio/games/16-tint-tactics/GAME-DESIGN.md`.

## Implementation and presentation

This is TypeScript/Vite with an inline SVG board and DOM/CSS controls. Rules and topology are in `game-portfolio/games/16-tint-tactics/src/sim/rules.ts` and `game-portfolio/games/16-tint-tactics/src/sim/topology.ts`, connected to `@nullbound/core` by `game-portfolio/games/16-tint-tactics/src/sim/kernel.ts`. `game-portfolio/games/16-tint-tactics/src/hints.ts` manages bounded hint search. It has no imported renderer, physics or animation engine. `game-portfolio/games/16-tint-tactics/src/platform.ts` implements localStorage, Web Audio tones and PWA registration. Assets are PWA icons, procedural SVG tile art and JSON puzzle data. Sources include `game-portfolio/games/16-tint-tactics/src/main.ts`, `game-portfolio/games/16-tint-tactics/src/sim/rules.ts`, `game-portfolio/games/16-tint-tactics/src/hints.ts`, `game-portfolio/games/16-tint-tactics/src/platform.ts`, `game-portfolio/games/16-tint-tactics/package.json`.

The board itself is inline SVG, with generated tile faces, a dashed locked-row outline, a predicted move layer and a ghost hand. The viewBox scales to the board. Pointer capture maps drags to directions and cancels abandoned gestures. Direction buttons and keys provide alternatives. A legal action advances the puzzle. A matching pair of values can produce a new value with its own face. A module Web Worker performs bounded hint search. In normal stages the move cap can end play, and any mode can become stuck without a legal move. Sine-wave backing and move cues supplement the printed numbers and arrows. `game-portfolio/games/16-tint-tactics/src/main.ts`, `game-portfolio/games/16-tint-tactics/src/hints.ts`, `game-portfolio/games/16-tint-tactics/src/sim/rules.ts`.

## Runtime observation

The Up control advanced the first table from zero moves to one. The HUD showed target 12 and par six above the numbered tiles, with four arrow controls below. The captured action used a button, leaving fast swipes and hint-worker latency unmeasured. This opening action registered in Chromium and WebKit, and both served the game document from its service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Assessment and decision

Retain and improve the TypeScript/Vite DOM implementation. Its low-motion puzzle interactions suit responsive HTML, and an engine migration would not materially improve them. Current limitations center on the flat tile faces, sparse generated audio and potential input/animation feedback gaps. Complexity is **Medium**, with a significant correctness risk from preserved par solutions, hints and solvable-board generation. SVG can move each numbered face to its destination without changing the discrete hint search or swipe result. A Phaser scene would introduce another tile pick and coordinate path.

**Static footprint.** The built game contains 13 files totaling 91.5 KiB. Its application JavaScript accounts for 53.6 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
