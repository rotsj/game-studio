# Vellum Oath

**Registered ID** `23-vellum-oath`. Turn-based deckbuilder viewed as a writing desk, facing a rival portrait.

**Source and entry** `game-portfolio/games/23-vellum-oath/index.html` loads `game-portfolio/games/23-vellum-oath/src/main.tsx`. The arcade serves this game at `/games/vellum-oath/`.

## Gameplay baseline from source

Choose a school, draw clauses, read the rival’s Opening/Counter/Verdict intentions and spend ink on cards. Drag toward the writing or seal zone, or select a card and use its action button. Write for the immediate effect or occupy one of two law slots for three beats (four when upgraded). Breaking a law deals piercing damage, can refund ink and adds debt to the next enemy strike. Ending a beat resolves the enemy, conditions, laws and next hand. Empty rival health wins the duel, empty player health ends the run. `game-portfolio/games/23-vellum-oath/src/main.tsx`, `game-portfolio/games/23-vellum-oath/src/rules.ts`.

Four schools share 18 clause patterns with school variations. Eight houses × six encounters provide 48 campaign duels, house rules and chapter starts. Revise by adding, upgrading or removing a card or resting, then choose the next route’s risk/reward. Medals, discoveries and up to eight ascensions persist. Daily and seeded expeditions run to twelve duels. Endless cycles houses at increasing strength. `game-portfolio/games/23-vellum-oath/src/content.ts`, `game-portfolio/games/23-vellum-oath/src/rules.ts`.

## Implementation and presentation from source

React/React DOM 19.3.1, TypeScript/Vite and the Nullbound host update on player actions. Drag feedback uses React pointer state, vertical drop zones and CSS transforms. No combat physics, simulation RAF or movable camera is required. The local versioned save includes run, career, settings and a checkpoint. The seeded deck order affects draws, offers and recovery. `game-portfolio/games/23-vellum-oath/package.json`, `game-portfolio/games/23-vellum-oath/src/main.tsx`, `game-portfolio/games/23-vellum-oath/src/sim/kernel.ts`, `game-portfolio/games/23-vellum-oath/src/platform.ts`.

CSS crops eight illustrated rivals from one 4 × 2 WebP atlas. A blue drafting grid, rule lines, school sigils, law slots, projected effects and a horizontal hand organize the duel. The atlas supplies painted lighting. CSS supplies card lift and motion, with safe-area and dynamic viewport sizing. Written, sealed, broken and end-beat actions trigger different triangle-tone cues against synthesized chamber music. `game-portfolio/games/23-vellum-oath/public/oath-houses.webp`, `game-portfolio/games/23-vellum-oath/ASSETS.md`, `game-portfolio/games/23-vellum-oath/src/style.css`, `game-portfolio/games/23-vellum-oath/src/main.tsx`, `game-portfolio/games/23-vellum-oath/src/platform.ts`.

## Runtime observation

Sealing the selected card filled one empty law slot with three charges in both browsers. Chromium drew Ash Stroke and showed three beats on the law with one ink remaining. WebKit’s opening hand produced a different law. On the portrait screen a tall area separates the Toll Keeper and its three intentions from the much smaller hand. Chromium and WebKit each reopened the game document from its scoped service worker offline. The opening interaction follows `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment

The illustrations distinguish houses, but camera and framing hold steady as the player alternates between small card text and several simultaneous enemy intentions. Dragging calls a React state setter for each pointer move in the same App that renders the desk, hand and many conditional screens. Render cost under a full hand and finger occlusion of the two drop zones are risks. Tap alternatives are already available. `game-portfolio/games/23-vellum-oath/src/main.tsx`, `game-portfolio/games/23-vellum-oath/src/style.css`.

## Technology decision

**Refactor within the existing React stack · High.** The proposed UI profile already runs here. Separating card-motion updates from the rest of the desk can improve responsiveness while preserving the readable DOM, atlas and keyboard-operable actions. Switching to Phaser or Babylon would require reconstructing text, focus and sizing and would leave the duel rules unchanged. Preserve seeded offers, upgraded charges and active deck order across offline reloads.

**Static footprint.** The built game contains 13 files totaling 877.2 KiB. Its application JavaScript accounts for 268.9 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
