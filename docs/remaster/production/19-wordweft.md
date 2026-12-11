# Wordweft

**Production specification** · `19-wordweft` · `/games/wordweft/`

[Gameplay assessment](../games/19-wordweft.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Retain all 120 stages/six books, regional spools, exact placement, legal across/down validation, stitch cost, pencil marks, correction/check/hint effects, crossing chain, assistance behavior, failure, daily, Remix, Sprint and lexicon/layout compatibility. Keep Vue, seed, versioned saves and offline dictionary.

## 2. Target player experience

Turn each puzzle into a calm craft table where regional letters feel like thread and a completed crossing visibly tightens a woven word.

## 3. Artistic direction

Set the puzzle into an illustrated textile worktable. Linen cream, indigo thread, saffron, madder and slate form regional identity. *Gorogoa* suggests handmade frame transitions and *A Little to the Left* suggests domestic clarity, without reproducing imagery. Use a high-legibility slab serif for letters and sans controls.

Look straight down at the loom. Light comes across the threads from the upper left and ends at each cell border. A placed letter sits on a solid woven patch, a pencil mark on open warp. Use Montagu Slab for the full alphabet and Work Sans for spools, constraints and actions.

## 4. Target technology and justification

Keep Vue and DOM/CSS grid. Its individual cells need stable accessible names and focus through redraws. Add SVG textile effects around the active cells.

## 5. Screen composition and interface

At 390×844, stage/stitches/chain occupy top 60 px, the square grid is central, and the active regional spool is a bottom semicircle with ≥44 px letter tokens. The selected cell has row/column and restriction indicators in a side chip. Keep the explicit Pencil/Pen control for free notes. Desktop adds clue/word status along the right. Cell pattern, stitch icon and text reinforce region/status beyond hue.

**Compact portrait.** At 320 px wide keep a 288 px grid, two 30 px stage/stitch rows, and a horizontally scrollable 48 px spool rail.

## 6. Asset inventory and production

| Collection | Requirement |
|---|---|
| Grid and spool | SVG woven-cell frames, six regional thread patterns, 64 px spool-letter tokens and rivet/wild/restriction symbols. Original vectors, inline for accessibility. |
| Book presentation | Six 1600 px WebP craft-table backdrops, chapter dividers and 9-slice linen panels. Local painted assets. |
| Feedback/UI | SVG stitch, chain, pencil, hint, check and timer icons. 96 px thread burst/flourish sprites. Attach to resolved cells. |
| Audio | Six soft Ogg worktable loops and 24 Opus thread pull, placement, crossing, error, hint, completion and Sprint cues. Local synthesized and algorithmically composed source recipes. |
| Alphabet and book production | Proof the complete letter set at 24 and 40 CSS px, including narrow I and wide W. Supply six bookplates at 512 px plus local SVG pencil/ink/locked overlays. Derive spool membership and available letters from the active puzzle. Keep lexicon data and its existing ENABLE notice available in the offline package. |

**Music and ambience.** Six 40 s Ogg/Opus book loops crossfaded on book entry. Six 50 s loom/worktable ambience loops while a grid is active. 24 mono Opus thread, placement, knot, hint and completion effects triggered by rule output. Generate the books from kalimba-like partials, muted-string resonators and filtered shuttle clicks. A pencil mark makes graphite on linen, a paid stitch sounds like thread pulled taut, and the completed-word motif resolves only after validation.

**Interface assets.** Host local OFL slab-serif letter and sans UI WOFF2. Deliver editable SVG woven cells, spool tokens, stitch icons and focus/high-contrast variants.

## 7. Animation and audiovisual feedback

Cell and spool select acknowledge inside one frame. A legal placement threads into cell over 150 ms, then crossing gains its chain stitch after validation. Invalid placement shows a 90 ms knot and reason label. Checks/hints visibly consume stitches before reveal. Completion traces completed words one at a time without delaying state. Sprint timer stays stable, while reduced motion uses colour/pattern change only.

**Event sequence.** A spool tap highlights within one frame, a valid letter threads in over 150 ms, a rejected crossing knots with a reason label, pencil/erase use quiet graphite cues, check and hint deduct stitches before reveal, chain stitches tighten after validation, Sprint ticks without moving, and completion traces words only after the solved state.

## 8. Technical implementation boundaries

Keep lexicon JSON, layouts, topology, save version and validation exactly aligned. Never infer legality from an animation. Bundle all language data locally and preserve subpath worker/cache operation. Do not make a decorative clue area hide the grid on mobile.

Vue render-function UI/save key `wordweft-save` are `src/main.ts`, game rules are `src/sim/rules.ts`, topology `src/sim/topology.ts`, layouts `src/campaign-layouts.json`/`src/grid-library.json`, and lexicon `src/lexicon.json`.

## 9. Performance and offline requirements

First launch ≤7 MiB, installed ≤11 MiB, decoded assets ≤24 MiB, ≤150 files, cell acknowledgement ≤50 ms and 60 fps on grid transitions. Dictionary remains available immediately offline.

## 10. Acceptance criteria

- Select the opening spool A. The first blank receives A. Repeat with Pencil active and confirm a free note in place of paid placement. Restore the saved grid and verify its next check cost.
- Opening A placement retains 11 stitches and present legality state.
- Six books, regional spools, restrictions, pencil marks, chain and Sprint state have distinct readable treatment.
- Grid, selected cell, spool and stitch budget are simultaneously usable at 390×844.
- Existing saves and daily/Remix results restore against the same lexicon offline.
- Keyboard, touch and reduced-motion flows complete a stage with equivalent rule state.

Preserve `tests/rules.test.ts`, `tests/gameplay.spec.ts`, `tests/persistence.spec.ts`, `tests/determinism.spec.ts`, `tests/overhaul.spec.ts` and `tests/smoke.spec.ts`. Assert first A placement and stitch count, exact lexicon checkpoint restore, daily/Remix constraints, offline dictionary availability, and 320×568 readable token/cell targets.

## 11. Known risks and outstanding dependencies

Generate bookplates, thread marks and textile textures from editable vector weave and seeded fiber layers, use system typography until a bundled OFL subset exists, and synthesize loom cues offline. The lexicon must remain an exact compatible build artifact. Proof letterforms and spool marks against the complete shipped alphabet and the largest live grid.
