# Ashen Expedition

**Production specification** · `12-ashen-expedition` · `/games/ashen-expedition/`

[Gameplay assessment](../games/12-ashen-expedition.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve all 25 floors, five biomes, guardians, four classes, hunger, lantern/light, item identification, equipment, talents, recipes, enemies, oath modes, journal, daily seed and deterministic replay. A move remains one legal turn. Keep saves, EngineHost state and current board/touch/keyboard semantics.

## 2. Target player experience

Create a tense, intimate lantern crawl. The player should read a hostile room in one glance and feel the uncertainty of what the light has not reached.

## 3. Artistic direction

Paint a soot-and-watercolour dark fantasy expedition journal. Charcoal blacks, ash grey, lantern gold, sickly moss and blood-rust distinguish danger from discoverables. Biomes become flooded crypt, fungal kiln, ossuary, salt vault and cinder throne. *Darkest Dungeon* informs line-and-ink material contrast, while *Moonring* demonstrates compact readable exploration. Neither supplies assets. Use a serif display face for relic names and a highly legible sans for stats.

See the exposed floor from above. Light only discovered, visible material inside the rule mask. A red-rimmed trap and a white eye on a ranged enemy must survive the darkest biome. Castoro supplies journal text, with Source Sans 3 for hunger, light and damage.

## 4. Target technology and justification

Keep Canvas 2D plus DOM and deterministic rules. The 40 logical-pixel grid needs tile-state transitions and light masks, which Canvas handles without a scene-engine migration. Phaser offers no rule or content advantage.

## 5. Screen composition and interface

At 390×844, dungeon fills the upper 58%, with a persistent lantern/HP/hunger strip and a bottom directional/action dock. The six-slot satchel opens as a bottom sheet after the turn, never covers an enemy telegraph. Desktop fits map and inventory side-by-side. Focused tiles show outline, icon and label. Fit the complete field at its native aspect. Enlarge the selected tile in the inspector and keep directional buttons ≥48 px, and fog/light can be switched to high-contrast shapes.

**Compact portrait.** At 320 px wide, make the map 288 px wide, move HP/light/hunger to two labeled 32 px rows, and retain four 52 px directional buttons plus an action row.

## 6. Asset inventory and production

| Collection | Requirement |
|---|---|
| Tiles and props | Five 1024 px atlas families, 64 px tiles, wall/door/stairs/trap/shrine/lock variants and wet/ash overlays. Original hand-painted tile work, WebP atlas with nearest-safe filtering. |
| Adventurers and enemies | 128 px source character sheets, 16-frame walk, 4-frame idle, attack, hit and death sets for four classes, 20 behavior recipes and five guardians. Original modular SVG illustration plus scripted sprite production. |
| Light and UI | Soft 512 px lantern-mask textures, SVG status symbols, paper-panel 9-slice textures and 24 px item icons. Integrate with calculated visibility only. |
| Audio | Five low-density Ogg ambiences, 40 Opus effects for step, hunger, trap, attack, shrine and guardian, and short class motifs. Local synthesis parameters and rendered source formats retained. |
| Satchel and identification | 48 recipe icons with an unknown wrapper for concealed identities, 4 class seals, equipment-slot outlines and five guardian-journal emblems. Draw at 96 px and export a local atlas plus 32-unit SVG marks. Reveal labels and distinctive identifying details only after the actual discovery. |

**Music and ambience.** Five 50 s Ogg/Opus biome loops crossfaded on floor biome entry. Five 60 s room-tone ambience loops gated by lantern state. 40 mono Opus step, combat, trap, shrine and guardian effects tied to resolved turn records. Original local synthesis uses bowed-string, breath, bass, drum and hammered-wire timbres. The lantern bed is narrow and dry; leave silence ahead of an enemy telegraph.

**Interface assets.** License a readable serif and humanist sans under OFL, ship local WOFF2 subsets. Deliver SVG item/status icons, 9-slice parchment panels, and keyboard-focus/high-contrast states.

## 7. Animation and audiovisual feedback

Input previews a legal tile immediately. On dispatch, actor walks 140 ms after the turn resolves, then enemies act in existing order with 110 ms spacing. A newly revealed tile blooms from lantern darkness over 180 ms. Telegraphs pulse once before an enemy action. Damage rises once per target, with max five values. Hunger and low light add a non-colour icon and two-note warning. Death and floor descent pause input until their 450 ms state transition finishes.

**Event sequence.** A legal move gives a boot scrape then a 140 ms walk, a bump attack lands steel and damage after its turn resolves, a trap snaps before its damage glyph, lantern gain blooms the calculated fog edge, item identification unrolls a label, and guardian/death/descent use a 350 ms state-confirmed tableau transition.

## 8. Technical implementation boundaries

Never let an animation advance rules, visibility, timers or RNG. Preserve `rules.ts`, kernel replay payloads, local storage and board coordinate mapping. Precache local fonts/assets under the existing service-worker scope. Use one view snapshot per turn.

`src/main.ts` owns input/save with key `ashen-expedition-save`, `src/rules.ts` the turn state, `src/dungeon-view.ts` the board and `src/sim/kernel.ts` replay.

## 9. Performance and offline requirements

First launch ≤10 MiB, installed ≤18 MiB, decoded textures ≤44 MiB, ≤220 files, and turn-to-state acknowledgment ≤100 ms with 60 fps transition painting. Decode biome atlas only after entering that biome.

## 10. Acceptance criteria

- Advance the Vanguard one legal move from the opening state. Compare turn, newly visible cells, hunger and light against the reference, with the reveal animation interrupted by another legal action.
- The opening Vanguard move, trap result and replay result match current rules.
- Every biome, class, guardian, item state and enemy intent has a unique readable visual treatment.
- Lantern, hunger, target, six-slot satchel and danger are legible at 390×844.
- A mid-floor save restores board, fog, animation-safe snapshot and inventory offline.
- Reduced motion replaces walk/tween with state crossfades while all turns remain equivalent.

Run and extend `tests/rules.test.ts`, `tests/depth.test.ts`, `tests/campaign.spec.ts`, `tests/determinism.test.ts` and `tests/smoke.spec.ts`. Assert a seeded first move/trap snapshot, 25-floor replay equality, save-reload fog equality, offline launch, and 320×568 no-overlap captures.

## 11. Known risks and outstanding dependencies

Generate class, enemy and item sheets from reusable original silhouette, equipment and palette modules, with seeded floor decoration and offline synthesized biome stems. Identify every recipe before illustration, and validate atlas memory with the largest guardian floor.
