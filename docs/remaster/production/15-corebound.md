# Corebound

**Production specification** · `15-corebound` · `/games/corebound/`

[Gameplay assessment](../games/15-corebound.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Retain the 64 worlds, eight strata, finite volley, aim/power, Matter contacts, destructible terrain, falling support, core win, chain rewards, Overdrive, ore banking/loss, 12 modules, conditions, daily/endless, touch/keyboard and legacy save behavior. Keep the 1/60 s physics step and 420×700 logical world.

## 2. Target player experience

Deliver the tactile pleasure of cracking a living planet open, where an aimed shot is calm anticipation and a cascading collapse is a readable, deafening reward.

## 3. Artistic direction

Use luminous geological science fiction. Mineral strata are basalt, ice glass, sulphur, jade, coral and void crystal, lit by a pulsing magma heart. *Peglin* offers readable bounce anticipation and *SteamWorld Heist* informs excavated material richness. Create original forms. A squared technical face handles trajectory figures. A rounded sans protects readability.

Face the rock wall square-on. A low magma glow shows beneath a broken layer. Keep support seams darker and sharply edged so free ore never resembles a structural hinge. Use Space Mono for firing data and Barlow for equipment names.

## 4. Target technology and justification

Keep Matter.js, Canvas 2D and Vite. Physics contacts are the game’s feel. Add sprites, normal-lite shading, trails and pooled particles around the existing body transform stream. Phaser migration would put collision parity at risk.

## 5. Screen composition and interface

At 390×844, cavern takes 74% height. Shots, ore, core health and Overdrive sit in a stable top band. Aim anywhere inside the canvas by tap or captured drag, then release to fire. Show the real preview and keep the existing Overdrive button separate. Impact status appears beside affected blocks, never over the core. Desktop keeps 420×700 field at center with module tray right. Colour is reinforced by mineral glyph and damage crack shape. Provide 44 px controls, focus/keyboard state, motion toggle and contrast mode.

**Compact portrait.** At 320 px wide retain the logical world fitted to a 288 px canvas, a 40 px two-line resource strip and a 56 px Overdrive target clear of the aiming surface.

## 6. Asset inventory and production

| Collection | Requirement |
|---|---|
| Terrain and core | Eight 2048 px atlas families, 128 px block cells with intact/cracked/broken states, 512 px animated core, ore and support pieces. Original painted mineral textures, WebP/PNG alpha sheets. |
| Ball, tools and modules | 256 px ball/tool sprites, 12 module icons, aim reticle and trail atlas. Vector masters exported locally. |
| Effects | 64–256 px shards, dust, heat shimmer masks and depth backdrops. Pooled, attached to Matter body position only. |
| Audio | Eight Ogg cavern beds and 42 Opus launch, bounce, crack, collapse, bank, Overdrive and core cues. Deterministic layered synthesis with source recipes, seed and export settings in the licence/provenance log. |
| Module orbits and aim | Supply a 96 px plate for every one of the 12 gear modules and an engraved two-shot Overdrive insignia. Deliver a WebP atlas and SVG trajectory marks keyed to gear IDs. Light only the activated trait, preserve the visible shot count and anchor each fracture at the actual impact coordinate. |

**Music and ambience.** Eight 45 s Ogg/Opus stratum loops crossfaded on world entry. Eight 60 s cavern/thermal ambience loops driven by stratum. 42 mono Opus launch, bounce, crack, collapse and bank cues triggered from physics events. Generate source oscillators, filtered noise and resonator layers offline, then commit the seed, envelopes and loop samples with the exports. Use long struck-stone partials with an octave bass pulse at depth. Reserve bright, short attacks for real impacts, so an intact ice shelf and a collapsing metal support have different attacks even in mono.

**Interface assets.** Host OFL technical/tabular UI WOFF2 locally. Provide editable SVG module icons, reticles, 9-slice HUD frames and high-contrast variants.

## 7. Animation and audiovisual feedback

Drag shows a sampled, explicitly predictive line at 60 fps. Release flashes launcher for 60 ms and plays one launch transient. Contacts emit material-coded shard shape and a merged damage total, limited to six on screen. A support collapse gets a 120 ms warning dust fall after its physics state has changed. Core fissures intensify by actual health. Banking produces a 220 ms ore vacuum and tally after rest. Reduced motion disables screen shake/trails and uses static crack stage changes.

**Event sequence.** Release flashes the launcher for 60 ms then emits a drill transient, each bounce ticks the material pitch, crack stages swap only after the collision result, a support collapse trails dust after bodies fall, Overdrive doubles the launch flare, and an empty volley closes with a low core thud after the terminal state.

## 8. Technical implementation boundaries

No new collision bodies, solver settings or rendering-driven impulses. Preserve Matter step, aim mapping, ball lifecycle, seed, `@nullbound/core` integration and save fields. Content assets must not define collision boundaries. Worker cache and all paths stay subpath-relative.

`src/main.ts` owns canvas/input and save key `corebound-save-v1`, `src/game.ts` owns Matter physics, `src/art.ts` visuals and `src/sim/kernel.ts` deterministic concerns.

## 9. Performance and offline requirements

First launch ≤11 MiB, installed ≤19 MiB, decoded textures ≤40 MiB, ≤190 files, 60 fps with 95th-frame ≤22 ms at the busiest multiball world. Cap live fragments at 240.

## 10. Acceptance criteria

- Release the opening drill shot. Shots taken goes from zero to one. A canceled captured drag takes zero. Compare the sequence of impacted bodies and the remaining ammo after an Overdrive shot.
- Recorded opening shot retains 101°/81% mapping and physical result.
- Every stratum, condition, module and core phase is distinguishable without text alone.
- A full volley keeps shots/core/ore readable at 390×844.
- Campaign and daily saves restore an in-flight physics world correctly offline.
- Reduced motion, touch and keyboard produce identical rule outcomes.

Keep `tests/game.test.ts` collision proofs, `tests/routes.spec.ts` actual canvas routes and cancellation/pause, `tests/determinism.test.ts`, `tests/smoke.spec.ts` and `tests/overhaul.spec.ts`. Compare body positions and terminal state across saved in-flight reloads, then screenshot 320×568 and 390×844 multiball bursts.

## 11. Known risks and outstanding dependencies

Generate mineral plates and gear badges from deterministic fracture fields, contour masks and editable SVG overlays, with granular collision and cavern beds synthesized locally. The largest debris bursts may exceed mobile fill-rate budget. Art direction needs final mineral palettes tested against trajectory contrast and colour-vision modes.
