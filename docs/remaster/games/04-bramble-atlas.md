# Bramble Atlas

## Identity and baseline

- **Registered ID and entry** `04-bramble-atlas`, `game-portfolio/games/04-bramble-atlas`, `game-portfolio/games/04-bramble-atlas/index.html` → `game-portfolio/games/04-bramble-atlas/src/main.tsx`. `game-portfolio/games/04-bramble-atlas/src/art.tsx` is an art module.
- **Genre and perspective** Portrait deck-building combat game presented as a field journal.
- **Loop and mechanics** Draw and play Trail, Thorn and Seed cards against an encounter. Three different families create a Bloom for damage, guard and light. Guardian-specific rules, dusk turns, card-order previews, route rewards and a between-trail risk choice shape each run (`game-portfolio/games/04-bramble-atlas/GAME-DESIGN.md`, `game-portfolio/games/04-bramble-atlas/src/rules.ts`).
- **Failure, progression and controls** Reaching zero spirit ends an encounter. Ending a turn at the dusk limit with a living foe also loses the run. Retry restores its deterministic checkpoint. Thirty cards, three folios, four biomes and four guardian rules form a twelve-trail volume. Press holds project outcome, release plays and sliding away cancels. v5 saves active run, settings and records locally.

## Implementation and presentation

React 19 and React DOM are active beside TypeScript 7/Vite 8. `@nullbound/core` actively wraps the pure rules in an `EngineHost` in `game-portfolio/games/04-bramble-atlas/src/rules.ts`, and `game-portfolio/games/04-bramble-atlas/src/main.tsx` creates that host. React renders the journal UI while `game-portfolio/games/04-bramble-atlas/src/art.tsx` supplies procedural art. Local platform facilities cover save, Web Audio and service worker. PWA icons are in `game-portfolio/games/04-bramble-atlas/public`. No external illustrated card or audio asset library is present.

Cards lift/tilt on touch, sockets forecast the weave and the field-journal palette differentiates families. This is a coherent presentation, although its visual vocabulary is assembled procedurally from application UI and CSS, with constrained animation and audio breadth.

The journal keeps the encounter face-on. React updates the card hand and numerical forecast on discrete actions. CSS handles card lift and transforms. The flat illustrated enemy and paper framing supply the lighting cues, alongside a generated triangle-wave phrase. A finger over the hand can obscure the projected consequence while the foe’s response is displayed higher on the page. `game-portfolio/games/04-bramble-atlas/src/main.tsx`, `game-portfolio/games/04-bramble-atlas/src/art.tsx`, `game-portfolio/games/04-bramble-atlas/src/style.css`.

## Runtime observation

Playing the opening trail card changed the saved hand. The Root Howler portrait and incoming attack occupied the upper encounter area, with the selectable hand in a narrow strip below it. The HUD showed four turns to dusk. The opening action registered in Chromium and WebKit. Each reopened the game document from its scoped service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment and recommendation

**Assessment.** The breadth of combat conditions and validated checkpointing support production refinement. React fits frequent stateful card/UI changes, although a monolithic screen layer can make animation coupling and profiling harder. Large card/presentation expansions could increase DOM churn.

**Recommendation** Retain and improve within React, TypeScript and Vite. The stated UI-driven profile already matches the active stack. Focus remaster work on art direction, transitions and audio inside it. **Relative complexity** High. **Migration risks** v5 active-run compatibility, deterministic seeds and guardian/card invariants.

**Evidence paths** `game-portfolio/games/04-bramble-atlas/GAME-DESIGN.md`, `game-portfolio/games/04-bramble-atlas/src/main.tsx`, `game-portfolio/games/04-bramble-atlas/src/rules.ts`, `game-portfolio/games/04-bramble-atlas/src/art.tsx`, `game-portfolio/games/04-bramble-atlas/src/save.ts`, `game-portfolio/games/04-bramble-atlas/src/platform.ts`, `game-portfolio/games/04-bramble-atlas/package.json`.

**Static footprint.** The built game contains 12 files totaling 642.7 KiB. Its application JavaScript accounts for 262.2 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
