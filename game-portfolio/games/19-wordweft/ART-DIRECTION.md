# Wordweft textile studio

Two facing birds flank a chapter motif in a counted-thread sampler. Each crossing of the embroidery has an under-thread, an upper strand, a highlight and a slightly irregular end. Each of the six books pairs its sampler with a worktable holding a bobbin, needle and folded cloth. The covers, book dividers, pause screen and results use the same physical pieces.

The playing frame looks straight down on a wooden loom. Empty cells expose the warp. Inked letters sit on woven linen. The bottom seam carries a repeating stitch specific to the region, and a live region letter gives the same information. The upper right holds rivets and numbered mirror pairs. Dots and bars mark vowel and consonant restrictions. The selection chip names the active constraint.

Montagu Slab carries the alphabet and headings. Work Sans carries quantities, actions and instructions. The current bookplate, stitch count, chain and pause control share a compact indigo band. Desktop places the spool and crossing ledger beside the loom. Portrait keeps the spool under it, with a single scrolling row of letters on narrow phones.

## Production sources

Run from the game directory with Python, Pillow, NumPy and FFmpeg installed.

```sh
python3 scripts/studio/textiles.py
python3 scripts/studio/sound.py
python3 scripts/studio/fonts.py /path/to/fontsource-archives
python3 scripts/studio/inventory.py
```

The font importer expects the two Fontsource 5.3.1 tarballs. Samplers and tables rebuild locally from fixed coordinates and seeds. Each book pairs a 40-second muted-string and kalimba score with a 50-second shuttle bed. The 24 one-shot cues rotate repeated contact sounds independently of puzzle randomness. The original masters can be regenerated from the synthesis score. [Asset manifest](scripts/studio/inventory.json) · [Licenses](ASSET-LICENSES.md)

Inline SVG supplies six bobbins, six edge patterns, the 64-unit token, tool and restriction marks, and the 96-unit validated crossing flourish. Markup, labels and hit areas follow the active puzzle. [Editable vector source](src/textile.ts)

After building and starting a local preview, capture the five native CSS-pixel compositions and the 24/40 px alphabet proof with `node scripts/studio/review.mjs http://127.0.0.1:4328/ final`. The command also records an uninterrupted first weave. Run `node scripts/studio/verify-scope.mjs` to exercise the finalized arcade route with its actual navigation, CSP and service worker. Evidence stays in the ignored local evidence directory.
