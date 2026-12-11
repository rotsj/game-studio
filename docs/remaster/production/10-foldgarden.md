# Foldgarden

**Production specification** · `10-foldgarden` · `/games/foldgarden/`

[Gameplay assessment](../games/10-foldgarden.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Keep seeded 48-level/six-chapter generation, terrace turn/raise, move budget, portals/runes/gates/paired hinges, three seed releases, path rule, seals, replay/daily/remix, four camera angles, DOM fallback and v3 save reconstruction at public route `/games/foldgarden/`.

## 2. Target player experience

Manipulate a delicate miniature garden of folding terraces, then release a living seed and watch its actual route become understandable from the first bend to home.

## 3. Artistic direction

Create a contemporary ceramic garden model with matte clay terraces, saturated moss, porcelain runes, water-glass portals and soft gallery light. Reference *Monument Valley* for clean spatial read and *Captain Toad* for bounded camera clarity. At 390×844, top HUD is 62 px, orthographic scene occupies 480 px, selected terrace inspector 88 px, and turn/raise/release controls are a 128 px bottom dock. Desktop has a 900 px scene with a right plan/legend. Height, selected tile, linked hinge, gate state and seed path use labels/symbols in addition to material colour.

Look into a handmade model at one of the four existing angles. Raking gallery light reveals clay strata at each height. The schematic uses matching notches and numbers for the same elevations. Set chapter lettering in Montagu Slab, with a plain sans on controls.

## 4. Target technology and justification

Retain Babylon.js 3D primary view, DOM plan fallback and deterministic topology kernel. Upgrade materials, lighting, models and postprocess conservatively while preserving all camera/picking and fallback parity. Three.js/Pixi would duplicate appropriate existing work.

## 5. Screen composition and interface

The scene always receives the largest region. At 320×568, retain a 300 px scene, make inspector a one-line sheet and use 48 px action buttons. The plan fallback follows the same allocation. Inspector details attach to the selected terrace and the bottom dock reserves 56 px actions, while plan fallback uses the same labelled hierarchy.

## 6. Asset inventory and production

Each chapter receives a 90-second ceramic-garden arrangement of water, glass chimes and soft marimba, with a route stem that starts only on release. Deliver rotate, raise, linked-hinge, gate, portal, rune, tree-crossing, route-stop, seed-exhaustion, win, seal and chapter-unlock Ogg events, with portal and gate variants bound to their actual topology events.

| Collection | Production requirement |
| --- | --- |
| Terrace kit | 18 low-poly GLB modules with 1024² PBR base/normal/roughness PNG maps, portal/rune/gate/hinge variants and explicit anchor metadata. Original modelling uses ordinary local GLB/PNG delivery. Optional local compression is permitted only after the existing content-security policy and device fallback proof show it introduces no Wasm/runtime-policy dependency. |
| Garden environment | 6 2048×1024 HDR-lite sky/gradient environments, 24 instanced plant/pebble meshes and 4 seasonal decorative palettes. Original/appropriately licensed textures. |
| Effects/UI | 20-frame seed, pollen, portal and water sprite atlas plus SVG plan symbols, 24–64 px. DOM fallback uses same IDs/assets as schematic symbols. |
| Audio/type | 24 Ogg interactions/route/portal/gate/win cues, six 90 s calm music loops, locally packaged OFL rounded sans/display fonts. Offline synthesized with parameter provenance. |

Provide one authored side profile, top face, directional mark and plan symbol per terrace type, each keyed to the same tile data. Calibrate all four rotated views on a stepped test garden so the seed, linked hinge and exit remain visible at the far edge.

## 7. Animation and audiovisual feedback

Move-budget exhaustion disables only turn/raise while retaining release, with a clear muted control state. A failed release ends at the resolved path stop and identifies its rule. Seed exhaustion, all-tree route win, seal improvement, daily result and chapter unlock each receive distinct scene and music resolution.
Selecting a terrace raises its rim 4 px/120 ms and shows exact turn/height controls. Rotate or raise begins only on action commit, moves 180 ms with linked hinge echo 60 ms later, then enables next action immediately when topology updates. Seed release follows the actual simulated route at 140 ms per terrace, pausing 180 ms at gates/portals, with a bounded 2D plan trace. A failed route ends at its true stop with a clear reason. No camera auto-orbit during control. Reduced motion replaces movement with step highlights and route arrows.

## 8. Technical implementation boundaries

Start in [src/sim/garden.ts](../../../game-portfolio/games/10-foldgarden/src/sim/garden.ts) and compare results with [tests/game.test.ts](../../../game-portfolio/games/10-foldgarden/tests/game.test.ts). `sim/garden.ts` and kernel remain source of topology/path truth. Babylon picking must map to exact deterministic IDs, and fallback selectors must emit identical actions. Preserve WebGL availability branch, DPR/low-resolution settings, save reconstruction, touch/keyboard controls, focus/contrast, mute and scoped offline PWA.

## 9. Performance and offline requirements

First launch ≤16 MiB, installed ≤42 MiB, decoded GPU textures ≤96 MiB, ≤210 files, 60 fps/95th ≤25 ms on target portrait WebGL2 hardware. Fallback initial launch ≤5 MiB and 60 fps. Atomically precache all LOD/chapter assets within the scoped manifest, then upload only the current level’s ordinary textures to the GPU.

## 10. Acceptance criteria

- Rotate the hinted terrace and compare its stored direction with the plan. Follow a replay that reaches a linked hinge and portal. The same route, stop reason, remaining seeds and seal result must appear in both views.
- A player can identify active terrace height/orientation, linked hinge, route exit and remaining seeds at 390×844 in any permitted camera angle.
- Same generated seed and action log produce identical paths, gates, seals and saves in 3D and plan fallback.
- Release route never claims a path different from topology resolution.
- WebGL2, low-resolution and no-WebGL sessions each complete a level offline.

## 11. Known risks and outstanding dependencies

Generate terrace GLBs, baked PBR maps, gradient skies and pebble/plant variants from local scripts with no HDR source dependency, and synthesize calm loops offline. Prove peak memory during a terrace turn on mobile Safari. Any future compressed delivery needs its own offline and CSP proof. Fallback visual parity is an ongoing acceptance condition.
