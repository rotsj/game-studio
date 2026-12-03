# Art direction

## Loom & Indigo Textile

Wordweft is a warm-linen word loom: indigo thread rules, a physical crossword weave, terracotta and kingfisher thread accents, and Georgia letterforms. The interface uses only this content LUT:

- `#f5efe4` — unbleached linen background
- `#e8dfd0` — woven canvas surface
- `#1e2433` — indigo ink and stitched edges
- `#c85a32` — madder terracotta accent
- `#2b7a78` — kingfisher teal alert/accent

`#c9bda8` is the single required exception: the `0 2px 0` tactile lip under letter tiles. Tiles use 6px corners and a 1.5px indigo stitched border. No other visual colors are part of the game system.

The portrait HUD places the horizontal spool-selector ribbon below the header, the woven crossing grid at center, and a two-row touch letter tray with Pencil, Check, and Undo controls at the bottom. Each spool also carries a letter identifier and remaining-count label, so meaning is never color-only.

The title, loom, spools, ghost hand, and PWA icon are original inline SVG artwork. The first play frame has no instruction modal: its selected valid cell shows a faint letter preview, the ghost letter pulses above its matching highlighted tray tile, and the illustrated hand retreats after the first touch. Touching a tile gives immediate lift/press feedback; holding an available letter previews it in the selected cell. Reduced-motion preferences suppress decorative motion.

Small portrait layouts retain safe-area padding and thumb-reachable controls. The grid and letter buttons preserve a 44px-or-larger hit target.
