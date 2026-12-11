# Kilnkeeper

## Identity and baseline

- **Registered ID and entry** `02-kilnkeeper`, `game-portfolio/games/02-kilnkeeper`, `game-portfolio/games/02-kilnkeeper/index.html` → `game-portfolio/games/02-kilnkeeper/src/main.ts` mounting `game-portfolio/games/02-kilnkeeper/src/App.svelte`.
- **Genre and perspective** Portrait, UI-driven pottery firing and batch-management puzzle.
- **Loop and controls** Select one to three vessels, stoke or vent heat, and fire. Exact heat awards 3 renown, near heat 2, larger misses crack vessels. Matching batches give synergy only if all survive. Pointer holds preview vessel batches and heat changes, then fire commits an action (`game-portfolio/games/02-kilnkeeper/GAME-DESIGN.md`, `game-portfolio/games/02-kilnkeeper/src/App.svelte`).
- **Objectives and progression** Twelve authored commissions across three chapters require a renown target before move or viable-vessel exhaustion. Perfect chains, seals, replayable unlocks, retry and settings are implemented. Valid v5 state stores profile, records and preferences locally with an in-memory fallback.

## Implementation and presentation

Svelte 5 is active, backed by TypeScript 6 and Vite 8. `@nullbound/core` is actively used via the `EngineHost` adapter in `game-portfolio/games/02-kilnkeeper/src/sim/index.ts`. Pure commissions/rules are in `game-portfolio/games/02-kilnkeeper/src/sim/rules.ts`. `game-portfolio/games/02-kilnkeeper/src/App.svelte` carries the interactive presentation. Procedural art is in `game-portfolio/games/02-kilnkeeper/src/art.ts`, platform code provides generated audio, storage and service-worker registration. PWA icons and manifest are the only packaged static art assets. Responsive CSS and pointer events make this a phone-oriented interface, with keyboard-friendly native controls.

The kiln, vessels, glow, shadow, tilt, heat cues and predicted risk are CSS/SVG-oriented presentation, reinforced by synthesized fire feedback. The visual hierarchy is unusually complete for a UI game, although fixed vector treatments and no recorded music/foley restrict craft texture.

Firing advances the commission by one discrete action. Pot selection and held heat previews leave the shelf available for inspection before commitment. The face-on shelf scales in CSS. The firing cue climbs one semitone per perfect result, and sparse room tones are opt-in. The small glaze glyph must communicate both vessel identity and heat risk. `game-portfolio/games/02-kilnkeeper/src/App.svelte`, `game-portfolio/games/02-kilnkeeper/src/platform.ts`.

## Runtime observation

Selecting the first two Amber pots and firing moved the commission from turn zero to one. The shelf dimmed the spent pots and showed Perfect pair +9, renown 9/19, heat four and four actions left. The batch selection reset to zero. The opening action registered in Chromium and WebKit. Each reopened the game document from its scoped service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment and recommendation

**Assessment.** The finite rules, validation, touch preview and authored progression give a clear functional baseline. Rendering, state orchestration and many view concerns reside in one large Svelte component, making presentation revisions harder to isolate. Visual animation remains DOM/CSS-bound, and dense transitions may need device profiling.

**Recommendation** Retain and improve within Svelte, TypeScript and Vite. The proposed React profile offers no clear capability advantage and creates a component rewrite plus save risk. Keep the rules host, develop the commissioned-art, animation and sound treatment in the current stack. **Relative complexity** Medium. **Migration risks** v5 saves and precise batch/heat behavior.

**Evidence paths** `game-portfolio/games/02-kilnkeeper/GAME-DESIGN.md`, `game-portfolio/games/02-kilnkeeper/src/App.svelte`, `game-portfolio/games/02-kilnkeeper/src/sim/index.ts`, `game-portfolio/games/02-kilnkeeper/src/sim/rules.ts`, `game-portfolio/games/02-kilnkeeper/src/art.ts`, `game-portfolio/games/02-kilnkeeper/src/platform.ts`, `game-portfolio/games/02-kilnkeeper/package.json`.

**Static footprint.** The built game contains 12 files totaling 281.0 KiB. Its application JavaScript accounts for 95.1 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
