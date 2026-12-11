# Dreadkeep

**Production specification** · `20-dreadkeep` · `/games/dreadkeep/`

[Gameplay assessment](../games/20-dreadkeep.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Keep the reverse tower-defense rules, stage-defined floor counts, 90 campaign stages, endless/daily/Nightmare, 36 tools, relics, ranks, specialisations, hero traits, captive binding rules, upgrades/recycling, achievements/cosmetics, fixed 0.1 s simulation, replay verification and optional scorebook protocol. Preserve Pixi WebGL/Canvas fallback, save and public route.

## 2. Target player experience

Create a grand, mischievous fortress cross-section where the player enjoys reading layered defenses and feels immediate dread when a rescue party finds an opening.

## 3. Artistic direction

Use storybook gothic theatre. Charcoal stone, poisonous green fire, royal violet, candle gold and captive crimson give each floor a separate readable mood. *Dungeon Keeper* inspires the fantasy of watching a lair function and *Kingdom Rush* the clarity of compact defenses, without copying any visual assets. Original cut-paper silhouettes, painted masonry and expressive miniature creatures carry the look. Use a heavy display face sparingly and tabular sans for live counts.

Frame the keep as a proscenium cutaway. A floor’s masonry receives the stage light while the silhouette of a hero or captive always separates from it. Identify an escape with a distinct captive pennant. Use original block-cut title lettering and Barlow Semi Condensed for fear, party and floor tabs.

## 4. Target technology and justification

Keep PixiJS 8, including strict-CSP adapter and Canvas fallback. It already draws the cutaway efficiently. Replace `Graphics`-only art with texture atlases and pooled sprites, maintaining snapshot-driven placement and renderer parity.

## 5. Screen composition and interface

At 390×844, the opening four-floor cutaway occupies the central 58%, with later floor counts fitted to the same stage. Fear, gate/binding state and party count form a persistent top strip. The selected tool/rank rail is below, with 48 px floor tabs and a large Start Wave control. Active floor gets a patterned edge and each hero displays trait icons in addition to colour. Tapping a tool opens an anchored bottom inspector. Desktop places tool details to the right. Keep all buttons focusable and suppress nonessential panels during waves.

**Compact portrait.** At 320 px wide, fit the complete keep in a 288 px wide cutaway and repeat selected-floor detail below it, retain two labeled 30 px status rows, 48 px floor tabs and 52 px Start Wave/tool rail.

## 6. Asset inventory and production

| Collection | Requirement |
|---|---|
| Keep and tools | Four modular 2048×1024 floor backdrop sets reusable across 3–7 floors, 36 tool designs matched to the actual fixture, creature or manual spell at 128–256 px, rank and upgrade variants, placed through atlas metadata. Generate detailed original pixel/vector silhouettes, material layers and frames from deterministic recipe data, then export WebP/PNG alpha atlases. |
| Heroes and captive | 128 px hero party sheets for armor/flight/stealth/heal/engineer/boss traits, captive/binding states, walk/attack/hit/escape frames. Original silhouette-first design. |
| VFX/UI | 64–256 px fire, impact, fear, heal, gate and defeat sheets. SVG trait/status icons and nine-slice panels. Pool by simulation event. |
| Audio | Four Ogg floor ambiences, adaptive wave music stems, 60 mono Opus trap, spell, footstep, gate, escape, win/loss and boss cues. Local synthesis and algorithmic composition with recipe/provenance ledger. |
| Floors, cosmetics and manual actions | Paint extendable floor bands and six-slot registration guides for every stage height, façade and captive appearance from the wardrobe. Export 1024 px wall bands and 128–256 px character/fixture cutouts. Give manual/ready, disabled and cooling fixtures separate badges. The pointer target is the existing floor/cell coordinate in both renderers. |

**Music and ambience.** Four 60 s Ogg/Opus floor themes crossfade on selected floor, four 60 s dungeon ambience loops run during waves, and 60 mono Opus trap/spell/gate effects trigger from existing events. Build bassoon-like reed, plucked-string and wheezing-organ layers with offline synthesis. Under a dense attack reduce the music to bass; the captive bell and the return or break of a binding must read on a phone speaker.

**Interface assets.** Host local OFL display and tabular UI WOFF2, with editable SVG trait icons, nine-slice panels and focus/disabled variants.

## 7. Animation and audiovisual feedback

Placement previews texture, range and valid cell before dispatch. Commit snaps tool in 120 ms after rules confirm. During each fixed step, heroes interpolate from previous to current position, attacks play 80–150 ms sprite events, and repeated hits aggregate per target. Gate/binding state changes immediately with icon plus voiced bell. Start Wave gets an 180 ms portcullis cue. Loss freezes only presentation for 300 ms then shows the actual outcome. Reduced motion removes particles/position easing while retaining status icons and audio cues.

A rejected placement makes a 70 ms stone click and retains its reason label. A stacked surface adds a short brass lock-in chord. Manual-device targeting draws the existing range, pulses the selected target once, plays the tool’s spell or mechanical discharge on the confirmed step, and overlays a cooldown sweep. Rank and upgrade show a stamped insignia after their returned state, while recycle pulls the fixture into a fear-token burst after its removal. Spawned heroes enter at the gate with a footstep family tied to their trait. Healing rises as a green cross plus chime, burn/poison/slow/root use distinct glyphs and short foley, and a carrier exiting through the gate triggers the escape cue. Stopping the first carrier restores the captive. Stopping a second breaks the final binding and gets a separate bell. A routed party gets a brief resolution cue, then reward counters settle. Nightmare draft, cosmetics and replay submission use card/seal/ledger transitions after their existing completion state.

## 8. Technical implementation boundaries

Keep simulation clock, action record/replay serialization, rule version, score submission verification and Canvas fallback behavior. Rendering may interpolate snapshots but never change hit timing, path, tool range or save cadence. All atlas/audio assets must be local, CSP-safe, precached and compatible with the aggregate worker.

UI/save key `dreadkeep-save` are `src/main.ts`, rules `src/rules.ts`, Pixi renderer `src/keep-view.ts`, replay `src/replay.ts`, content `src/content.ts`, and score handler `functions/api/leaderboard.ts`.

## 9. Performance and offline requirements

First launch ≤20 MiB, installed ≤34 MiB, decoded textures ≤72 MiB, ≤240 files, 60 fps target/30 fps minimum with 95th-frame ≤33 ms during late waves, and Canvas fallback 30 fps on supported fallback devices. Keep the existing slower refresh for aggregate counters. A carrier, targeting or terminal change needs feedback on the next presented frame.

## 10. Acceptance criteria

- Start the opening wave. Show three Couriers and three Squires scheduled, zero arrived and zero defeated. Compare an escaping carrier, a first stopped carrier and a second stopped carrier, including the terminal binding outcome.
- Starting the opening wave preserves its scheduled rescue-party sequence and every replay-verified action/result.
- Every tool, hero trait, floor, rank and captive state has an original, readable visual/audio response.
- Fear, party count, bindings, gate, selected tool and active floor remain legible at 390×844 during a busy wave.
- Campaign, daily and Nightmare saves work offline, while scorebook submission still validates unchanged replay data.
- WebGL and Canvas fallback render the same selectable cells and outcome state with reduced motion and keyboard/touch support.

Retain `tests/rules.test.ts`, `tests/gameplay.spec.ts` including siege, stacking/rank/recycle and daily replay cases, `tests/replay.test.ts`, `tests/determinism.test.ts`, `tests/smoke.spec.ts` Canvas-fallback coverage, and `tests/screenshots.spec.ts`. Assert `release` starts with zero spawned heroes, an equivalent replay validates server-side, Canvas/WebGL select same cells, save restores a live wave, and 320×568 exposes every required control.

## 11. Known risks and outstanding dependencies

Generate hero, tool, trap and floor sheets from modular original pixel/vector silhouettes with deterministic palette and frame recipes, and synthesize dungeon stems and cues offline. Canvas fallback requires separate performance proof. Use an existing scored daily replay to verify client/Worker agreement before accepting any new presentation build.
