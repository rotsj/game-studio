# Countercurrent

**Production specification** · `05-countercurrent` · `/games/countercurrent/`

[Gameplay assessment](../games/05-countercurrent.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Keep fixed-step race timing, course indices, current, bank/obstacle collision margins, gate qualification, chain/charge, held steering forecast, second-pointer Surge, fork/rapid variants, 18 courses, daily current and migrated local race saves at public route `/games/countercurrent/`.

## 2. Target player experience

Skim a hydrofoil through a dangerous, sunlit current. Read the next gate at speed and hear the line of clean gates build.

## 3. Artistic direction

Adopt high-contrast editorial watercolour with luminous cobalt water, white foam, orange safety buoys and graphite rock. The foil is a sleek graphic silhouette with a readable bow vector. Reference *Riptide GP* for velocity clarity and *Alba* for soft coastal colour. At 390×844 the river fills 78% of the screen, a stable top strip shows time/gate/charge, and lower corner holds Surge and input hint without covering racing water. Desktop frames the portrait race between fixed banks and a results rail, preserving the same world lookahead. Gate centre, forecast line and collision bank need distinct patterns as well as colours.

Keep the camera rigid relative to the foil. The painted bank lip casts onto the river, while the gate opening and next obstacle stay clear against mid-value water. Use Barlow Semi Condensed and IBM Plex Mono for the hull, seconds and qualification instruments.

## 4. Target technology and justification

Adopt Three.js as the primary presentation layer for a low-sun river relief, authored 3D shore/foil and foreground gate occlusion. Keep TypeScript/Vite and the fixed-step `Race` as the sole physics/collision authority. A fixed orthographic projection maps simulation world coordinates to the current collision map, preserving input scale and world lookahead on portrait and desktop. Keep an asset-backed Canvas 2D fallback using baked course plates, foil sprites and gate overlays. Three.js earns the migration through controlled depth, water/shadow material response and real foreground occlusion that Canvas layers cannot maintain cleanly across the 18 courses.

## 5. Screen composition and interface

The race water remains unobscured. At 320×568, retain a 280 px visible river window, compact timing to icon plus number, and leave the Surge target thumb-sized. HUD is screen-anchored and never shakes, while the forecast lives inside the foil’s reachable forward space. Surge stays in the lower safe corner with a 56 px target.

## 6. Asset inventory and production

The river score is four locally synthesized 80-second arrangements built from water, brushed percussion and low synth bass, each with calm, charge and final-sprint stems. Their exported loop points and event IDs must be delivered alongside the 12 discrete effect cues already listed, including separate qualification, finish and failure variants.

| Collection | Production requirement |
| --- | --- |
| Course relief | 18 authored low-poly shore/river glTF scenes, each with a 2048² base colour, 1024² normal and 1024² roughness PNG texture set, plus 4 reusable rock/reed/buoy kits. Gate occluder anchors and collision-map IDs are authored per course. Deliver plain glTF and PNG, with no runtime decoder or Wasm. Generate models and textures locally from fixed seeds. |
| Foil and fallback plates | 768 px foil glTF with 8 steering poses, wake/spray 24-frame 512 px WebP atlas, gate ribbon SVG. Export each course as a 2048×4096 AVIF baked Canvas plate with matching 256 px foil sprites and foreground gate overlay, then visual-regression compare projection against the 3D view. |
| Interface/type | 24–64 px SVG route, surge and timing icons, robust geometric OFL font, labelled colourblind gate/forecast patterns. DOM HUD is shared by Three and Canvas paths. |
| Audio and music | Generate 12 discrete 48 kHz Ogg effects for launch, steer pressure, clean centre gate, edge gate, Surge start/loop/end, bank scrape, obstacle collision, qualification, finish and failure. Four 80 s adaptive music compositions supply calm, charge and final-sprint stems with authored loop points. Integrate with simulation event IDs and an audio-unlock/mute mixer. Retain generator and stem-delivery manifest. |

Deliver a debug export with a measured gate plane and bank waterline for each course kit. Its baked fallback uses the same fixed camera matrix as the modeled scene. Keep a separate unlit overlay for the forecast and for the real gate aperture.

## 7. Animation and audiovisual feedback

Fork qualification, rapid qualification, time expiry, course finish, daily result and medal improvement each trigger their own labelled result card and non-overlapping cue. Never tie any of these to visual interpolation, because the fixed-step event is their only start signal.
First press launches with a 90 ms wake burst. Steering forecast appears under the finger within one rendered frame and fades 100 ms after release. Clean gate produces a 160 ms ribbon snap, centred gate has a brighter chime, edge gate a muted click. Surge has a continuously filled labelled meter and 60 ms bow shimmer, with no delay to physics. Collision flashes bank contact exactly at fixed-step collision and uses a short, localised splash. Qualification plays its final gate stinger, and finish/failure freeze only the presentation result after the existing simulation terminal event. Avoid camera shake beyond 2 px. Reduced motion eliminates screen drift and particle trails.

## 8. Technical implementation boundaries

Start in [src/rules.ts](../../../game-portfolio/games/05-countercurrent/src/rules.ts) and compare results with [tests/determinism.test.ts](../../../game-portfolio/games/05-countercurrent/tests/determinism.test.ts). Simulation owns collision, score and release. Source and regression anchors are `src/rules.ts`, `src/steering.ts`, `src/canvas-river.ts`, `src/save.ts`, `tests/determinism.test.ts`, `tests/steering.test.ts`, `tests/graphics-fallback.spec.ts` and `tests/gameplay.spec.ts`. Three and Canvas consume identical render snapshots and may never change steering samples. Preserve multi-pointer distinction, touch cancellation, mute, high-contrast gate markings, the Surge target and existing input mappings, strict CSP-compatible local ES modules and scoped offline service worker.

## 9. Performance and offline requirements

First launch ≤12 MiB, installed ≤32 MiB, decoded texture ≤96 MiB, ≤170 files, 60 fps with 95th ≤24 ms and no simulation catch-up change. Atomically precache primary and baked fallback assets in the scoped manifest, while loading only the selected scene’s meshes/textures into GPU memory. The remaster must switch from unavailable/lost WebGL to the matching baked plate using the current race snapshot and verify the same gate/foil alignment.

## 10. Acceptance criteria

- Use the Phase 1 starboard press and compare the 0→50 helm readout in the modeled and baked views. Hold Surge with a second pointer, release it, then repeat against the same seed.
- A first-time player can identify safe line, next gate centre, time and Surge state at 390×844 while moving.
- Existing timing/steering replay data produces identical gates, collisions, qualification and save results.
- The fixed Three projection and the baked Canvas fallback place foil, gates, occluders and forecast line within 2 CSS px of the same collision-map coordinates in every course.
- Forecast, clean/edge gate, collision and Surge each have distinct visible and audible feedback within 100 ms of their simulation event.
- All courses, daily and local resume work offline after precache.

## 11. Known risks and outstanding dependencies

Generate riverbanks, rocks, reeds, foil and wake meshes from deterministic local geometry scripts, export plain glTF/PNG, and bake each fallback plate with the same offline camera. Synthesize water, percussion and bass stems locally. Mobile decoded-memory spikes need device profiling and a lower-resolution course tier.
