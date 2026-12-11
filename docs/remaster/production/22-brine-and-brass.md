# Brine & Brass

**Production specification** · `22-brine-and-brass` · `/games/brine-and-brass/`

[Gameplay assessment](../games/22-brine-and-brass.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve the still first-dive preview, cancel, normalized steering, timed descent, capture range/capacity, currents, coral, six specimen traits, 3× chain ceiling and per-catch value. Early surface, hold/release winch, overheat, release a catch, once-only bank, safety bonus, hull loss and redive with unbanked cargo are distinct decisions. Retain six regions, 36 species, 48 warrants, 18 sidegrades, two-warrant regional progression, Survey, UTC standard-rig Daily and Endless. Maintain keyboard steering and winch.

## 2. Target player experience

Make a first sighting feel like finding a living animal in a naturalist’s plate. The player should recognize a thrashing eel before reading its name, track the actual catch circle through a current and understand exactly what can be lost when choosing to dive again.

## 3. Artistic direction

A field expedition viewed through an instrument window. Above it sit brass collars and inset porcelain gauges. Below the surface, drypoint lines describe cliffs and kelp in pressure blue (#071622, #0f273a). Seafoam edge light (#e2eef4) picks out fins. Reserve brass (#e09f3e) for the rig and hot red (#ff4d4d) for thermal or damage warnings. Give the Gloam Shelf broad shelves, Kelp Furnace vent stacks, Glass Thermocline horizontal fractures, Choir Trench paired flutes, Silt Cathedral pillars and Midnight Rift a black fissure. The six silhouette families carry different profiles, with a second anatomical feature unique to each local species. Use bold nautical sans and monospaced gauge figures.

## 4. Target technology and justification

Migrate the sea view from custom Canvas to PixiJS with a local WebGL renderer. Six animated habitat kits, skinned or frame-animated specimens, moving occlusion masks and separate current, wake and silt layers benefit from a pooled sprite scene and atlas tooling. Use one low-resolution light mask, keeping markers and catch rim above it. Keep instruments in DOM. On absent/lost WebGL, use the same poses, backgrounds and visibility function in the Canvas path, with still caustics. This choice adds no physics engine or new simulation clock.

## 5. Screen composition and interface

At 390×844, an 84 px top log carries depth, hull, cargo and the selected warrant. Give the sea about 460–505 px and reserve a 64–76 px hold pedal below its striped heat scale. Surface and Release stay separate from the pedal. At 320×640, compress the log to two lines and crop only external hull illustration. Anchor the catch circle near mid-water with the specimen label beside the pointer. Frame the wide desktop view as the same porthole with the warrant log alongside. The ledger opens as a dry illuminated museum drawer opposite the dark live view.

## 6. Asset inventory and production

| Delivery | Required variants and integration | Production source and runtime target |
| --- | --- | --- |
| Living field guide | 36 named animals keyed to SPECIES.id, six recognizable swim rigs, 4–8 frames each. Each silhouette also has a still specimen plate for the ledger. An eel bends in an S, a jelly pulses a bell. | Generate species-specific vector anatomy from family and species recipe parameters, then pose six local rig templates. Export transparent WebP pages per region ≤2048², 128–192 px animals, 256 px diary cuts and pivot/reach metadata. |
| Region depth | Six hand-etched 3-plane environments with seamless vertical joins, quiet center corridor, coral hazard cap, current arrows and region-specific vent/silt masks. | Generate layered panoramas from deterministic etching strokes, contour masks and procedural silt/caustic fields. Export 768×1536 WebP per layer with tiling ≥256 px. Bake lighting into distant rock. Depth scroll and visibility bind to existing values. |
| Rig and instrument | Bathysphere cover/cutaway, three hook/line/lantern categories, all 18 locker swatches, hook, wire, cargo, release marker and four warrant symbols. | Generate an editable SVG/mesh bathysphere, equipment atlas and 24/48-unit gauges from local geometry/material recipes. Line and radius remain runtime geometry. System sans/mono, live numbers. |
| Water and stress | Fin wake, 6-frame bubbles, sediment, cable twist, 3 thermal bands and damage nick. | Paint alpha sprites at 64–256 px and a 256 px light falloff mask. Pool by depth layer and cap effects outside the catch rim. |
| Foley and ocean | Soft jaw closure, coil, latch, cable strain, reef scrape, 6 timbres for traits, bank ratchet/line loss. Three water beds crossfade by depth/region. | Generate water, chain and pressure-resonance layers using filtered noise, pitch envelopes and convolution-free delays. Export mono AAC cues, three 20–35 s stereo AAC loops and 48 kHz WAV sources. |
| Score | Two related original cues, descent with bowed-glass and reed-like layers, ascent with a pulse, separate landing cadence. Keep the pedal warning in a higher, unmasked band. | Generate 60–80 s seamless stems with local synthesis and algorithmic sequencing. Deliver local stereo AAC 128–160 kb/s and cue points, with music and SFX controls independent. |

## 7. Animation and audiovisual feedback

| Trigger | Response and sequence |
| --- | --- |
| Rig, warrant, deploy | Fit a rig with a single clasp, display the actual gain and cost. Lower the cabinet lamp into the play view over 180 ms. The guide waits indefinitely for its real first input. |
| Touch, steer, cancel | Ghost circle follows horizontal preview on the next frame and disappears on cancel. Once running, show interpolated motion between 100 ms samples. Make the authoritative contact position visible as the inner point, without predicting catches. |
| Catch, miss, release | On confirmed catch close hook, give one species note and mark cargo/value and chain. For a cooling jelly or line-repair crab update the affected gauge too. A miss clears only the applicable chain. Release takes the actual cargo entry off the manifest with a wet click. |
| Coral, current, turn | Draw the shear adjacent to its rule location. A single port-side scrape and hull notch report damage for 120 ms. On early or forced turnaround reverse the moving depth strip, label phase immediately. |
| Winch, cooling, overheat | Depress pedal in one frame, wind the drum while held. Release stops winding. Keep rising heat striped and numbered. Overheat gives one cable snap, actual damage/devaluation in the manifest and chain reset. |
| Land, redive, bank, hull loss | On landing hold gains as unbanked and expose both decisions. Show redive’s hull/heat consequence before confirmation. Use the BANKED event to stamp the earned sum once. Hull failure extinguishes the instrument behind a legible lost-cargo receipt. |

Reduced motion holds the caustic mask and distant scenery still. Depth ticks, real hook/fish positions, the catch rim and the labeled heat band still update. A catch is readable from the ledger and gauge without a flash or sample.

## 8. Technical implementation boundaries

Work in `game-portfolio/games/22-brine-and-brass/`. Replace the sea painting in `src/art.ts`, isolate display updates in `src/main.ts` and preserve `src/sim/rules.ts` and `src/sim/kernel.ts`. Import validated v2 `brine-brass-save` and compare embedded checkpoint to progress on restore, including legacy fish positions, damaged values and held cargo. Resolve fish visibility before render culling. Blur pauses and saves. UI particle randomness never advances the fishing stream.

## 9. Performance and offline requirements

First play ≤4 MiB, installed scope ≤28 MiB, resident textures ≤64 MiB, ≤150 emitted files. Target 60 Hz with p95 ≤18 ms and p99 ≤33.4 ms frame intervals in Silt at peak cargo. Only the current region’s animated pages stay decoded. Restore the fallback after forced context loss. Cold-install the whole scope, then open a late-region warrant and bank/reload offline.

## 10. Acceptance criteria

- Repeat guided press/cancel, completed drag and identical fixed steps. Assert the same depths, positions, trait results, cargo values and next bank from legacy and current saves.
- Identify all six trait families at gameplay size from silhouettes. On muted reduced motion, a player can distinguish full hold, overheat, cool-return bonus and an unsafe redive without opening the ledger.
- Compare WebGL and Canvas stills against catch/visibility debug radii on the same silt snapshot. Compare the visible specimens in both views. An animal inside the displayed sonar window but outside catch range is visible and cannot yet be caught. A specimen outside the visibility window stays hidden. Exercise the existing persistence and overhaul scenarios and test a second bank attempt.

## 11. Known risks and outstanding dependencies

Generate each named species from original body, fin, texture and motion modules keyed to `SPECIES.id`, compose depth plates from procedural etched layers, and synthesize water, cable and creature timbres offline. Reserve an early production trial for silt overdraw on a physical phone and for inked fins at 30 px. Physical GPU timings, real-speaker heat cue audibility and the Pixi fallback handoff need implementation evidence.
