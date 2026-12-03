# The Ninth Seal — art direction

## Oxblood & Brass Archive

The game is a mahogany tabletop archive: a brass-riveted dossier binder rests above layered vellum records, pinned evidence, red thread, and wax seals. The visual system is deliberately restricted to this five-color LUT:

| Token | Hex | Role |
| --- | --- | --- |
| BG | `#1f1412` | deep mahogany field and recesses |
| SURFACE | `#2f1f1b` | aged oxblood leather panels |
| INK_PRIMARY | `#f0e4ce` | vellum, readable body copy, opened records |
| ACCENT | `#c99b42` | burnished brass rules, tabs, and distinction |
| ALERT | `#b83227` | wax seals, integrity, contradiction and risk |

Transparent brass rules and the prescribed warm vignette shadow (`0 6px 18px rgba(0, 0, 0, 0.45)`) are derived treatments, not additional palette colors.

Display text uses `Garamond`, `Baskerville`, then `Georgia`; case numbers, conclusion selectors, evidence labels, and ledger telemetry use `ui-monospace`. Documents and controls use 4px clipped corners, a brass border, and the double-rule inner outline (`1px solid rgba(201, 155, 66, 0.28)` with `outline-offset: -5px`). The surfaces use a warm vignette rather than a hard offset shadow.

## Binder layout

The portrait game screen follows the required **Tabbed Dossier Binder + Split-Pane Evidence Inspector** pattern:

- A compact header and brass-riveted `Records` / `Compare` / `Seal` tab strip sit above the case title, integrity, banked score, and 12-file progress line.
- The scrollable upper inspector switches among a two-column evidence pinboard, two-record comparison desk, and stage/ledger seal view.
- The lower pinned deduction drawer holds the selected conclusion, evidence landing slots or theories, then the chain, bank, and wager controls.

Records animate only as interaction feedback: a first-pair brass pulse and ghost hand appear before the first valid move, cards lift on press, and a held record previews in its supporting evidence slot. The cue disappears after first touch. Reduced-motion mode disables these effects.

## Original artwork

`src/art.ts` contains the local SVG source for the title tabletop, six evidence motifs, wax seal, and ghost hand. The motifs are correspondence, a register, diary, ink bottle, station clock, and witness file; they remain abstract enough to support each dossier without borrowed imagery. The application icon is an original brass-framed IX wax seal; PNG icons are rasterizations of that local SVG. No reference screenshots, external images, or downloaded fonts ship with the game.
