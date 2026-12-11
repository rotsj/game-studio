# Ember Choir

**Registered ID** `26-ember-choir`. Turn-based colour-chain puzzle viewed straight onto a 6 × 7 choir board.

**Source and entry** `game-portfolio/games/26-ember-choir/index.html` loads `game-portfolio/games/26-ember-choir/src/main.ts`. The arcade serves this game at `/games/ember-choir/`.

## Gameplay baseline from source

Tap or trace orthogonally adjacent cells of one hue, using wilds as connectors. A chain needs at least two unique cells. Backtrack or undo before committing. A commit resolves cells, refills from the seeded stream and spends one turn. Verse objectives include layered seals, armor, rescues, embers, a colour-changing boss and switches. Three-cell commitments matter for armor and rescues. Running out of turns or reaching pressure 12 loses the verse. Longer chains fill resonance, with a surge at three granting an extra turn. `game-portfolio/games/26-ember-choir/src/rules.ts`, `game-portfolio/games/26-ember-choir/src/sim/kernel.ts`, `game-portfolio/games/26-ember-choir/src/main.ts`.

There are 72 verses, twelve per family, with changing targets, health and budgets. Career records best turns, crowns and unlocks. Chorister rewards long chains, Spark helps pressure, Candle adds turns and Ward weakens seals. Three slots constrain four relics, with unlocks after 12/24/36 distinct wins. The four-verse UTC Daily Refrain records turns independently. Endless Vigil rotates verses, reduces the budget with streak and resets on failure. `game-portfolio/games/26-ember-choir/src/session.ts`, `game-portfolio/games/26-ember-choir/src/sim/kernel.ts`, `game-portfolio/games/26-ember-choir/src/rules.ts`.

## Implementation and presentation from source

TypeScript/Vite and a Nullbound host advance on selection and commit. Grid neighbours and explicit cell indices determine contacts. Pointer movement locates cells under the finger. Selection can update the board overlay and dock in place, while commitment rebuilds the scene. The primary local save and serialized checkpoint include pending path, loadout, objectives and daily identity. No physics or continuous camera loop is needed. `game-portfolio/games/26-ember-choir/src/main.ts`, `game-portfolio/games/26-ember-choir/src/sim/kernel.ts`, `game-portfolio/games/26-ember-choir/src/session.ts`.

Inline SVG faces distinguish hues by silhouette as well as colour. Special cells add symbols/HP labels, the traced chain gets an SVG overlay, and a ghost hand indicates a legal opening. Square CSS buttons, a turn counter, objective and resonance pips scale with the viewport. The board has a fixed viewpoint. Glow and guide effects are CSS/SVG. Triangle-wave music, ascending selection notes and different commit/surge/win/loss chords are generated locally. `game-portfolio/games/26-ember-choir/src/main.ts`, `game-portfolio/games/26-ember-choir/src/style.css`, `game-portfolio/games/26-ember-choir/src/platform.ts`.

## Runtime observation

Touching the guided cell changed the pending chain from empty to one cell in both browsers. The board displayed one selected voice and prompted for one more. The turn counter remained at 0/18. The selected face, the seal marks and the dock prompt were visible together. The run did not commit this chain. Chromium and WebKit each reopened the game document from its scoped service worker offline. The opening interaction follows `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment

The same tile can encode colour, creature type, hit count and membership in the path. Small corner labels carry more information than the large face on later boards. Selection serializes both save representations while the pointer traverses cells. Rebuilding the grid on commit makes individual removals and refills harder to follow. These are input and animation risks specific to chains. Sustained fast-drag latency remains unmeasured. `game-portfolio/games/26-ember-choir/src/main.ts`, `game-portfolio/games/26-ember-choir/src/session.ts`.

## Technology decision

**Refactor within the existing stack · Medium.** Preserve real DOM buttons, seeded refill and the grid’s adjacency contract. Updating individual tiles and decoupling drag feedback from save writes offers a direct route to clearer chain animation. Phaser could animate sprites, but hit testing, accessible controls and checkpoint parity would have to be recreated for a 42-cell board. A static DOM/SVG build already works offline.

**Static footprint.** The built game contains 12 files totaling 83.6 KiB. Its application JavaScript accounts for 42.6 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
