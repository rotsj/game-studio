# Dreadkeep

**Browser entry** `game-portfolio/games/20-dreadkeep/index.html` → `game-portfolio/games/20-dreadkeep/src/main.ts`.

## Identity and baseline

`20-dreadkeep` is a portrait reverse tower-defense game. `game-portfolio/games/20-dreadkeep/src/main.ts` and `game-portfolio/games/20-dreadkeep/src/rules.ts` let the player defend a multi-floor captive keep against rescue parties by placing fixtures and creatures, timing manual devices, upgrading and recycling tools. It has 90 campaign stages, endless, daily and ten-round Nightmare drafts. 36 tools, relics, tool ranks and specializations, achievements and earned cosmetics form progression. Hero traits include armor, flight, stealth, healing, engineering and bosses. Daily wins can be replay-verified before score submission. Sources include `game-portfolio/games/20-dreadkeep/src/rules.ts`, `game-portfolio/games/20-dreadkeep/src/content.ts`, `game-portfolio/games/20-dreadkeep/src/replay.ts`, `game-portfolio/games/20-dreadkeep/GAME-DESIGN.md`.

## Implementation and presentation

TypeScript/Vite uses PixiJS 8.23.0 in `game-portfolio/games/20-dreadkeep/src/keep-view.ts` for a cutaway renderer, preferring WebGL with a Canvas fallback for temporary iOS context refusal. `game-portfolio/games/20-dreadkeep/src/main.ts` provides requestAnimationFrame updates and pointer interaction. Deterministic core state is in `game-portfolio/games/20-dreadkeep/src/kernel.ts`, with replay in `game-portfolio/games/20-dreadkeep/src/replay.ts` and local progress/appearance in `game-portfolio/games/20-dreadkeep/src/wardrobe.ts`. `game-portfolio/games/20-dreadkeep/src/platform.ts` supplies localStorage, Web Audio and PWA registration. The aggregate `game-portfolio/arcade/worker.ts` routes scorebook requests to the handler in `game-portfolio/games/20-dreadkeep/functions/api/leaderboard.ts`. Art and music are generated locally. Sources include `game-portfolio/games/20-dreadkeep/src/keep-view.ts`, `game-portfolio/games/20-dreadkeep/src/main.ts`, `game-portfolio/games/20-dreadkeep/src/kernel.ts`, `game-portfolio/games/20-dreadkeep/functions/api/leaderboard.ts`, `game-portfolio/games/20-dreadkeep/package.json`.

Destroy the final party to win. A carrier escaping through the entrance loses the stage. Stopping the first carrier restores the captive. Stopping a second carrier breaks the last binding and also loses the stage. The frame loop caps elapsed time at 0.12 s and consumes 0.1 s simulation steps. The UI refreshes about every 0.35 s and the run saves about every three seconds during a wave. Pixi draws floors, heroes and tools with Graphics in Containers, with DPR capped at two. The fixed cutaway, floor tabs, fear, party count, gears and gate status have to convey several simultaneous events. `game-portfolio/games/20-dreadkeep/src/main.ts`, `game-portfolio/games/20-dreadkeep/src/rules.ts`, `game-portfolio/games/20-dreadkeep/src/keep-view.ts`.

## Runtime observation

Starting the wave replaced the preview of three Couriers and three Squires with counters showing zero defeated and zero of six arrived. Both browsers used WebGL2. The four-floor opening and tool choices were visible while the rescue party was still at the gate. This opening action registered in Chromium and WebKit, and both served the game document from its service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Assessment and decision

Retain and improve the TypeScript/Vite/PixiJS stack. Pixi is actively used for the game’s core cutaway and includes a crucial Canvas fallback, so a migration would risk browser compatibility and deterministic visual synchronization. Generated art/audio and the dense simultaneous combat display are the principal presentation limitations. The highest risks are renderer load on low-end phones and preserving replay validity across rules and UI changes. Complexity is **Very High** due to the 90-stage simulation, varied arsenal, four modes, deterministic score verification and optional KV service. Phaser could reproduce the cutaway, but would require matching the current strict-CSP rendering path, floor coordinates and replay feedback while the optional scorebook verifies the same actions.

**Static footprint.** The built game contains 22 files totaling 691.7 KiB. Its application JavaScript accounts for 643.7 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
