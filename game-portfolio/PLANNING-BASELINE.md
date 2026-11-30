# Ten small worlds

Portfolio plan established 2026-11-30, before game implementation. The source requirements are in `../SPEC.md`. This is an epic: ten independent product workstreams, with shared development tooling only. Games have no shared runtime imports or required launcher.

## Production order and acceptance gate

1. Define all ten concepts and their content boundaries (this document).
2. Produce each independent application: deterministic rules where useful, original art, complete flows, audio, saves, lifecycle, offline caching and local deployment configuration.
3. Verify each game's rules and production build, then exercise touch and navigation in Chromium and WebKit. Inspect captured screens and fix observed defects.
4. Audit the portfolio, repeat relevant checks after fixes, and record remaining limitations in `QUALITY-REPORT.md`.

Ownership can run in parallel because game directories are isolated. Cross-cutting tooling is owned by the main agent. A successful build alone never completes a game. Physical iPhone verification and deployment are separate evidence categories.

## 01 — Tideglass

- **Genre / world:** spatial route puzzle; an engraved nautical chart of a drowned archipelago.
- **Hook / loop:** rotate tidal channels to carry a pulse from the source buoy to a lighthouse. Preview connectivity, choose where to spend a finite turn allowance, then release the tide. Branches and reefs make blindly joining adjacent tiles insufficient.
- **Art / input:** ink navy, sea-glass green, chalk and vermilion; bespoke SVG chart, contour lines and lighthouse symbols. Direct taps rotate tiles; a bottom lever releases water.
- **Stack:** TypeScript + SVG, native DOM overlays. Resolution-independent lines and discrete updates suit a low-power, readable puzzle better than a continuous game engine.
- **Content:** 24 seeded charts in four six-chart regions, including elbows, straight canals, locked channels and decoys. Every chart constructed around a known solution.
- **Progression / replay:** sequential regions, best remaining-turn records and three-star mastery; replay unlocked charts and a deterministic daily chart.
- **Performance:** redraw on action, animate only the released pulse; no idle simulation.
- **Acceptance:** generation solvability over at least 100 seeds; rotation/connectivity and win/loss tests; all campaign charts traversable; saves, replay, tutorial, settings, PWA and touch flows verified.

## 02 — Kilnkeeper

- **Genre / world:** turn-based artisan management; a hillside ceramic workshop across changing seasons.
- **Hook / loop:** balance clay, fuel, glaze and heat, select commissions and firing recipes, then risk the kiln to earn reputation. Time and material costs force specialization rather than endless accumulation.
- **Art / input:** terracotta, soot, bone, cobalt decoration; illustrated pottery silhouettes and kiln cross section. Tap workbench actions and recipe controls.
- **Stack:** Svelte 5 + DOM/CSS. Reactive economic state, accessible controls and an illustrated workbench need no game loop.
- **Content:** 12 commissions across three seasons, multiple recipes and firing choices, weather modifiers and workshop upgrades.
- **Progression / replay:** reputation unlocks commissions and equipment; seasonal campaign success/failure, score records and alternate strategies.
- **Performance:** event-driven state changes, bounded particle bursts.
- **Acceptance:** economic conservation, legal transactions, achievable season targets, failure/restart, save migration and complete campaign simulation.

## 03 — Rookwake

- **Genre / world:** turn-based tactical rescue; a storm-struck maritime fortress.
- **Hook / loop:** move a rescue rook on a compact board, push threats and escort stranded lanterns to exits before the storm advances. Telegraphs make each turn a planning problem.
- **Art / input:** severe charcoal, rescue orange and ivory; architectural cutaway tiles and stencil lettering. Tap a destination or ability, with explicit end-turn control.
- **Stack:** Phaser + TypeScript scene lifecycle and tile rendering; deterministic independent rules engine. Phaser owns board transitions and visual feedback, not the authoritative rules.
- **Content:** 12 authored/seeded missions, three hazard/enemy patterns, extraction objectives, escalating storms and limited-use rescue tools.
- **Progression / replay:** mission unlocks, saved medals, optional perfect-rescue goals and tactical loadout decisions.
- **Performance:** capped DPR, render and scene suspension when hidden; small scene graph.
- **Acceptance:** legal movement, telegraph resolution, evacuation, losses and solvable missions; direct touch play, pause and resume.

## 04 — Bramble Atlas

- **Genre / world:** expedition deck builder; a living botanical atlas.
- **Hook / loop:** spend cards as both travel tools and combat resources. Route choices alter the deck; reaching the herbarium with specimens is more valuable than winning every encounter.
- **Art / input:** botanical engraving, forest ink, faded paper and berry pigment; hand-designed plant glyphs and cards. Tap cards then their contextual targets.
- **Stack:** React + TypeScript reducer and DOM/CSS card layout. Explicit action/state transitions make card effects and persistent expeditions auditable.
- **Content:** 18+ card effects, three biomes, branching expedition encounters, enemies, camp choices and a final guardian.
- **Progression / replay:** unlockable starter styles, specimen collection and seeded runs with deck rewards.
- **Performance:** event-driven reducer; transitions rather than perpetual animation.
- **Acceptance:** energy and card conservation, deck reshuffles, encounter/victory/failure rules, playable seeds, saved mid-expedition continuation.

## 05 — Countercurrent

- **Genre / world:** 3D precision river racing; wind-carved sandstone canals.
- **Hook / loop:** steer a hydrofoil through alternating current bands and numbered gates. Speed is earned by reading current direction and preserving the hull, not by holding an accelerator.
- **Art / input:** low-poly warm cliffs, celadon water, orange hull and enormous course markers. Drag horizontally in a dedicated thumb zone; optional large left/right controls.
- **Stack:** Three.js + TypeScript, WebGL renderer, fixed-step course simulation. Perspective contributes materially to judging approaching gates and river curvature.
- **Content:** six courses, three current patterns, gates, obstacles, time targets and hull failure.
- **Progression / replay:** course unlocks, bronze/silver/gold times, personal bests and seeded daily river.
- **Performance:** pooled low-poly geometry, capped DPR, no expensive postprocessing; low-quality setting and suspended rendering while paused.
- **Acceptance:** deterministic course simulation, collision/gates/finish, attainable course targets, input cancellation and no background distance advance.

## 06 — Bellwether

- **Genre / world:** rhythm and memory; a suspended mechanical bell garden.
- **Hook / loop:** listen and see a short bell phrase, then weave it back on three resonant pads. New phrases introduce rests and alternating hands; accurate timing grows the garden.
- **Art / input:** midnight ink, antique brass, cream score marks; custom Canvas 2D pendulums and notation. Three generous bottom touch pads, with visual beats usable without audio.
- **Stack:** Canvas 2D + TypeScript + Web Audio scheduling. A small immediate-mode scene and timestamp-based judgment avoid engine overhead.
- **Content:** 12 original phrases in four movements, three tempo tiers, an optional practice mode and generated daily phrase.
- **Progression / replay:** accuracy medals, combo records and unlocked movements; failure from missed phrase targets, retry without grinding.
- **Performance:** DPR cap, timestamp-based bounded simulation, no clock advance while paused.
- **Acceptance:** timing window boundaries, misses, scoring, suspend/resume, generated pattern validity and full movement completion tests.

## 07 — Mothline

- **Genre / world:** light-routing tower defense; a nocturnal paper conservatory.
- **Hook / loop:** position lamps that both attack and influence moth routes. Spending limited energy on light changes the threat path, so strength and geometry compete.
- **Art / input:** parchment moth wings against dark olive glass, amber pools of light; textured vector forms. Tap sockets, choose lamp type, then release a wave.
- **Stack:** PixiJS + TypeScript, WebGL-preferred sprite/graphics scene and a deterministic wave simulation.
- **Content:** eight gardens, several lamp types and upgrades, three moth archetypes and multi-wave finales.
- **Progression / replay:** garden unlocks, survival medals, alternate lamp arrangements and energy economy.
- **Performance:** pooled agents, bounded particles and paused ticker when inactive; low-quality option.
- **Acceptance:** route validity, damage/economy, every garden winnable under tested strategy, defeat and retry, touch targeting and lifecycle.

## 08 — Cairnfall

- **Genre / world:** physical balance puzzle; rain-polished stones in a misty mountain sanctuary.
- **Hook / loop:** aim and release asymmetrical stones onto a narrow plinth; the next stone's mass and the coming gust are visible. Settle a stable cairn rather than simply reach a height.
- **Art / input:** Japanese ink, slate, ochre and fog; stone contours and rippled water. Drag a stone to aim, release to drop; rotate before release.
- **Stack:** Matter.js physics + bespoke Canvas 2D rendering, fixed timestep. Real contact, friction and torque are fundamental to the puzzle.
- **Content:** 12 trials with differing plinths, stone sets, wind and target heights; endless mastery mode.
- **Progression / replay:** trial medals, unlocked stones/trials, highest stable cairn and best efficiency.
- **Performance:** bounded rigid bodies, sleeping physics, clamped catch-up and paused runner.
- **Acceptance:** stone release bounds, stability, win/loss, reachable trial solutions, lifecycle and save restoration without explosive physics.

## 09 — The Ninth Seal

- **Genre / world:** investigative deduction; a 1920s postal archive where letters arrive before they are written.
- **Hook / loop:** inspect correspondence, collect contradictory facts, then connect three pieces of evidence to an explanation. Limited wrong conclusions make inference meaningful without a real-time timer.
- **Art / input:** oxblood, newsprint, black ink and blue pencil; editorial folios, stamps and original document illustrations. Tap evidence, compare two records and submit a deduction.
- **Stack:** Vue 3 + TypeScript + semantic DOM. Authored documents and relational notebook state suit Vue's declarative views; no continuous renderer.
- **Content:** six connected cases, at least 24 authored clues, six distinct deductions and a final synthesis with alternate ending grades.
- **Progression / replay:** case unlocks, notebook persistence, hint cost, accuracy grades and replay of individual cases.
- **Performance:** static document illustrations and event-driven updates.
- **Acceptance:** every deduction has sufficient discoverable evidence, correct and incorrect submissions, case progression, final ending, save corruption and touch inspection.

## 10 — Foldgarden

- **Genre / world:** 3D spatial restoration puzzle; a folded stone garden suspended above an empty sea.
- **Hook / loop:** rotate hinged terraces to connect a walking seed to dormant trees. Each quarter turn changes elevation and adjacency; inspect the diorama from four viewpoints before committing.
- **Art / input:** chalk stone, persimmon foliage and pale jade, orthographic architectural diorama. Tap terrace to rotate, bottom controls turn viewpoint and release seed.
- **Stack:** Babylon.js + TypeScript, orthographic WebGL scene and graph-based independent puzzle logic. Depth and height are readable parts of route planning.
- **Content:** 18 gardens in three chapters with locked terraces, branch paths and limited rotations.
- **Progression / replay:** restored-tree collection, move medals, selectable cleared gardens and daily seeded arrangements.
- **Performance:** small mesh count, shared materials within game, capped hardware scaling and explicit rendering suspension.
- **Acceptance:** graph traversal and quarter-turn rules, solvability across generated gardens, success/failure, camera touch controls, safe disposal and save recovery.

## Diversity review

Ten primary stacks: SVG, Svelte, Phaser, React, Three.js, Canvas 2D/Web Audio, PixiJS, Matter.js, Vue and Babylon.js. These choices change rendering, simulation or state architecture. All use TypeScript and Vite as development tooling; neither centralizes gameplay. SVG and DOM games work without WebGL. The two 3D games use different spatial mechanics, viewpoints and engines. Tideglass and Foldgarden share the broad puzzle category but differ in geometry, input, rendering and world; both need independent content review to prevent convergence.

Pacing ranges from sub-minute rhythm phrases to multi-session campaigns. There is no monetization, account requirement, telemetry or runtime CDN. Original procedural/vector artwork and Web Audio compositions avoid third-party asset licensing uncertainty. Native system font stacks are intentional, offline and selected independently.

## Runtime and deployment decisions

Use current stable packages resolved from npm on 2026-11-30 and commit individual lockfiles. Prefer WebGL over WebGPU for the accelerated games; test actual WebKit behavior rather than assuming API availability proves iPhone compatibility. Build outputs are static, independently cached and deployed through Wrangler Pages. Builds generate content-hashed precache manifests. Waiting workers activate only after all old clients close, so no active game reload is forced. Save schemas are versioned and never tied to cache deletion.

References: [Three.js installation](https://threejs.org/manual/en/installation.html), [PixiJS application](https://pixijs.com/8.x/guides/components/application), [Cloudflare Pages CLI](https://developers.cloudflare.com/workers/wrangler/commands/pages/), [Pages configuration](https://developers.cloudflare.com/pages/functions/wrangler-configuration/). Browser emulation is not physical-device verification.
