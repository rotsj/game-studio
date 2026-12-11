# The Clockwork House

**Production specification** · `18-clockwork-house` · `/games/clockwork-house/`

[Gameplay assessment](../games/18-clockwork-house.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Keep all 60 authored rooms, one-beat move/wait/action timing, key/exit, memories, crates/plates, levers, clock gates, lifts, lamps, bells, five keeper types, rewind, hints, Workshop constraints, daily room selection and replay/save state. Preserve Babylon and plan view agreement.

## 2. Target player experience

Make a precise mechanical dollhouse where every click, sightline and shadow invites deliberate planning, then gives satisfying confirmation of a clean route.

## 3. Artistic direction

Use lacquered Victorian automata, walnut, brass, porcelain and moonlit cobalt. *Monument Valley* is relevant for compact architectural composition and *Mark of the Ninja* for sightline clarity, without borrowing their assets. Build original room miniatures with readable silhouette-first keepers. Use engraved display lettering for room titles and a clean sans HUD.

Use a fixed dollhouse cutaway with separate lit sight strips in the plan. Porcelain faces turn toward the actual facing. Light a keyhole in the live lamp pool. Use Cormorant Garamond for room plates and Atkinson Hyperlegible Next for the beat and interaction labels.

## 4. Target technology and justification

Retain Babylon.js and DOM plan view. Babylon already provides orthographic dollhouse lighting and materials, while the plan is essential to puzzle accessibility. Add authored modular meshes, baked-friendly texture detail and controlled lights.

## 5. Screen composition and interface

At 390×844, dollhouse receives 57% height, beat/alert/key/memory state a top strip, and 48 px directional/wait/rewind controls form the bottom dock. The plan view shows the same keeper sightlines and object states from the authoritative room. The target cell gets outline, pattern and icon. Desktop places plan beside 3D view. No full overlay obscures a live room. Hints pin to a margin.

**Compact portrait.** At 320 px wide use a 288 px dollhouse or plan, two 32 px status rows and 48 px movement/wait/rewind dock.

## 6. Asset inventory and production

| Collection | Requirement |
|---|---|
| Room kits | Original GLB modular walls, stairs, doors, clockwork gates, lifts, crates and lamps, 512–1024 px albedo/normal/ORM maps, with room-specific dressing. Script-generated and locally bundled. |
| Characters | 256 px source keeper/courier textures or low-poly models, idle, walk, turn, alarm and capture clips. Generate five keeper silhouettes and courier outfits from layered SVG/polygon rig recipes, with frame poses exported from the same pivots. |
| Plan/UI/effects | SVG plan symbols, sight-cone overlays, brass beat icons and 256 px gear/spark effects. Generated from same room coordinates. |
| Audio | Ogg house ambience by wing and 36 Opus footstep, gear, lever, lamp, bell, alarm and rewind cues. Offline resonator, filtered-noise and oscillator recipes with provenance metadata. |
| Keeper silhouettes and plan | Give the listener a horn, sentry a rotating collar and hunter a forward-leaning body. Complete all five keeper types, fixed forward sockets and lamp/light states as local GLBs with turn/idle poses and matching 32-unit SVG tokens. Derive sight overlays from the real room visibility function. |

**Music and ambience.** Five 50 s Ogg/Opus house-wing loops crossfaded on room family. Five 60 s clockwork/room-tone ambience loops active while exploring. 36 mono Opus footstep, gear, lever, lamp, bell and rewind effects triggered by turn events. Synthesize a chamber-waltz palette from bowed-string, reed and escapement resonators. Keep the metrical tick away from the dry gear cue that announces an actual beat advance. The room remains still until input.

**Interface assets.** Host local OFL engraved display and clean UI WOFF2. Deliver SVG plan symbols, sight-cone overlays, brass panels and keyboard-focus variants.

## 7. Animation and audiovisual feedback

Dispatch a beat before presentation. Courier moves 160 ms, keeper rotations then play in actual rule order, and plan highlights the same cells. A lamp brightens over 120 ms, a preview immediately outlines the calculated sightline and committed sight stays visible, and alarm freezes camera movement with a bell. Rewind steps backward through recorded snapshots in 180 ms increments. Reduced motion replaces walk/turn with position dissolve and static sightline.

**Event sequence.** A dispatched move walks 160 ms, then keepers turn in actual order, a lamp brightens over 120 ms, levers and gates click only after their beat resolves, bell and capture cut camera drift, rewind steps recorded snapshots backward, and exit/Workshop completion closes the dollhouse after state confirmation.

## 8. Technical implementation boundaries

No visual occluder may change sight or collision. Preserve room JSON, deterministic kernel/replay, hint outputs, camera coordinate mapping, save schema and fallback plan. Keep all models/textures local and cache-scope-safe.

UI/save key `clockwork-house-save` live in `src/main.ts`, rules in `src/rules.ts`, rooms in `src/rooms.json`, hints in `src/hints.ts`, 3D/plan renderers in `src/house-view.ts`/`src/house-plan-view.ts`, kernel in `src/sim/kernel.ts`.

## 9. Performance and offline requirements

First launch ≤22 MiB, installed ≤36 MiB, decoded textures ≤96 MiB, ≤280 files, 30 fps minimum/60 fps target at DPR 2, 95th-frame ≤33 ms. Load only current room kit and common UI.

## 10. Acceptance criteria

- Move right in the opening room. Confirm beat zero becomes one in the plan and dollhouse, then rewind and check the same command reproduces keeper positions and facing.
- The opening right move still produces beat one and the same keeper state in 3D/plan/replay.
- Every object, keeper, lamp, sightline, key and exit is readable from both representations.
- 60 rooms and Workshop objective states get unique enough visual dressing without changing geometry rules.
- Save/rewind/hint/daily complete offline with reduced motion and on-screen touch controls and focusable actions.

Retain `tests/rules.test.ts`, `tests/campaign.spec.ts`, `tests/determinism.test.ts`, `tests/graphics-fallback.spec.ts`, `tests/overhaul-screenshots.spec.ts` and `tests/smoke.spec.ts`. Verify identical one-beat state in 3D/plan/fallback, replay and rewind exactness, saved room restoration, offline path, and 320×568 controls.

## 11. Known risks and outstanding dependencies

Generate the modular house kit as local GLBs and baked PBR maps from reusable room coordinates, gears and furniture primitives, with synthesized escapement and chamber loops. Sixty-room art may exceed the defined installation budget. Establish a modular art set before bespoke props, and profile Babylon texture residency on iPhone-class GPUs.
