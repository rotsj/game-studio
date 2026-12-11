# The Ninth Seal

## Identity and baseline

- **Registered ID and entry** `09-the-ninth-seal`, `game-portfolio/games/09-the-ninth-seal`, `game-portfolio/games/09-the-ninth-seal/index.html` → Vue entry `game-portfolio/games/09-the-ninth-seal/src/main.ts`.
- **Genre and perspective** UI-driven detective deduction game, presented as a dossier binder and desk.
- **Loop and mechanics** Inspect evidence records, keep up to two open, compare their relationship, unlock and answer conclusions, then bank or wager the current stake. Correct deductions compound a capped chain, wagering doubles the next correct answer but false theories damage integrity. A zero-integrity dossier ends with authored contradiction and retry (`game-portfolio/games/09-the-ninth-seal/GAME-DESIGN.md`, `game-portfolio/games/09-the-ninth-seal/src/cases.ts`, `game-portfolio/games/09-the-ninth-seal/src/sim/cases.ts`).
- **Progression and persistence** Twelve finite dossiers contain 72 records, 36 conclusions and authored relationships. Cases unlock in order, with a save schema validating active evidence, conclusion state, campaign, score and checkpoint, then migrating legacy saves (`game-portfolio/games/09-the-ninth-seal/src/sim/index.ts`, `game-portfolio/games/09-the-ninth-seal/src/platform.ts`).

## Implementation and presentation

Vue 3.5, TypeScript 7, Vite 8, DOM/SVG/CSS and procedural art are active. `game-portfolio/games/09-the-ninth-seal/src/main.ts` imports and mounts Vue via `createApp`, using `ref`, `computed` and `onMounted` for the dossier interface. `@nullbound/core` is actively used in `game-portfolio/games/09-the-ninth-seal/src/sim/index.ts` for inspect, deduce, bank, wager and reopen actions. `game-portfolio/games/09-the-ninth-seal/src/art.ts` produces the dossier visuals. Local Web Audio, local storage, responsive CSS/safe areas and a production service worker live in `game-portfolio/games/09-the-ninth-seal/src/platform.ts`. No external image, video, recorded audio or network content is required after first visit.

The pinboard/binder, record lift, evidence slots, pulsing first pair and diegetic hand are targeted feedback mechanisms. Visual texture and sound are largely procedural, so nuanced illustration, authored transition work and ambient audio are limited by current assets.

Opening a record and switching the Records, Compare and Seal tabs are discrete Vue actions. The responsive face-on binder has no physical collisions or moving camera. CSS gives documents their lift and edge highlights, with generated triangle-wave music and confirmation tones. An erroneous comparison and a low-integrity wager need different feedback even though both use the same paper surface. `game-portfolio/games/09-the-ninth-seal/src/main.ts`, `game-portfolio/games/09-the-ninth-seal/src/platform.ts`, `game-portfolio/games/09-the-ninth-seal/src/style.css`.

## Runtime observation

Selecting record C changed its pressed state and expanded the Shaw diary, marking it On the Desk. Its text was readable above the other collapsed files. One of the two evidence slots was occupied. The interaction ended before a deduction was submitted. The opening action registered in Chromium and WebKit. Each reopened the game document from its scoped service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment and recommendation

**Assessment.** The authored content has explicit data and validation, which preserves exact deductive behavior. The game is most naturally a document/interface experience. Growing dossiers could raise DOM/layout complexity and content authoring remains code/data-led.

**Recommendation** Retain and improve within Vue, TypeScript and Vite. The proposed UI profile names React, but the active Vue implementation already provides the needed reactive dossier interface. **Relative complexity** High. **Migration risks** schema v6, authored conclusion gating and scoring checkpoints.

**Evidence paths** `game-portfolio/games/09-the-ninth-seal/GAME-DESIGN.md`, `game-portfolio/games/09-the-ninth-seal/src/main.ts`, `game-portfolio/games/09-the-ninth-seal/src/cases.ts`, `game-portfolio/games/09-the-ninth-seal/src/sim/index.ts`, `game-portfolio/games/09-the-ninth-seal/src/sim/cases.ts`, `game-portfolio/games/09-the-ninth-seal/src/art.ts`, `game-portfolio/games/09-the-ninth-seal/src/platform.ts`, `game-portfolio/games/09-the-ninth-seal/package.json`.

**Static footprint.** The built game contains 12 files totaling 279.7 KiB. Its application JavaScript accounts for 121.7 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
