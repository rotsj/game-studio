# Kilnkeeper

**Production specification** · `02-kilnkeeper` · `/games/kilnkeeper/`

[Gameplay assessment](../games/02-kilnkeeper.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve 1–3 vessel selection, stoke/vent/fire actions, exact/near/crack heat thresholds, survival-only batch synergy, 12 commissions, renown, moves, seals, retry, unlocks and v5 local save. Held previews remain reversible and Fire settles the batch and committed heat adjustments still consume their normal moves at public route `/games/kilnkeeper/`.

## 2. Target player experience

Run a tiny, warm craftsman’s kiln where fragile work becomes visibly transformed. The player reads heat and batch risk at a glance and feels the tension between one more stoke and a ruined commission.

## 3. Artistic direction

Build a tactile 1970s studio-pottery workbench in charcoal, kiln red, ash cream, cobalt glaze and copper-orange heat. Vessels are hand-painted silhouette families with distinct clay bodies and glaze bands. A friendly humanist sans handles controls, with a large softly inked commission title. On 390×844, commission and renown sit in a 76 px header, the kiln chamber owns 320 px, vessel shelf and heat dial occupy the lower third, then a fixed 64 px Fire bar. At desktop, keep the same vertical reading order in a 760 px workbench. Heat has tick marks, label and icon, never hue alone.

Use a front-on shelf cutaway with a warm aperture behind the clay and a cool north window on the rim. Exact firing reveals a sharp catchlight on the glaze, near firing keeps a matte patch, and a crack separates the silhouette. Use Bricolage Grotesque for maker’s marks and Atkinson Hyperlegible Next for heat and renown.

## 4. Target technology and justification

Retain Svelte/DOM/CSS, TypeScript/Vite and the simulation host. The game is a reactive instrument panel and needs no canvas migration. Componentise presentational kiln, shelf and result views around unchanged rules to keep v5 migration safe.

## 5. Screen composition and interface

The portrait workbench regions described above remain fixed through firing. At 320×568, use a 240 px chamber, a horizontally scrollable vessel shelf and compact heat label without hiding Fire. Controls have 48 px targets, focus rings and a 300 ms delayed tooltip that never covers heat or result.

## 6. Asset inventory and production

Audio delivery is a 68 BPM workshop arrangement of kiln rumble, occasional rain and brush-on-clay foley, with a quiet marimba motif entering during a selected batch. Deliver separate stoke, vent, fire latch, exact glaze, near glaze, crack, synergy, commission-clear and commission-fail Ogg cues, each with 2–4 round-robin variants. Record loop points for the rendered arrangements and loudness for each effect stem.

| Collection | Production requirement |
| --- | --- |
| Vessel atlas | 24 hand-drawn vessel bodies across 6 forms, each raw/exact/near/cracked/finished state and 3 glaze variants. Transparent 512 px WebP masters plus 2× UI PNG fallback, 6-frame 12 fps firing transformation strips. Parameterised original SVG illustration. |
| Kiln/workshop | 3 2048×1365 AVIF bench scenes, door open/closed SVG, ember/ash 16-frame atlas and 4 seasonal prop overlays. Original painted assets. |
| UI | Ceramic dial, shelf slots, commission seals and 28 SVG icons, 24–96 px. OFL sans/display fonts, WCAG contrast variants. |
| Audio | 22 48 kHz Ogg cues for clay, selector, stoke, vent, fire, crack, glaze ping and result. Four 75 s low-dynamic workshop loops. Offline synthesis with source parameters in repo. |

Bind the vessel art to the actual profile, material and target heat from the commission. Paint the same form raw, clean-fired and cracked on a fixed baseline so a shelf item can travel into the kiln without changing size. A separately printed maker’s mark identifies the commission seal.

## 7. Animation and audiovisual feedback

At viable-vessel exhaustion, show the preserved commission result as soon as the retry control is available. A perfect chain raises the seal with a ceramic chime, while a cracked final vessel gets the crack cue and a readable renown outcome. Chapter unlock and record improvement receive distinct ledger-turn and maker-mark effects.
Selection settles onto a shelf in 140 ms and lifts 6 px on focus. Stoke and vent rotate the dial immediately with a 90 ms bellows or hiss. Held batch preview outlines exact/near/crack as text plus pattern. Fire has 180 ms door closure, 450 ms inner glow and staggered vessel reveal, without blocking the rules result. Exact glaze gets a 240 ms specular sweep, near a soft matte reveal, crack a 100 ms sharp split plus muted ceramic snap. Synergy groups connect with a brief braided line. Reduced-motion changes states by crossfade under 100 ms.

## 8. Technical implementation boundaries

Start in [src/sim/rules.ts](../../../game-portfolio/games/02-kilnkeeper/src/sim/rules.ts) and compare results with [tests/rules.test.ts](../../../game-portfolio/games/02-kilnkeeper/tests/rules.test.ts). Rules determine thresholds and outcome before presentation. Do not frame-drop or delay Fire commits. Keep local-only audio unlock, physical-keyboard navigation, 48 px targets, focus rings, captions/transcripts for result sounds, mute and offline font packaging.

## 9. Performance and offline requirements

First launch ≤5 MiB, installed ≤11 MiB, decoded texture ≤32 MiB, ≤145 files, 60 fps/95th ≤22 ms. Atomically precache the complete scoped manifest, then decode only scene-needed images and start optional music after interaction.

## 10. Acceptance criteria

- On a fresh commission select the two opening Amber pots. Fire once. Verify that turn zero becomes one, both pots resolve in the same batch, and the ledger distinguishes individual renown from any synergy.
- At phone size the player can name selected vessels, heat band, expected outcome and commission goal before firing.
- Exact, near, cracked and synergy outcomes have separate visual, text and sound signatures.
- Existing commission action sequences and v5 saves retain their outcomes.
- A muted, reduced-motion and keyboard-only completion remains fully understandable.

## 11. Known risks and outstanding dependencies

Build vessel masters as parameterised SVG silhouettes with glaze masks and deterministic crack paths, rasterise locally, and synthesize kiln, rain, brush and marimba loops offline. Use system typography until an OFL subset is bundled. Glaze variants must never conceal vessel identity or threshold language.
