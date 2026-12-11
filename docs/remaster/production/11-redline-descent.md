# Redline Descent

**Production specification** · `11-redline-descent` · `/games/redline-descent/`

[Gameplay assessment](../games/11-redline-descent.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Keep the `/games/redline-descent/` route, 30 sectors, six strata, lateral steering and shot recoil/braking, landing reload/banking, cargo and combo loss, guardian exit gate, three suits, 12 weapons, 24 modules, campaign, UTC daily and endless. Retain the 120 ms simulation cadence, firing semantics, seeded state, local save key and keyboard/touch controls. Rendering may interpolate between snapshots only.

## 2. Target player experience

Make each descent feel like piloting a battered industrial rig through a dangerous pressurised mine, where a shelf is a moment of relief and a clean recoil kill makes the fall feel earned.

## 3. Artistic direction

Build a painted dieselpunk excavation shaft. Rusted iron, ceramic insulation, warning amber, oxidised teal, hot vermilion and void-black form the palette. Six strata move from damp service tunnels to incandescent mantle works. Reference the readable vertical urgency of *Downwell* and the material storytelling of *SteamWorld Dig*, without reproducing either. Give rig, drones, guardians and shelves distinct silhouettes and chipped enamel materials. Condensed industrial display type labels instruments, with a legible humanist sans for notices.

Keep the camera side-on to the shaft. Wide warning chevrons run along load-bearing shelf lips, a chipped enamel suit stays lighter than its shadow and ore has a double rim. Barlow Condensed fits the depth instruments and IBM Plex Mono carries ammo. A faint backlit service level moves behind the fixed landing edge.

## 4. Target technology and justification

Keep TypeScript, Vite and Canvas 2D. Add a layered sprite/particle compositor around `game.ts`, preserving the existing rule clock. Phaser’s scene layer does not repay migration risk for recoil and landing timing. DOM remains the accessible HUD.

## 5. Screen composition and interface

At 390×844, reserve a 16 px safe edge. A tall central shaft takes 68% height, with hull/ammo at top left, depth/chain top right, and 56 px left steer and right fire/brake controls at bottom. Shelves remain uncovered. A tap on an instrument expands its explanation outside flight. Desktop centers a 420×700 play field with keyboard legend beside it. Selection has shape and label as well as colour. Use 44 px minimum targets, focus rings, reduced flash and no camera shake under reduced motion.

**Compact portrait.** At 320 px wide, use two 40 px instrument rows and a 280 px tall shaft. Place 56 px steering and fire/brake targets below it with a 12 px gap.

## 6. Asset inventory and production

| Collection | Requirement |
|---|---|
| Rig and drones | Hand-authored 2D sprite sheets, 2× and 4× PNG/WebP, 384 px rig and 192 px drone cells. Three rig skins, six drone families, damage and thrust frames. Locally generated from reusable SVG silhouette and material layers. |
| Strata and hazards | Six 2048×1024 layered WebP backdrops, shelf, ore, cable and guardian tile atlases. Parallax only decorates, never shifts collision art. Original painted assets with licensed texture source records. |
| HUD and effects | SVG instrument icons, 64–256 px sprites for sparks, dust, muzzle bloom and shield fragments, packed per stratum. Pool particles and anchor hit markers to simulation positions. |
| Audio | 48 kHz Ogg/Opus loops per stratum, 32 mono 44.1 kHz impact, thruster, bank, warning and guardian cues. Record/design original mechanical Foley, with licence ledger. |
| Workshop and arsenal | Original 12 weapon silhouettes, 24 module stamps and three suit plates for safe-chamber drafts and services. Render the 3 suits at 256 px and weapons/modules at 96 px into local WebP pages with matching 24-unit SVG HUD signs. Key to the existing equipment ID. Preview is static, acquisition seats a metal pin. |

**Music and ambience.** Six 35–55 s looping Ogg/Opus strata music cues, each crossfading on sector entry. Six low-density 45 s mine ambience loops triggered by stratum. 32 mono Opus effects triggered by existing fire, collision, bank and warning events. Synthesize original composition and Foley locally. Write a five-note descending figure for baritone-guitar, bowed-brake-drum and irregular-kick timbres. Strip the kick away in a safe chamber so the first equipment click is clear.

**Interface assets.** Open Font License condensed display and humanist UI families, subset as local WOFF2. SVG instrument icons and nine-slice panels are supplied with source vectors and focus/disabled variants.

## 7. Animation and audiovisual feedback

Pointer-down lights the selected control within one frame. A fired shot gives a 70 ms muzzle bloom, recoil kick, 120 ms smoke trail and one spatialised blast. Keep physics and rig position live. Hold a hit silhouette on the damaged target for 35 ms, show damage/armor symbol, then release debris. A shelf landing compresses the rig for 90 ms, plays latch and reload, and banks the chain after the state update. Guardian telegraphs use an outline and audio rise 240 ms within the warning interval already exposed by the rules. Death fractures the hull for 500 ms while controls stop accepting new actions. Use a still crack mark and a short opacity change in reduced motion.

**Event sequence.** Fire gives a 70 ms muzzle flare and exhaust burst, recoil-braking lifts dust from the same shot, drone destruction releases metal shards and a clipped radio chirp, a hull hit rings a low alarm with a red crack glyph, and banking pulls ore into the counter after the shelf state resolves. Safe-chamber draft cards stamp in one at a time, guardian charge illuminates the existing telegraph, and sector exit crossfades only after the rule state changes.

## 8. Technical implementation boundaries

Do not alter `game.ts` collision, tick, random stream, action order or save schema. Asset URLs must be relative, precached by the scoped worker, CSP compatible and locally served. Audio starts only after gesture. Canvas paint reads immutable snapshots. Keep route, manifest identity and existing settings.

Entry is `game-portfolio/games/11-redline-descent/src/main.ts`, rules are `src/game.ts`, canvas art is `src/art.ts`, and the retained save key is `redline-descent-save`.

## 9. Performance and offline requirements

First launch ≤8 MiB, installed assets ≤14 MiB, decoded textures ≤36 MiB, ≤180 files, 60 fps with 95th-frame ≤22 ms on target portrait mobile. Cap live particles at 180. All art, fonts and audio cache locally after first launch.

## 10. Acceptance criteria

- Reproduce the starting shot from the opening fixture. The saved kill count goes from zero to one. Land on the same shelf, compare banked cargo and ammo, then replay with all particle bursts disabled.
- Opening fire visibly registers within one rendered frame and does not change the existing first-step result.
- Every stratum has distinct background, shelf, hazard, ambience and guardian treatment.
- Hull, ammo, depth, chain and the blocked exit remain readable at 390×844 during a full effect burst.
- Campaign, daily and endless saves restore mid-flight and reduced-motion completes the same run state.
- Offline reload and keyboard/touch first action work from the public route.

Extend `tests/gameplay.spec.ts` first-action and daily/endless flows, `tests/perks.test.ts` module behavior, `tests/determinism.test.ts` replay parity, and `tests/smoke.spec.ts` offline/save reload. Capture 320×568, 390×844 and desktop screenshots during simultaneous steering/fire and final guardian cases.

## 11. Known risks and outstanding dependencies

Build painted-looking sprite and strata masters from layered SVG shape, rust/noise and enamel-mask generators, then synthesize mechanical Foley and the five-note score offline. Validate colour contrast over the brightest mantle strata and profile particle fill rate on older iPhones.
