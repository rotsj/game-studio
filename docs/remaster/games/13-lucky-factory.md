# Lucky Factory

**Browser entry** `game-portfolio/games/13-lucky-factory/index.html` → `game-portfolio/games/13-lucky-factory/src/main.ts` → `game-portfolio/games/13-lucky-factory/src/main.tsx`.

## Identity and baseline

`13-lucky-factory` is a portrait production-machine economic roguelite. `game-portfolio/games/13-lucky-factory/src/main.tsx` mounts the React entry. The player drafts parts, resolves production and pays rent over a four-shift contract cycle. Twenty contracts finish a campaign, followed by escalating endless rents. 72 parts, 40 machines, six starters and 12 charters create positional production, storage, conversion and removal decisions. Daily fixes seed, starter and charter. A contract shortfall ends the run. Sources include `game-portfolio/games/13-lucky-factory/src/sim/factory.ts`, `game-portfolio/games/13-lucky-factory/src/factory.ts`, `game-portfolio/games/13-lucky-factory/GAME-DESIGN.md`.

## Implementation and presentation

React 19.3.1 with TypeScript/Vite renders an interface-led game. Deterministic factory operations and topology live in `game-portfolio/games/13-lucky-factory/src/sim/factory.ts` and `game-portfolio/games/13-lucky-factory/src/sim/topology.ts`, backed by `@nullbound/core` through `game-portfolio/games/13-lucky-factory/src/sim/kernel.ts`. `game-portfolio/games/13-lucky-factory/src/art.ts` provides locally drawn decorative graphics, while `game-portfolio/games/13-lucky-factory/src/main.tsx` and CSS render the board, cards and effects. `game-portfolio/games/13-lucky-factory/src/factory.ts` re-exports the simulation API for existing callers. It has no real-time game loop or physics engine. `game-portfolio/games/13-lucky-factory/src/platform.ts` contains localStorage, Web Audio tones and service-worker registration. No source import identifies Phaser, Babylon, Three, Pixi, external artwork or audio. Sources include `game-portfolio/games/13-lucky-factory/src/main.tsx`, `game-portfolio/games/13-lucky-factory/src/art.ts`, `game-portfolio/games/13-lucky-factory/src/platform.ts`, `game-portfolio/games/13-lucky-factory/package.json`.

Draft from the offered parts into the bag, then run a shift. It shuffles the bag and draws up to twelve pieces. Positional effects, production order, storage and retirements determine the payout. Every fourth shift subtracts rent after that payout. Negative cash then loses. Paying the twentieth contract wins campaign or daily, and Endless can continue beyond it. The fixed factory face uses a responsive grid, SVG part art, machine slots, transaction log and generated triangle-wave accompaniment. No camera or dynamic lighting intervenes. Twelve values changing on one shift makes the cause of an individual payout hard to trace. `game-portfolio/games/13-lucky-factory/src/sim/factory.ts`, `game-portfolio/games/13-lucky-factory/src/main.tsx`, `game-portfolio/games/13-lucky-factory/src/art.ts`, `game-portfolio/games/13-lucky-factory/src/style.css`.

## Runtime observation

Taking the opening draft grew the saved bag from six to seven pieces. The factory board showed its twelve cells, the four machine sockets and the amount due. The Run Shift control was separated vertically from the drafted pieces. The capture ended before the first payout. This opening action registered in Chromium and WebKit, and both served the game document from its service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Assessment and decision

The component structure is suited to dense stateful UI, though the card-and-CSS presentation risks repetitive static screens and the custom rule surface is complex. Retain and improve the React/Vite implementation. This is a direct match for the UI-driven profile, with no migration benefit. Complexity is **High**, driven by preserving production order, 72-part interactions, contract balance and deterministic replay behavior while improving visual feedback. The main constraint is making a multi-part payout legible. React can animate a stable set of twelve sockets without changing the order in which the rules pay them.

**Static footprint.** The built game contains 12 files totaling 303.9 KiB. Its application JavaScript accounts for 265.0 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
