# Ricochet Radio

**Production specification** · `21-ricochet-radio` · `/games/ricochet-radio/`

[Gameplay assessment](../games/21-ricochet-radio.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve the 42 stations, four physical layouts, three lives, six station families, ordered relay phrase and score threshold. Gate, storm, echo, choice and multiball conditions, carrier cooldowns, clean-chain scoring and circuit awards remain on the existing clock. Keep Campaign, UTC Daily with inactive circuits, and Open Channel with chain records. Table-side touches and the two flipper buttons, aimed release and Launch must all reach the same existing operations.

## 2. Target player experience

The player should feel able to play a broadcast by ear and then identify the next relay in the time it takes the ball to cross the table. Give a clean sequence the musical resolution of a station finally tuning in. An ordinary ricochet should sound satisfying even when it earns nothing.

## 3. Artistic direction

Build an original late-1970s receiver cutaway. A brushed aluminum tuning face sits above a recessed bed of warm ABS (#e6e2d8), stamped numerals and soot-black rails. Use signal orange for the outstanding relay and a ruled green tick for a recorded hit. The center stays matte, with silver glints confined to ball rims and the outer bevel. Each family receives an engraved circuit diagram and call-sign plate. A slotted capsule and a striped capsule distinguish the two carriers even in grayscale. Use narrow industrial grotesque lettering and tabular frequency numerals.

## 4. Target technology and justification

Retain Matter.js plus Canvas 2D and native controls. Bake the product photography look into underlays and transparent hardware plates. One fixed-size camera, four masks and at most two carriers fit ordered bitmap draws. Pixi would help with numerous lit sprites, but here the illumination can be a short additive lamp strip cached once. Put the production effort into machining the table art and synchronizing it to body transforms.

## 5. Screen composition and interface

At 390×844, reserve roughly 76 px above the 360:570 playfield for frequency, score/target, lives, phrase and current family condition. Center the whole field in the remaining space above a 64 px Left / Launch / Right dock. At 320×640, collapse the bezel before shortening flipper controls and letterbox to keep the drain visible. A held aiming hand leaves a scale and arrow above it. At desktop width center the cabinet, with circuit descriptions and station selection outside play. Present the menu as a receiver face, station select as a tuning scale and the result as its locked frequency.

## 6. Asset inventory and production

| Delivery | Variants, motion and integration | Production source and runtime target |
| --- | --- | --- |
| Cabinet, playfield and room | Four calibrated beds below the physical rails, six station-family etchings, one speaker surround and title face. Baked upper-left strip light. | Generate an unbranded receiver from local SVG/hard-surface primitives and procedural brushed-metal, ABS and soot layers. Rasterize 720×1140 WebP beds and a separate 1024 px cover. |
| Moving hardware | Two 64 px carriers with distinct cuts, two paddles with pivots, keys, gate, lens, fork bands and relay lamps 1–6. Generate transparent WebP atlas states from editable local geometry plus pivot JSON. Rail contact edge traced from actual Matter vertices. |
| Gauge, HUD and effects | Vector needle, units, life bulbs, four circuits, clean-chain and echo meters. Six-frame lamp decay and optional 4-frame carrier smear. | Original SVG symbols at 24/48 units, 256 px alpha sheet, live HTML numbers. Local Instrument Sans/monospace fallback. |
| Cabinet sound | Three velocity bands of rail knock, two flipper coils, spring release, six tuned relay pitches, gate detent, storm, drain, fork, multiball and result. | Synthesize spring, coil and damped-metal resonators locally. Encode mono 48 kHz WAV masters and AAC cue banks with onset markers. Use one contact cue per accepted observation. |
| Air and music | Two short transformer/room loops and six 8-bar original station idents sharing a bass pulse. Instrumental frequency sweep into a resolved cadence. | Synthesize station idents from oscillator, filtered-noise and mallet-resonator layers, then encode stereo local AAC at 128–160 kb/s. Crossfade at station change, duck beneath successive relays. |

## 7. Animation and audiovisual feedback

| Trigger | Response and sequence |
| --- | --- |
| Select station, fit circuit, enter table | Needle snaps to call sign over 120 ms. Write the actual circuit rule under the selected diagram. Daily clearly marks the standard circuit state. |
| Aim, release, Launch, cancel | Pointer-down depresses plunger immediately. Show the real launch vector/power until release. A canceled drag retracts silently. Trigger spring sample on actual launch. |
| Left/right flip, wall bounce | Press moves its lever within one frame. A short directional field mark across the eligible lower band exposes the impulse region. Sample the contact at its real coordinate. Recover over 70 ms. No screen shake. |
| Relay ordered / incidental, streak or expiry | Dry knock for contact. Add the numbered note and notch the HUD only if the mission advances. Use a single higher harmony for a clean chain. Let the streak lamp extinguish when the timer expires. |
| Keys, storm, echo, fork, multiball | Key pops on observed hit and rail opens on its real mask change. Draw the lens at its current position and the echo level from ticks. Label branch choice in words. Light a separate engraved mark per contributing carrier. |
| Drain, next life, tune, loss and award | Remove only the drained carrier, extinguish the life bulb and damp the speaker for 140 ms. Reveal launch as soon as authorized. Freeze the final frequency at the rule result, then show score/lives and circuit award. Pause/resume holds the display at the saved state. |

With reduced motion, keep the moving carriers and physical gates visible. Replace lamp bloom, flicking dial and trails with a steady ring and an engraved tick on the earned relay. Keyboard focus stays on its launch or flipper control after a hit.

## 8. Technical implementation boundaries

Work relative to `game-portfolio/games/21-ricochet-radio/`. Preserve `src/rules.ts` (Matter step, force, sensors and restore), `src/sim/rules.ts` (station definitions/scoring) and `src/sim/kernel.ts` (observations). Separate input and painting in `src/main.ts`. Preserve the 360×570 logical mapping, 60 Hz with three physics substeps, snapshot velocities, angular state, cooldowns and launch vector. Bind pointer and keyboard activation to avoid two impulses from one physical press. Respect `ricochet-radio-save` and `ricochet-radio-kernel`.

## 9. Performance and offline requirements

First play ≤3 MiB, installed scope ≤16 MiB, resident textures ≤42 MiB, ≤96 emitted files. Target 60 Hz with p95 frame interval ≤18 ms and p99 ≤33.4 ms during multiball. Decode one cabinet bed at a time. Test from the installed station offline with two carriers, then switch to a different family using the same scoped cache.

## 10. Acceptance criteria

- Record identical launch, step and flip inputs on all four layouts. Compare body snapshots and ordered scoring observations before and after the remaster, including save/resume during two-ball play.
- Mark the force band and sensors in a diagnostic capture. The art should register within one logical pixel at either portrait width. A tap produces one impulse and a simultaneous left/right press registers both.
- With sound off and effects reduced, identify next relay, open key, carrier contribution and remaining lives from a still. Run the existing station-policy, determinism and campaign scenarios under the integrated CSP.

## 11. Known risks and outstanding dependencies

Build cabinet, carrier and hardware plates from original local vector/hard-surface geometry, bake fixed-light WebP layers, and synthesize coil, rail, relay and station-ident banks offline. Sign off on the lower-band representation against the force test before producing all four beds. Loudspeaker samples and measured multiball timings remain validation work.
