# Sunward City

**Production specification** · `17-sunward-city` · `/games/sunward-city/`

[Gameplay assessment](../games/17-sunward-city.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve 6×6 lots, 36 charters, six families, 24 buildings, 12 policies, roads from entrance, utilities, tax, research, demolition, monthly rules, disasters, campaign/daily/sandbox, losses and local seeded saves. Keep Three raycast input and the Canvas fallback’s equivalent parcel selection.

## 2. Target player experience

Build the feeling of nurturing a sunlit coastal settlement whose residents, utility lines and weather make each monthly choice visibly consequential.

## 3. Artistic direction

Create a Mediterranean coastal miniature with chalk limestone, terracotta, sea-glass teal, sun-bleached linen and evening gold. *Townscaper* informs approachable spatial composition and *Dorfromantik* informs calm legible landscape, without copying their forms. Buildings use original modular low-poly geometry, hand-painted albedo detail and readable service markers. A warm geometric sans supports data.

Light the isometric coast from one fixed direction so tax and utility overlays stay legible through seasonal color changes. The roof silhouette carries building purpose. Show supply states in raised placards. Use Work Sans for names and IBM Plex Mono for the budget.

## 4. Target technology and justification

Retain Three.js with existing Canvas fallback. Three already handles orthographic world, raycasting and material/camera needs. Improve assets/materials and renderer pass discipline while keeping shared parcel state as the sole input to both views.

## 5. Screen composition and interface

At 390×844, a square city viewport sits in an upper area capped at 62% of height, objectives and essential cash/month sit in a translucent top shelf, and the 48 px build/tool rail is below. Press holds a ghost building and clearly marks road/service connection before release. A tap selects parcel detail in a bottom sheet. Desktop keeps the map left and inspectors/build catalogue right. The entrance, disconnected lines, shortages and disaster warnings get icon, label and patterned overlay.

**Compact portrait.** At 320 px wide keep a 288 px viewport, two 32 px objective/service rows and 48 px build/tool rail with inspector as a bottom sheet.

## 6. Asset inventory and production

| Collection | Requirement |
|---|---|
| Buildings and terrain | 24 modular original glTF/GLB building kits, 512–1024 px local PNG/WebP textures, five LOD-ready meshes, construction and occupied variants. Generate meshes from deterministic footprint, roof and facade recipes and derive source textures from local SVG/procedural material layers. Record generator revision and project-original provenance. |
| Nature and civic life | 12 vegetation/shore props, road/water/power decals, 2D resident/vehicle billboards, seasonal and weather variants. Instanced where possible. |
| UI and effects | SVG service/objective icons, parcel outlines, 256 px dust/rain/spark sprite sheets. Use exact parcel transforms and no gameplay collision. |
| Audio | Four adaptive Ogg coast/season stems and 40 Opus construction, utility, crowd, tax and disaster cues. Offline synthesis and algorithmic composition with retained source parameters. |
| Charter and policy sheets | Generate six coastal district map borders, 12 policy seals and road, water, power, food and pollution marks from editable SVG line, paper-grain and seal recipes. Export 512 px WebP papers and 32/48-unit SVG signs. Generate the 36 charter labels from scenario IDs. Keep network overlays independent of buildings in Three and the Canvas fallback. |

**Music and ambience.** Four 60 s Ogg/Opus coast-season loops crossfaded on season/month result. Four 60 s shore, market and weather ambience loops selected by city condition. 40 mono Opus build, utility, crowd, tax and disaster effects triggered by city actions. Compose these offline from plucked, reed-like and brushed-noise synthesized voices. Shorebirds use band-limited chirp layers, market activity stays nonverbal granular texture, and monthly book-closing gets a short unpitched register click.

**Interface assets.** Host local OFL geometric/tabular UI WOFF2. Deliver editable SVG service icons, parcel outlines, inspector panels and focus/invalid/selected variants.

## 7. Animation and audiovisual feedback

Press renders a valid/invalid ghost before any action. Release commits once, then construction rises over 300 ms from the returned parcel state. Road and service links animate a 200 ms line trace, but shortages remain a persistent icon. Month advance locks duplicate input, plays a 500 ms day-to-night sweep while resolved counters update in priority order, then exposes disaster/result cards. Reduced motion crossfades time and disables camera drift.

**Event sequence.** Press shows the valid ghost and release raises construction after the parcel action, road/service links trace from the returned network, demolition drops dust after removal, tax and policy stamp the ledger, month advance sweeps day to night, shortages pulse their patterned icon, and disasters arrive with weather and a resolved-result card.

## 8. Technical implementation boundaries

Do not alter parcel IDs, raycast conversion, city rule order, random seed, save validation or fallback picking. Keep the frame loop separate from Advance month. GLB/textures, decoder and worker assets must be local, CSP-compatible and service-worker cached.

State/save key `sunward-city` and UI are `src/main.ts`, rules `src/city.ts`, WebGL `src/city-view.ts`, fallback `src/canvas-city-view.ts`, deterministic bridge `src/sim/kernel.ts`.

## 9. Performance and offline requirements

First launch ≤18 MiB, installed ≤30 MiB, decoded GPU textures ≤80 MiB, ≤260 files, 30 fps minimum/60 fps target on supported WebGL device, 95th-frame ≤33 ms, and fallback action response ≤120 ms. Default to GLB with conventional local textures. Optional compression requires proof of cold/offline decode under the integrated CSP and a measured memory or transfer benefit.

## 10. Acceptance criteria

- Pick the entrance on the starting charter. Parcel 30 becomes road under the same tap in both renderers. Simulate a month from the same save and compare the supply overlays, cash and next event.
- Every building, service, policy, terrain family and disaster has a differentiated original visual/audio response.
- Objectives, cash, month, services and selected parcel remain clear at 390×844.
- Charter/daily save restores identical city and scores offline on both view paths.
- Reduced motion leaves month progression and target input unchanged.

Use `tests/city.test.ts`, `tests/terminal.spec.ts`, `tests/graphics-fallback.spec.ts`, `tests/determinism.test.ts`, `tests/smoke.spec.ts` and `tests/overhaul-screenshots.spec.ts`. Assert the entrance road maps to the identical parcel in WebGL/Canvas, save/reload has identical monthly result, offline launch works, and 320×568 shelves never cover input.

## 11. Known risks and outstanding dependencies

Generate city GLBs from a local modular building grammar and fixed seeds, draw policy seals as editable SVG, bake fallback plates with the runtime camera, and synthesize coast/market cues offline. First approve a single serviced block and its Canvas equivalent. Mobile GPU testing is required before accepting dense vegetation or animated water.
