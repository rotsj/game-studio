# Tideglass

**Production specification** · `01-tideglass` · `/games/tideglass/`

[Gameplay assessment](../games/01-tideglass.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Keep route, port matching, linked-rotary coupling, valves, held preview/release commit, turn budget, Surge scoring, six districts, campaign charts, seeded later layouts, daily/remix seeds, keyboard controls, public route `/games/tideglass/` and v1–v3 profile migration unchanged. A cancelled press spends nothing.

## 2. Target player experience

An intimate storm-lantern waterworks toy. Each turn should make the player read a compact brass-and-glass machine, predict a single satisfying rush, then see exactly why water reached or missed every island.

## 3. Artistic direction

Use midnight indigo paper, oxidised brass, sea-glass teal, warm pump amber and coral danger marks. The board is a hand-drafted harbour infrastructure diagram resting over a low-contrast moving sea. Use a condensed nautical grotesk for operational labels and a restrained serif only for district names. References are *Pipe Push Paradise* for instantly readable pipe state and *Return of the Obra Dinn* for disciplined ink hierarchy. Fixed top utility strip holds turn and Surge, the board retains the authored row/column aspect inside a roughly 360 px wide field at 390×844, and a 56 px bottom action/status shelf carries the next objective and Restart, with settings in Pause. At desktop, centre a 720 px board with the district rail on the left. Ports, wet state and required targets always outrank decoration.

View the waterworks square-on through a chartmaker’s inspection glass. Give clear glass a double rim and dry brass a broken stipple. Set district names in Spectral and mechanism labels in Barlow Condensed. A lit port has a continuous inner edge recognizable at tile size.

## 4. Target technology and justification

Retain TypeScript, Vite, DOM/SVG and `@nullbound/core`. SVG gives crisp coupled rotations, masks and accessible buttons at every board scale. Add composited texture layers and SVG/CSS animation only. Phaser/Pixi adds no production advantage for this discrete chart and risks the deterministic chart and save boundary.

## 5. Screen composition and interface

The portrait board and bottom shelf described above are fixed safe-area regions. At 320×568, suppress decorative sea layers, keep a 288 px board and collapse the objective to one line. Tooltips appear after 300 ms, never cover the active pipe, and all controls keep a visible focus ring.

## 6. Asset inventory and production

Audio delivery is a two-layer arrangement. A 72 BPM harbour bed combines distant buoy, rope creak and low surf, while a 16-bar celesta-and-harmonium music loop enters only after the first legal release. Deliver 6 water-flow variants, 4 blocked-port sputters, 4 linked-gear clicks, 3 completion stingers and 3 final-medal fanfares as named Ogg events. Layer the final stinger only after the simulation reports every required connection.

| Collection | Production requirement |
| --- | --- |
| Chart kit | 32 authored SVG modules for pipe families, valves, pump, islands and 6 district frames. Brass/ceramic/vector geometry, wet/dry, fixed, linked and closed-valve markings, 0/90/180/270° states, 512 px source art exported as SVG, integrated as semantic button/icon layers. Original vector illustration. |
| Atmosphere | Six 2048×1024 AVIF harbour backdrops plus 3 transparent SVG foreground mist/rain layers. Two slow loop variants per district, CSS transform only, locally packaged. Original seeded vector/raster paint layers. |
| Effects | SVG water ribbons, droplets and foam atlas, 12 impact variants, 120–240 ms routes. Keep all effect paths clipped to tiles. Authored vector. |
| Interface/type | Licensed OFL condensed display and readable sans, icon set in SVG, 24/32/48 px exports. High-contrast and colourblind target symbols included. |
| Audio | A bank of mono 48 kHz Ogg cues covering the variants above for turn, linked click, valve, dry route, surge tiers and completion. Two 60–90 s looping Ogg maritime ambience stems. Offline-synthesized with generator settings and checksum manifest. |

At 320 px proof a valve, a linked rotary, a wet elbow and an unmet harbor side by side. Export 2 px of overlap at adjoining ports. Keep the port center and pointer target fixed through the brass rotation.

## 7. Animation and audiovisual feedback

At turn budget zero, dim remaining dry targets without obscuring their ports and play one low bell. A failed chart uses a short draining sound and lists the unresolved targets. District unlock, daily completion and medal improvement each use separate seal, tide-chart and brass-fanfare treatments.
Pointer down gives a 70 ms brass depress and shows only legal rotation ghosting. Held preview traces a thin cyan route at 140 ms per tile with muted water ticks. Release rotates in 160 ms, linked pieces follow 40 ms apart, then water fills at 90 ms/tile. A new wet target emits one 260 ms bloom and its score rises from its own tile. A blocked port uses a 120 ms dry sputter and directional arrow. Surge 3–5 uses progressively denser foam and a short musical interval. Completion locks input only after the actual route resolves. Reduce-motion removes route travel and camera-like board drift, retaining state changes and sound cues.

## 8. Technical implementation boundaries

Start in [src/game.ts](../../../game-portfolio/games/01-tideglass/src/game.ts) and compare results with [tests/game.test.ts](../../../game-portfolio/games/01-tideglass/tests/game.test.ts). Keep `game.ts` seed/layout and kernel action semantics authoritative. The pointer mapping lives in `src/main.ts`. Presentation may never infer connectivity from art. Preserve pointer cancellation, keyboard focus, touch targets of 48 CSS px, `prefers-reduced-motion`, saved audio preferences, visible focus, screen-reader route summaries and static-service-worker scope. No remote font, audio, analytics or asset request.

## 9. Performance and offline requirements

First launch ≤3.0 MiB compressed, installed ≤7 MiB, decoded imagery ≤24 MiB, ≤110 files, 60 fps with 95th-frame ≤22 ms on a recent portrait phone. The scoped worker atomically precaches the complete game asset manifest before offline-ready. Bake the harbor grain if an SVG filter exceeds the frame budget.

## 10. Acceptance criteria

- On the Phase 1 opening chart, release the hinted rotation. One turn is spent and the score increases by 100. Repeat with pointer-cancel and the original board, turn and score must remain.
- Every pipe state, link, target and dry break is identifiable at 390×844 without colour alone.
- Original campaign, dated Daily and seeded Remix results match pre-remaster action logs.
- A press, hold, release and cancellation visibly distinguish all four states and retain exact turn counts.
- Full campaign, settings, save migration and offline reopen work with network disabled.
- Keyboard-only and touch-only completion of a chart are verified.

## 11. Known risks and outstanding dependencies

Produce the harbour pack as deterministic SVG layers with seeded paper grain, hand-authored pipe paths and offline FFmpeg/FM-synthesis buoy, creak and surf loops. Use only system typography until an OFL font is bundled. Detailed SVG texture can hurt low-end rasterisation. Validate contrast over all six backdrops and use a low-detail paint path on constrained devices.
