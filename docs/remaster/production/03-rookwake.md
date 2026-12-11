# Rookwake

**Production specification** · `03-rookwake` · `/games/rookwake/`

[Gameplay assessment](../games/03-rookwake.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Retain the 5×6 grid, four-square orthogonal rook limit, lantern collection, lighthouse exit, tide/storm/ward/wait rules, three hull points, 18 watches, held route preview and cancel, save behavior and public route `/games/rookwake/`.

## 2. Target player experience

Command a solitary rescue rook through a storm-battered lighthouse chart. Moves should feel planned and nautical, with storm danger readable before commitment.

## 3. Artistic direction

Use linocut coastal cartography with navy sea, chalk surf, vermilion warning pennants and gold lantern light. A sturdy grotesk displays tactical counts. Weather names use a weathered display face. At 390×844, the header shows hull/tide and the five-column chart reaches 350 px in width, and the lower sheet holds the selected route’s distance/consequence plus Wait and Voyage, with a passive ward indicator. Desktop presents the chart at 640 px with a right tactical ledger. Lanterns and imminent storm arrows have shape, label and colour.

See straight down on the chart. Shape the brass rescue boat’s cabin like the crenellated rook, and cut its prow into a distinct directional notch. Light only the lantern cup and the active harbor outline. Use Archivo Narrow for watch headers and IBM Plex Mono for tide figures.

## 4. Target technology and justification

Retain DOM grid/SVG/TypeScript and the existing deterministic host. CSS/SVG supports highly legible tile states, focusable controls and route overlay. A game-engine migration adds no necessary production capability.

## 5. Screen composition and interface

Keep the chart centre unobstructed. At 320×568, the five-by-six chart is 280×336 px and consequence wording reduces to labelled icons plus one line. Consequences anchor beneath the held destination, with a bottom action strip for Wait and Voyage, 48 px targets and persistent keyboard focus.

## 6. Asset inventory and production

Audio delivery layers a 64 BPM concertina-and-low-strings score over harbour wind, gulls and rope strain. Deliver 3 oar variants, 3 lantern pickups, 2 ward acquisition/absorption cues, 3 storm impacts, wait, lighthouse arrival, watch clear and hull-loss cues in Ogg, with weather-specific ambience beds for calm, rough and storm watches.

| Collection | Production requirement |
| --- | --- |
| Chart tiles | 12 hand-inked SVG tile families with calm/rough/storm/ward/goal variants, 256 px source geometry. Six watch art treatments and 8 surf-loop frames. Original vector/ink illustration. |
| Actors/effects | 128 px boat, lantern, ward and storm icon sheets, 4–8 frames each at 12 fps. SVG for static, WebP atlas for effects. |
| UI/type | Nautical action icons, 24–64 px SVG, OFL sans plus display face, high-contrast symbols. |
| Audio | 16 Ogg cues for oar, route bell, surf, lantern, ward, storm hit and extraction, plus 2 80 s sea loops. Locally synthesized with parameter provenance. |

Anchor each rook/boat pose to the cell center and keep all four bearing marks outside its hull. Use a distinct overprinted shield for an earned ward and a torn shield when it absorbs a storm. A dotted line may cross only the cells allowed by the preview.

## 7. Animation and audiovisual feedback

A tide advance receives a distant bell and a labelled directional wave. Last-hull danger adds a restrained heartbeat-free low drone, then ends instantly on rescue or wreck. Watch clear, medal improvement and next-watch unlock each use different lighthouse beam, chart stamp and port bell cues.
Hold draws dotted legal route at 80 ms per cell, projected boat bobs once, and consequence badges appear at destination. Release moves 110 ms/cell with a stable HUD. Storm advances in 180 ms with a directional wave wipe. Ward blooms for 160 ms, hull loss produces an immediate crack, label and low thud. Lantern flame rises 220 ms then locks as collected. Completion uses a 400 ms lighthouse beam, skipped in reduced motion.

## 8. Technical implementation boundaries

Start in [src/rules.ts](../../../game-portfolio/games/03-rookwake/src/rules.ts) and compare results with [tests/rules.test.ts](../../../game-portfolio/games/03-rookwake/tests/rules.test.ts). The rules module remains truth for routes, phase order and damage. Never change preview into an action. Preserve native buttons/keyboard map, 48 px tile target, focus-visible rings, contrast, mute, reduced motion and offline packaging.

## 9. Performance and offline requirements

First launch ≤3.5 MiB, installed ≤8 MiB, decoded ≤20 MiB, ≤105 files, 60 fps/95th ≤20 ms. Precache all tile states because a watch must reopen offline.

## 10. Acceptance criteria

- Play the first watch from a fresh save. The opening legal pickup advances tide 1→2, collects one of three lanterns and scores 100. A canceled preview gives none of these results.
- Any player can distinguish legal move, preview, committed boat, storm forecast, ward and collected lantern at 390×844.
- Preview/cancel and all storm/ward/hull sequencing match original deterministic watches.
- Touch, keyboard and screen-reader labels describe the same tactical state.
- All 18 watches and migrated saves run offline.

## 11. Known risks and outstanding dependencies

Generate the ink atlas from editable SVG coastline, hatching and wash layers, then synthesize wave, wind, rope and bell stems offline from filtered noise and oscillators. Dense surf overlays must not compete with grid coordinates or route dots.
