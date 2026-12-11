# Bramble Atlas

**Production specification** · `04-bramble-atlas` · `/games/bramble-atlas/`

[Gameplay assessment](../games/04-bramble-atlas.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve Trail/Thorn/Seed families, Bloom conditions, damage/guard/light, guardian rules, dusk loss, card-order preview, route rewards, risks, 30 cards, three folios, four biomes, twelve trails, deterministic retry and v5 active-run save at public route `/games/bramble-atlas/`.

## 2. Target player experience

An expedition fieldbook becomes a living woodland duel. Every card should be readable as a tactical promise while the guardian remains dramatic without covering decisions.

## 3. Artistic direction

Use natural-history gouache, risograph foliage and scratched field notes. Biomes shift from moss, wet blue and pollen gold to thorn-black and ember red. Cards are illustrated botanical specimens with a large family sigil, cost and action text. Reference *Slay the Spire* for readable card combat and *Tangle Tower* for illustrated journal atmosphere. At 390×844, status/foe telegraph takes 72 px, guardian occupies 190 px behind a translucent intent plaque, hand is a 150 px fan with an enlarged selected card, and play/turn controls remain thumb reachable. Desktop uses a 900 px desk with journal and hand central. Card family, text and predicted values outrank painting.

Stage the foe in three flat gouache planes above an overhead journal. Light its face from one side and keep the intent plaque on quiet paper. Use Neuton for botanical names and Source Sans 3 for costs, family and forecasts. A Thorn card carries a cut spine, a Trail card a track, a Seed card a husk.

## 4. Target technology and justification

Retain React/DOM/SVG/TypeScript. Rebuild view composition into isolated encounter, card, map and result components around immutable rules/save adapters. This meets the asset-led card presentation without jeopardising deterministic runs.

## 5. Screen composition and interface

The hand has priority during selection. At 320×568, show three cards with horizontal paging, collapse guardian art to 120 px and keep intent and selected-card text visible. Focused card detail expands upward without covering intent, and the end-turn action stays isolated in the lower-right safe area with a confirmation preview.

## 6. Asset inventory and production

Audio delivery uses four biome arrangements with procedural ambience, one exploration loop and a separate combat stem that crossfades at encounter start. Deliver 3 draw, 3 card-play, Bloom, guard, damage, guardian intent, dusk, route-choice, reward, run-loss and folio-clear Ogg cues, tagged to the exact rule event and family where applicable.

| Collection | Production requirement |
| --- | --- |
| Card atlas | 30 unique 768×1152 WebP illustrations, plus 3 family frames, foil/seal overlays and 2 states per card. Static WebP with SVG UI text, authored with the local vector/raster pipeline. |
| Guardians/biomes | 4 guardian portrait sets at 1600×1200, idle/attack/hurt 6–10 frame 1024 px WebP sequences. 4 2048×1024 parallax AVIF backgrounds, 3 depth layers. |
| Interface/type | Illustrated folio, route markers, status glyphs and 48 px SVG icons. Licensed OFL readable body/display fonts. |
| Audio | 30 Ogg cues for draw, play, Bloom, guard, hit, dusk and route, four 90 s biome loops with alternate combat stem. Offline-synthesis parameter and checksum manifest. |

Key each card asset to its actual card ID. Paint enemy move/receive-hit and resting poses on the same baseline. Keep enemy HP and intent in accessible text above the plate. The four biomes have distinct foreground plant contours even with parallax disabled.

## 7. Animation and audiovisual feedback

A living foe at dusk first shows its forecast, then resolves the existing loss condition with a single ink-black fade. Route risk selection uses a different page-rub from card play. Guardian defeat, folio completion, retry restore and new-card reward each have distinct visual and musical resolution.
On hold, a selected card rises 12 px in 100 ms and projects exact damage/guard/light near target. Release commits at once, then card travels 180 ms, family sigils braid for Bloom in 220 ms, and damage lands after rules resolution. Intent changes use a 120 ms page turn. Guardian hit shake stays inside art frame and never shakes values. Dusk uses a 250 ms ink darkening, warned one turn early. Reduced motion uses opacity and border changes only.

## 8. Technical implementation boundaries

Start in [src/rules.ts](../../../game-portfolio/games/04-bramble-atlas/src/rules.ts) and compare results with [tests/rules.test.ts](../../../game-portfolio/games/04-bramble-atlas/tests/rules.test.ts). Rules, seed, checkpoint/retry and active deck are independent of art IDs. Preserve press/release/cancel semantics, screen-reader card text, keyboard focus order, 48 px actions, audio unlock/mute, responsive portrait and static offline assets.

## 9. Performance and offline requirements

First launch ≤9 MiB, installed ≤25 MiB, decoded ≤80 MiB, ≤180 files, 60 fps/95th ≤24 ms. Precache the entire game atomically. Decode the current encounter, hand and biome first, then release them at scene changes. Reduce parallax depth if memory is tight.

## 10. Acceptance criteria

- Play the opening Trail card, reload from its checkpoint and compare the next hand, guardian intent and dusk count to the reference run. Cancel the same held card first to establish a no-spend comparison.
- At 390×844 a selected card’s family, cost, result and foe intent are legible together.
- All 30 cards and four guardian rules preserve original action-log outcomes and retries.
- Bloom, guard, damage, dusk and loss use different audiovisual signals.
- Existing v5 run resumes offline with its precise deck, seed and checkpoint.

## 11. Known risks and outstanding dependencies

The representative executable route is in `asset-production/bramble-atlas/`: editable SVG card, guardian, biome and VFX masters rasterise locally with the pinned Sharp tool. Expand that vector grammar to all card IDs and synthesize biome stems and cues offline. Text needs localisation-safe expansion. Verify memory on lower-end phones before approving three parallax layers.
