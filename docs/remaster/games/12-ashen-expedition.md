# Ashen Expedition

**Browser entry** `game-portfolio/games/12-ashen-expedition/index.html` → `game-portfolio/games/12-ashen-expedition/src/main.ts`.

## Identity and baseline

`12-ashen-expedition` is a portrait, turn-based dungeon crawler. `game-portfolio/games/12-ashen-expedition/src/main.ts` begins a run across 25 generated floors, five biomes and five guardians. Tap-to-move/attack and action buttons progress legal turns. Lantern sight, hunger, light, item identification, six inventory slots, equipment slots, talents, ranged enemy telegraphs, locks and shrines shape route choices. Four classes, 48 item recipes, 20 enemy behavior recipes, campaign seed replay, daily Seeker runs, Famine/Blackout oaths and a journal provide replay and progression. Death is caused by combat, starvation, darkness or ailments. Sources include `game-portfolio/games/12-ashen-expedition/src/rules.ts`, `game-portfolio/games/12-ashen-expedition/src/main.ts`, `game-portfolio/games/12-ashen-expedition/GAME-DESIGN.md`.

## Implementation and presentation

The game is TypeScript/Vite with deterministic rules in `game-portfolio/games/12-ashen-expedition/src/rules.ts` and an `@nullbound/core` EngineHost adapter in `game-portfolio/games/12-ashen-expedition/src/sim/kernel.ts`. `game-portfolio/games/12-ashen-expedition/src/dungeon-view.ts` paints a DPR-aware Canvas 2D tile dungeon and pointerdown target preview, while HTML/CSS creates the inventory, map controls and status interface. It is action-turn driven, with only UI/audio timers rather than a simulation frame loop. `game-portfolio/games/12-ashen-expedition/src/platform.ts` supplies localStorage save/load, Web Audio synthesis and production service-worker registration. Art is locally drawn canvas geometry with no image, model, texture or music files beyond PWA icons. Sources include `game-portfolio/games/12-ashen-expedition/src/dungeon-view.ts`, `game-portfolio/games/12-ashen-expedition/src/platform.ts`, `game-portfolio/games/12-ashen-expedition/package.json`, `game-portfolio/games/12-ashen-expedition/public/manifest.webmanifest`.

Move into or attack a neighbouring tile using the touch pad, the board or the keyboard. Every fifth floor has a guardian. Descend from the stairs after defeating the guardian on floor 25 to finish. A floor uses 40 logical pixels per cell and multiplies the backing dimensions by DPR capped at three. Fog and target preview use that same fixed grid. Triangle-wave cues accompany legal actions. Showing damage, a newly visible enemy and a resource cost at once makes their order difficult to read in the small lit area. `game-portfolio/games/12-ashen-expedition/src/rules.ts`, `game-portfolio/games/12-ashen-expedition/src/dungeon-view.ts`, `game-portfolio/games/12-ashen-expedition/src/main.ts`.

## Runtime observation

The Vanguard’s first move advanced one turn. In Chromium it triggered a needle trap for two damage, leaving 42/44 HP. The lit area occupied a small part of the dungeon above directional controls and a three-item satchel. This opening action registered in Chromium and WebKit, and both served the game document from its service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Assessment and decision

The rules and deterministic test surface are unusually mature, while canvas tiles, CSS panels and synthesized sound still limit atmosphere, animation, light treatment and enemy readability. Full rerendering is modest for a small turn grid. Retain and improve the existing TypeScript/Vite/Canvas stack. Phaser provides no demonstrated advantage over the current turn-grid renderer. Complexity is **High** because presentation upgrades must preserve extensive systemic content and deterministic behavior. A remaster can animate the transition between two revealed floor states in Canvas while leaving turn and visibility calculations intact.

**Static footprint.** The built game contains 12 files totaling 96.0 KiB. Its application JavaScript accounts for 62.8 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
