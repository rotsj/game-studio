# Crown & Consequence

**Browser entry** `game-portfolio/games/14-crown-and-consequence/index.html` → `game-portfolio/games/14-crown-and-consequence/src/main.ts` → `game-portfolio/games/14-crown-and-consequence/src/App.svelte`.

## Identity and baseline

`14-crown-and-consequence` is a portrait dynasty choice narrative. `game-portfolio/games/14-crown-and-consequence/src/main.ts` mounts `game-portfolio/games/14-crown-and-consequence/src/App.svelte`. The player chooses among 120 petitions through six eras, watches four powers and finances, and carries relationships, flags, debts and delayed consequences into successor reigns. Depleted or overmighty powers can end a reign. Twelve recurring characters, 24 conditional variants, 26 delayed consequences, eight traits, 16 legacies, era revisits, daily seed and persistent-memory endless mode provide progression and modes. Sources include `game-portfolio/games/14-crown-and-consequence/src/rules.ts`, `game-portfolio/games/14-crown-and-consequence/src/content.ts`, `game-portfolio/games/14-crown-and-consequence/GAME-DESIGN.md`.

## Implementation and presentation

Svelte 5.59.2 and TypeScript/Vite provide the UI-driven stack. `game-portfolio/games/14-crown-and-consequence/src/App.svelte` implements pointer-drag decision cards and screens. `game-portfolio/games/14-crown-and-consequence/src/rules.ts` owns the deterministic consequences and `game-portfolio/games/14-crown-and-consequence/src/sim/kernel.ts` links the rule state to `@nullbound/core`. `game-portfolio/games/14-crown-and-consequence/src/art.ts` and CSS produce its local art direction. There is no continuous renderer, physics system or imported game engine. `game-portfolio/games/14-crown-and-consequence/src/platform.ts` handles localStorage, Web Audio and the production service worker. Sources include `game-portfolio/games/14-crown-and-consequence/src/App.svelte`, `game-portfolio/games/14-crown-and-consequence/src/rules.ts`, `game-portfolio/games/14-crown-and-consequence/src/platform.ts`, `game-portfolio/games/14-crown-and-consequence/package.json`.

Either tap a printed choice or drag the petition horizontally with pointer capture. Every choice advances the calendar and can queue a future effect. A faction reaching 0 or 100 ends the reign. Finishing the arcs of the sixth era settles outstanding consequences before the non-endless ending. Responsive portrait cards, resource symbols and forecast deltas sit in a fixed court view. Illustrated portraits and the drag transition provide the action, with generated triangle-wave backing. The same four small meters have to explain both the immediate choice and an older promise coming due. `game-portfolio/games/14-crown-and-consequence/src/App.svelte`, `game-portfolio/games/14-crown-and-consequence/src/rules.ts`, `game-portfolio/games/14-crown-and-consequence/src/art.ts`, `game-portfolio/games/14-crown-and-consequence/src/style.css`.

## Runtime observation

Accepting the left petition advanced the saved decision count from zero to one. The next screen read Year 2 with four faction meters above a recurring character portrait and two choices displaying projected deltas. This opening action registered in Chromium and WebKit, and both served the game document from its service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Assessment and decision

Svelte is appropriate for the authored narrative UI and responsive card gestures. The principal prototype risk is visual repetition around text-and-card presentation, and long-lived branching content makes broad rule changes risky. Retain and improve the existing Svelte/Vite stack. A React migration has no demonstrated production-quality or maintainability advantage. Complexity is **Medium**, with constrained rendering needs but high continuity requirements for delayed consequences and saved dynasties. React could reimplement the petition desk, but it would need to match the current projected choice, pointer cancellation and succession restore.

**Static footprint.** The built game contains 12 files totaling 171.7 KiB. Its application JavaScript accounts for 135.9 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
