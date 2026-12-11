# Cairnfall

**Production specification** · `08-cairnfall` · `/games/cairnfall/`

[Gameplay assessment](../games/08-cairnfall.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve Matter.js body geometry, 60 Hz stepping, aim/tilt/release controls, ghost geometry, finite stones, wind/platforms/shapes, two-second settlement, 24 trial objectives, medals, exhaustion condition, v4 body positions/velocities and public route `/games/cairnfall/`.

## 2. Target player experience

Place split limestone and dark slate on a quiet alpine ridge. Every release feels physical, and the player understands that the ghost marks initial geometry while real balance emerges after impact.

## 3. Artistic direction

Use contemporary alpine plein-air painting with slate, lichen, snow, oxidised orange and warm late-afternoon sunlight. Stones are faceted, hand-painted geological forms with readable mass and edge highlights. A quiet sans handles objective and supply, with a restrained editorial serif for trial names. At 390×844 the landscape occupies 62–560 px, objective/stability/supply form a 74 px top strip, and large aim/tilt/drop controls stay in the bottom 220 px. Desktop supports a wide landscape but preserves fixed HUD anchors. Ghost and settled/unstable stones have different outline pattern and labels.

Place the camera level with the footing so a tilting slab exposes daylight underneath. Raking side light catches chipped limestone only along the actual contour. Use Archivo Narrow on survey labels and IBM Plex Mono for wind, tilt and stone supply.

## 4. Target technology and justification

Retain Matter.js/Canvas 2D/TypeScript and the nullbound host. Continuous body contacts and restore state are a hard presentation boundary. Improve Canvas assets, lighting and particle treatment around unchanged physics, avoiding an engine migration.

## 5. Screen composition and interface

The platform and falling body always stay visible. At 320×568, retain a 280 px world viewport, combine objective/supply into one strip and never overlap drop controls with the landing surface. Aiming affordances sit below the play field, with 56 px controls, an unobstructed stable-stone count and a top-aligned objective.

## 6. Asset inventory and production

Sound is a sparse alpine arrangement of wind, distant water and a low bowed-metal motif that remains below placement cues. Deliver three lift, four release, six material impact, four scrape, three slide, collapse, two-second-settlement, qualification, trial-clear and exhaustion Ogg variants. Record impulse bands in the asset manifest so the renderer selects effects from real collision magnitude.

| Collection | Production requirement |
| --- | --- |
| Stones | 16 original 512 px hand-painted stone texture/normal pairs for slab, pillar, wedge, keystone and variants, mapped to unchanged collision silhouettes. 4 settle states via 6-frame dust/slide effects. |
| Landscape | 6 2560×1440 AVIF alpine skies, 3 parallax ridge layers, 12 SVG vegetation/marker pieces and trial plaques. Original art. |
| Effects/UI | 24-frame dust/chip atlas, wind ribbon SVG, 24–64 px controls and high contrast stability patterns. |
| Audio | 22 Ogg cues for lift, release, scrape by material, impact, slide, collapse and completion plus three 90 s sparse ambience loops. Offline synthesized with parameter provenance. |

Stone textures use body-local pivots and clipped silhouettes for every supported shape. Tumble highlights rotate with a body. The contact shadow follows the supporting surface. Provide an outline-only ghost for each shape and a stable still for the result plaque.

## 7. Animation and audiovisual feedback

The two-second stability window gets a quiet sandglass tick that stops on disturbance. Exhaustion reveals the preserved objective result and failure cue only after all live bodies settle. Medal improvement, trial clear and chapter unlock each receive their own cairn, horizon and map-stamp treatment.
Aim and tilt update the ghost immediately, with a dotted centre of mass and a text reminder that it is only a release preview. Release has a 70 ms hand-off, then Matter owns movement. Contact effects derive from actual collision impulse and play once per pooled threshold. Settlement starts a visible two-second sandglass at the base, remaining stones stays stable on screen, and qualification gives a 240 ms sun break after the actual window resolves. Camera never follows a falling stone far enough to hide objective. Reduced motion removes parallax and falling dust.

## 8. Technical implementation boundaries

Start in [src/rules.ts](../../../game-portfolio/games/08-cairnfall/src/rules.ts) and compare results with [tests/rules.test.ts](../../../game-portfolio/games/08-cairnfall/tests/rules.test.ts). Do not substitute visual meshes for collision shapes or change stepping/settlement. Save restoration uses original body coordinate/velocity semantics. Preserve pointer and separate controls, touch size, mute, captions, high-contrast mode, reduced motion and offline assets.

## 9. Performance and offline requirements

First launch ≤11 MiB, installed ≤26 MiB, decoded ≤74 MiB, ≤155 files, 60 fps/95th ≤24 ms with active bodies. Cap canvas DPR internally and reduce decorative chips first when a pile exceeds budget.

## 10. Acceptance criteria

- Drop the first slab. Supply falls from five to four before it settles. Exhaust a trial and check that loss waits for the full 120-step settled condition, including after a mid-drop save.
- Ghost, airborne, contacting, unstable, settled and qualified states are legible at phone size without implying a false guarantee.
- Existing 24 trial replays match body shapes, contacts, settlement and medals.
- Restored v4 body state resumes with no visual/physics divergence.
- Full offline course remains playable with muted/reduced-motion options.

## 11. Known risks and outstanding dependencies

Generate geological plates from collision contours, stratified procedural texture and fixed palette masks, with granular synthesis for wind, water, scrape and impact cues. Texture must align exactly to collision silhouettes. Test contact effect thresholds against fast multi-body collisions.
