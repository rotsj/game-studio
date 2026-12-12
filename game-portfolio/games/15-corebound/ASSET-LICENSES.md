# Corebound production media

The cutaway, shafts, mineral plates, magma heart, thermal strata, drill, probe, fragments, module badges, sight, hardware frames and installation icon are original Corebound artwork. The audio comprises original struck-stone and mechanical impact synthesis, pitched scores and thermal noise beds. All components can be recreated locally. The repository's ownership convention applies to these project assets. The game uses no external runtime media service.

| Runtime assets | Production sources and mapping |
| --- | --- |
| Eight shafts and eight mineral sheets | `scripts/production/geology.py` shades seeded fracture fields, inclusions, planar facets and ridge profiles. Two 128 px faces per mineral role and three damage rows use fixed cell pivots. |
| Core and menu | The same recipe generates three 512 px health stages and the 1100×680 Cinder Shelf cross-section. |
| Equipment and HUD | `scripts/production/instruments.mjs` defines the 12 editable SVG badges, double-shot insignia, Launcher, 256 px probe, gear-keyed sights, four-particle atlas, thermal mask, standard/Overdrive wake atlas and two nine-slice frames. The rig plate atlas is ordered by the unchanged tool IDs. `public/icon.svg` and `scripts/icons.mjs` supply the installed artwork. |
| Cavern audio | `scripts/production/resonance.py` contains every seed, pitch, pulse, envelope and duration. Source masters are 24-bit mono at 24 kHz. FFmpeg encodes Ogg/Opus VBR at 20 kb/s score, 16 kb/s ambience and 34 kb/s cues. The 45 s and 60 s periods each span a whole number of phrases or oscillator cycles. The Opus loop lengths at 48 kHz are 2,160,000 and 2,880,000 samples. |
| Local type | Unmodified Latin WOFF2 exports from `@fontsource/barlow@5.3.1` (Google Fonts v13, Medium and Bold) and `@fontsource/space-mono@5.3.1` (Bold). Both use the SIL Open Font License 1.1. Complete author notices and terms ship in `public/fonts`. [Barlow](https://github.com/jpt/barlow) · [Space Mono](https://github.com/googlefonts/spacemono) |
| Runtime libraries | The original Matter.js and local nullbound package versions remain pinned by this game's lockfile. The offline notice includes the Matter.js MIT license. |

The file inventory records byte counts, SHA-256 digests, raster dimensions, atlas registration, role mapping and audio loop lengths. [Inventory](scripts/production/inventory.json) · [Offline notice](public/NOTICE.txt)

The exports used Python 3.12.14, NumPy 2.3.5, Pillow 13.0.0, SciPy 1.17.0, FFmpeg 7.1.5 with libopus, and Sharp 0.35.5 from the game lockfile. Run the following from the game directory with those tools installed.

```sh
python scripts/production/geology.py
python scripts/production/resonance.py
node scripts/production/instruments.mjs
node scripts/icons.mjs
python scripts/production/inventory.py
```
