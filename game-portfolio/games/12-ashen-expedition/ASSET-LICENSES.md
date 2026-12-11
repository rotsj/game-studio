# Ashen Expedition art and sound

The architectural etching, five stone plates, character and creature masters, compasses, lantern mask, binding, satchel engravings, seal marks and installation icon are original project material. Their editable paths, palettes, registration points, procedural hatch rules and seeds are under `scripts/art/`. All music, ambience, motifs and Foley are original offline synthesis. The signal recipes and their optional 24-bit PCM masters use the repository's `asset-production/tools/audio.py`. No sampled performances or external compositions are incorporated. The repository assigns these original assets no separate redistribution license.

The unmodified Latin WOFF2 exports are from the `@fontsource/castoro` and `@fontsource/source-sans-3` 5.3.2 distributions. Both are distributed under SIL Open Font License 1.1. Castoro regular supplies the book typography. Source Sans 3 regular and semibold supply controls, numerals and status. Original copyright notices and licenses ship in `public/type/` and are linked from Credits.

## Reproduction

Run the following commands in the game directory with Python, Pillow, NumPy, Inkscape and FFmpeg with libopus available. The static production build already contains the exports and requires none of the art tools.

```sh
python scripts/art/landscape.py
python scripts/art/terrain.py
python scripts/art/figures.py
python scripts/art/reliquary.py
python scripts/art/icon.py
python scripts/art/soundtrack.py
python scripts/art/inventory.py
```

Pass `--masters .cache/pcm` to the soundtrack command to retain the lossless sources. The inventory includes export hashes, authored sources, dimensions, tile orders and pivots. The audio index gives loop lengths and reference levels. Font exports and licenses can be reproduced by extracting `package/files/<family>-latin-<weight>-normal.woff2` and `package/LICENSE` from the two pinned Fontsource packages.

[Export manifest](scripts/art/inventory.json) · [Audio index](scripts/art/audio-index.json) · [Castoro license](public/type/castoro-OFL.txt) · [Source Sans 3 license](public/type/source-sans-3-OFL.txt)
