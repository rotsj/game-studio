# Velvet Vault

**Registered ID** `25-velvet-vault`. Turn-based dice heist, seen as a contract desk with a five-die tray.

**Source and entry** `game-portfolio/games/25-velvet-vault/index.html` loads `game-portfolio/games/25-velvet-vault/src/main.ts`. The arcade serves this game at `/games/velvet-vault/`.

## Gameplay baseline from source

Choose one of three contracts. A cash-in requires a minimum total and one specified pattern (pair, four distinct, three even, two low, two high or any faces). Lock individual dice and recast the others, or cash in immediately. The opening 2/2/3/4/5 hand already satisfies the first Gallery pair. All-locked cannot consume a roll. Success advances one vault, cools heat and builds a reward multiplier up to 4× plus an unused-recast bonus. A miss changes the offer, resets the chain and raises heat. Ten heat ends the case. `game-portfolio/games/25-velvet-vault/src/rules.ts`, `game-portfolio/games/25-velvet-vault/src/main.ts`.

The twelve-vault case has three four-vault districts. The second charges heat for rolls and the third also raises totals. Buy support tools with score at the fence. Two slots limit combinations of extra recast, pattern bypass, heat reduction and lower target. The collection tracks 48 treasures, unlocking starting tools at 12, 24 and 36 unique recoveries. Daily uses a date-derived seed without starting tools, Endless continues past twelve, and the ledger retains career progress. `game-portfolio/games/25-velvet-vault/src/rules.ts`, `game-portfolio/games/25-velvet-vault/src/session.ts`, `game-portfolio/games/25-velvet-vault/src/sim/kernel.ts`.

## Implementation and presentation from source

Plain TypeScript/Vite, DOM controls and inline SVG. A validated local run and separate host checkpoint preserve locks, rolls and offers. The career ledger and settings use separate keys. A click dispatches a discrete transition and rebuilds the view. Pointer-down adds immediate pressed styling and previews relevant controls, with cleanup on release, leave or cancel. There is no physics or real-time simulation. `game-portfolio/games/25-velvet-vault/src/main.ts`, `game-portfolio/games/25-velvet-vault/src/session.ts`, `game-portfolio/games/25-velvet-vault/src/platform.ts`.

Dark green and brass frame the safe dial, cream dice, red laser heat and contract-family emblems. Pips and vault artwork come from SVG functions. CSS pulses the invitation, sizes the square dice and compresses the desk on short screens. The face remains fixed on the current contract, with a five-die strip, heat, recasts, chain and payout together. Independent synthesized music and SFX include pitched lock and cash cues. `game-portfolio/games/25-velvet-vault/src/art.ts`, `game-portfolio/games/25-velvet-vault/src/main.ts`, `game-portfolio/games/25-velvet-vault/src/style.css`, `game-portfolio/games/25-velvet-vault/src/platform.ts`.

## Runtime observation

Tapping the first die changed just its lock flag in both browsers. A gold die stood apart from the four cream dice, the tray read 1/5 locked, and the Velvet Frame contract still showed its matching pair and cash-in value. This action spent no recast. Chromium and WebKit each reopened the game document from its scoped service worker offline. The opening interaction follows `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment

The numeric preview usefully gives a reason to commit or recast. The bold cash button is easier to distinguish than the small indicators separating already held dice from the remaining recasts. Replacing the complete shell and rebinding handlers on each lock can interrupt focus or a CSS transition, even though the simulation is cheap. Device focus continuity and consecutive-roll animation were not measured. `game-portfolio/games/25-velvet-vault/src/main.ts`, `game-portfolio/games/25-velvet-vault/src/style.css`.

## Technology decision

**Retain and improve the existing stack · Low.** Five dice and three offers fit browser layout, native buttons and SVG. React could express the desk as components but would replace a small interaction surface without improving the rules or achievable die animation. Preserve exact previews, seeded next rolls and the career ledger. The current game needs only local static resources.

**Static footprint.** The built game contains 12 files totaling 76.4 KiB. Its application JavaScript accounts for 39.7 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
