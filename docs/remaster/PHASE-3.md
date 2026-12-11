# Small Worlds Arcade — Phase 3: Game Remaster

## Assignment

Remaster the following game:

The invoking prompt supplies the GAME_ID. Resolve this identifier against game-portfolio/games.json and use the corresponding technical assessment, production specification and game directory throughout the assignment.

Deliver a complete, playable, production-quality implementation.

This is an implementation assignment. Do not stop after analysis, planning, asset creation or a partial demonstration.

## Required context

Read:

- `docs/remaster/PRODUCTION-STANDARD.md`
- `docs/remaster/TECHNOLOGY-DECISIONS.md`
- `docs/remaster/ASSET-STRATEGY.md`
- `docs/remaster/games/<game-id>.md`
- `docs/remaster/production/<game-id>.md`
- `asset-production/manifest.json`
- The assigned game's source code, existing tests and design documentation.
- Relevant asset production tools and source recipes.

The individual production specification defines the target experience. The technical assessment and existing implementation define the gameplay preservation contract.

Do not repeat the preceding analysis phases.

## 1. Objective

Transform the assigned game from its existing presentation into a polished indie-quality browser game.

The result must demonstrate a substantial improvement in:

- Artistic identity.
- Visual composition.
- Asset quality.
- Animation.
- Gameplay readability.
- Input responsiveness.
- Audiovisual feedback.
- Sound design.
- Overall production value.

The player should experience a genuinely remastered game, not a reskinned prototype.

Preserve all existing gameplay concepts, mechanics, rules, objectives, content, modes and progression.

## 2. Implementation boundaries

Implement the target rendering technology specified in `TECHNOLOGY-DECISIONS.md`.

Preserve the existing authoritative simulation, deterministic behavior, persistence and replay contracts.

Refactor presentation, rendering, input and audio implementations wherever necessary.

Do not preserve inferior presentation code merely to minimize changes.

Keep presentation timing independent of simulation timing.

Do not modify unrelated games, arcade navigation or shared infrastructure without a demonstrated requirement. Record shared infrastructure requirements separately to avoid conflicting parallel changes.

## 3. Asset production and integration

Use the established asset production toolchain and acquisition methods.

Where representative production assets exist, inspect their quality and integrate or refine them as appropriate.

Produce the remaining assets required by the individual production specification.

Ensure:

- Consistent artistic treatment across all game content.
- Complete content-to-asset mappings.
- Appropriate animation states and variants.
- Correct geometry, pivots, alignment and transparency.
- Locally available visual and audio assets.
- Appropriate provenance and redistribution rights.
- Compatibility with offline installation.
- Compliance with the allocated asset budgets.

Do not substitute simplistic geometric placeholders for required finished artwork.

Do not treat the representative asset pack as the complete asset inventory.

Do not rely on unavailable tools, external artists or paid services.

## 4. Presentation implementation

Implement the complete individual production specification, including applicable:

- Backgrounds and environments.
- Characters, objects and gameplay assets.
- Materials, textures and lighting.
- Animation systems.
- Particles and visual effects.
- Camera behavior.
- Gameplay interface and HUD.
- Menus and transitions.
- Sound effects.
- Ambient audio.
- Music.
- Failure and success presentation.
- Reduced-motion behavior.

Every significant player action should have a deliberate, appropriate audiovisual response.

Maintain gameplay readability during the busiest supported gameplay state.

Do not use excessive effects to disguise weak artwork or poor interface composition.

## 5. Gameplay preservation

Verify that the remastered presentation preserves:

- Original gameplay mechanics and rules.
- Existing content IDs and level definitions.
- Scoring and progression.
- Random seeds and deterministic outcomes.
- Timing and simulation cadence.
- Existing input semantics.
- Save compatibility.
- Replay compatibility where applicable.
- All existing game modes.

Use the existing implementation and tests as the behavioral reference.

Do not rewrite or weaken tests merely to accommodate changed behavior.

## 6. Browser-based visual iteration

Build and execute the actual game.

Capture and inspect gameplay screenshots at:

- 320×568.
- 390×844.
- 440×956.
- 1280×720.
- 1440×900.

Inspect screenshots visually using available image-reading capabilities. If visual inspection is unavailable, state that explicitly rather than claiming inspection.

Exercise actual gameplay, including:

- Initial launch.
- First meaningful interaction.
- Repeated gameplay actions.
- A representative advanced or high-density gameplay state.
- Successful and unsuccessful outcomes.
- Pause and resume.
- Existing save restoration.

Critically evaluate the resulting presentation against the production specification.

Perform at least two meaningful refinement passes after the initial integrated implementation.

Each pass must address observed weaknesses rather than merely add more effects.

A successful compilation or passing automated test does not establish visual quality.

## 7. Technical validation

Run the game's existing:

- Lint checks.
- Type checks.
- Unit tests.
- Gameplay tests.
- Production build.
- Chromium browser tests.
- WebKit browser tests.

Extend tests where needed to cover new presentation behavior.

Verify:

- Scoped asset loading.
- Offline installation and gameplay.
- Service-worker compatibility.
- Existing save restoration.
- Input cancellation and repeated interactions.
- Audio loading and decoding.
- Responsive layout.
- Reduced-motion settings.
- Asset sizes and file count.
- Content security policy.
- Renderer fallback where required.

Test the assembled arcade subpath where feasible without modifying unrelated games.

Report measured results separately from unverified physical-device requirements.

## 8. Production quality review

Before declaring completion, critically evaluate the implementation from the perspective of a player, not the developer who wrote it.

Ask:

- Does this look like a finished game or a technical demonstration?
- Is the art direction recognizable and consistent?
- Are important gameplay entities immediately distinguishable?
- Does movement feel deliberate and responsive?
- Does every significant interaction communicate its consequence?
- Does the game remain visually coherent during advanced gameplay?
- Is the improvement substantial compared with the original?
- Does the implementation fulfil the individual production brief?

If the answer is negative, continue refining the implementation.

Do not declare completion based solely on the amount of code or assets produced.

## 9. Deliverables

Deliver:

1. The complete remastered game implementation.
2. All required runtime assets.
3. Reproducible asset recipes where applicable.
4. Asset metadata and provenance.
5. Updated and extended automated tests.
6. Local before-and-after visual evidence.
7. A concise implementation report at `docs/remaster/results/<game-id>.md`.

The report must identify:

- Implemented production requirements.
- Significant technical changes.
- Asset inventory and footprint.
- Gameplay preservation evidence.
- Test results.
- Visual refinements performed.
- Remaining deviations from the production specification.
- Unverified device-specific requirements.
- Any shared infrastructure changes required.

## Mandatory constraints

- Work only on the assigned game and its associated assets, tests and documentation.
- Preserve the existing game concept and gameplay.
- Preserve public routes and installed PWA identity.
- Preserve existing saves.
- Maintain free Cloudflare hosting compatibility.
- Maintain offline operation.
- No mandatory external runtime services.
- No paid asset acquisition.
- No placeholder assets presented as finished artwork.
- No unnecessary architectural frameworks.
- No fabricated testing or performance claims.
- No deployment to production.

## Completion criteria

The assignment is complete when the assigned game is fully playable, substantially improved in production quality, validated against its gameplay preservation contract and implemented against its individual production specification.

Continue through implementation, asset production, browser execution, visual review, refinement and testing.

Do not stop at an implementation plan.