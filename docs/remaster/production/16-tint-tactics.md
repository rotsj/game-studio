# Tint Tactics

**Production specification** · `16-tint-tactics` · `/games/tint-tactics/`

[Gameplay assessment](../games/16-tint-tactics.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Keep one-cell swipe resolution, 1+2→3 then equal-value doubling, anchors, glass, wilds, lane closures, rotating input directions, 48 authored boards, par/stars, unlimited undo, worker hints, deterministic daily, endless next tile and move-limit failure. Preserve SVG coordinates, gesture cancel semantics, saves and keyboard/buttons.

## 2. Target player experience

Make each move feel like arranging translucent pigments in a miniature laboratory, with a satisfying proof of why a merge succeeded and an immediate sense of the remaining puzzle pressure.

## 3. Artistic direction

Render the grain of gouache, cut edges of glass and patina of brass drafting tools. Values are inked pigments with unique geometric marks, glass is cloudy blue, anchors are brass pins and closures are rotating stencil gates. *Mosaic* is relevant for tactile tile hierarchy, and *Baba Is You* for rule clarity. Build an original visual language. Use an open rounded sans throughout.

Keep the camera square to a printmaker’s ink slab. A thick opaque edge belongs to a movable block, a brass screw to an anchor and a clipped translucent corner to glass. Use a rounded sans (Nunito) and optically centered tabular numerals, with open shapes for 3, 6, 8 and 9.

## 4. Target technology and justification

Keep TypeScript, DOM and inline SVG. The game is discrete and SVG makes board geometry, focus and high-contrast modes directly accessible. No game engine is warranted.

## 5. Screen composition and interface

At 390×844, goal/par/moves take the top 64 px, board is central square, and four 56 px directional buttons live below with Undo/Hint on a secondary row. Drag preview shows direction and predicted movement before release. Tile symbol, value and pattern survive colourblind modes. Desktop places the existing board objective, next-tile information where applicable and hint controls beside the play surface. Hints never obscure the board or disable undo focus.

**Compact portrait.** At 320 px wide use a 288 px board and four 52 px arrows in a single row, with Undo/Hint below.

## 6. Asset inventory and production

| Collection | Requirement |
|---|---|
| Tiles and constraints | SVG masters for all authored values and a live numeral that also fits larger endless merges, anchor, glass, wild, closure and arrows, exported as inline symbols. Normal, focus, predicted and high-contrast variants. Authored vectors. |
| Board surfaces | Six 1600 px WebP paper/paint backgrounds and stencil overlays, one family per campaign book. Decorative and clipped outside cells. |
| Interface/effects | SVG star, par, undo, hint and move icons with 48–96 px pigment splash elements. Local vector production. |
| Audio | 18 Opus brush, glass, merge, blocked, star and hint sounds plus six 30–45 s Ogg loops. Original sound design. |
| Rotating rules and hint | Author four directional stencil plates, an axis/lane shutter, breakable glass with a fractured state, and a patterned wild swatch. Deliver a single 48-unit SVG symbol library with a live turn indicator keyed to the board. Show an unfilled arrow for preview, a solid one for the returned hint. |

**Music and ambience.** Six 35 s Ogg/Opus book loops crossfaded between campaign families. Six 45 s paper-and-brush ambience loops while puzzle is active. 18 mono Opus brush, glass, merge, blocked and star effects triggered from reducer results. Original sound design. Score each family as a small variation for plucked strings, brush on paper and tuned glass. Leave a rest before the last beat of each loop so a legal merge or a dull blocked swipe is easy to hear.

**Interface assets.** Ship locally subset OFL rounded sans WOFF2. Provide editable SVG symbols, direction controls, stencil panels and focus/high-contrast/disabled variants.

## 7. Animation and audiovisual feedback

Pointer move previews legal vector immediately. On release, cells translate 140 ms, collision/merge resolves at their actual rule destination, and the result blooms 110 ms. Glass fractures only after the rule change. A blocked swipe gives a 70 ms direction nudge and muted knock. Hint uses a single 400 ms outline pulse, while Undo reverses displayed transition without claiming simulation rewind beyond existing state. Reduced motion swaps travel for crossfade.

**Event sequence.** A released swipe moves cells for 140 ms, a 1+2 merge makes a wet pigment pop, equal merges use a brighter chord, glass shatters only after rule resolution, closure rotation clicks into its new direction, hint outlines one legal vector, and exhaustion dries the board before its returned failure.

## 8. Technical implementation boundaries

The worker hint contract, puzzle JSON, par routes and input cancellation must remain exact. SVG animation observes reducer output and never changes tile order. Preserve existing PWA scope, save format and no-network play.

This is TypeScript/Vite DOM plus inline SVG, with UI in `src/main.ts`, rules in `src/sim/rules.ts`, topology in `src/sim/topology.ts`, hints in `src/hints.ts`, puzzle data in `src/puzzles.json`, and retained key `tint-tactics-save`.

## 9. Performance and offline requirements

First launch ≤4 MiB, installed ≤7 MiB, decoded visuals ≤16 MiB, ≤90 files, 60 fps transitions and <80 ms swipe-preview response. Hints retain existing bounded worker limits.

## 10. Acceptance criteria

- Press Up on the opening table. The move count changes from zero to one, then Undo restores the original grid. Reapply Up using the swipe path and compare every tile value and closure direction.
- Each rule object has icon, label, pattern and tutorial demonstration.
- The first Up move retains its rule result, par and move count.
- A player can distinguish target, moves, input direction, anchors, glass and predicted merge at 390×844.
- Undo, hints, daily and saved boards behave identically offline in full/reduced motion.

Extend `tests/rules.test.ts`, `tests/gameplay.spec.ts`, `tests/persistence.spec.ts`, `tests/determinism.spec.ts` and `tests/screenshots.spec.ts`. Assert cancelled swipe does nothing, all 48 contracts/par solutions remain unchanged, worker hint does not mutate state, and 320×568 targets remain reachable offline.

## 11. Known risks and outstanding dependencies

Generate paint texture, stencil and stamp variants from seeded pigment fields and SVG masks, and synthesize brush, tile and result cues offline. Higher values need symbols that remain distinct at small cells. Proof the proposed stencils with the current worker’s returned direction and the largest endless values on a physical phone.
