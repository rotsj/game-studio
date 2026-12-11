# Greenbank Pottery

The runtime delivery is local to [Kilnkeeper](../../game-portfolio/games/02-kilnkeeper/public/). The font names and rights notices are in [the game's asset ledger](../../game-portfolio/games/02-kilnkeeper/ASSET-LICENSES.md). The studio, vessels, motifs and sample recordings are original project material.

## Reproduction

Use Python 3, CairoSVG, Pillow with AVIF and WebP support, NumPy, libcairo and FFmpeg with libopus. Production used CairoSVG 2.9.1, Pillow 13.0.0 for the illustration plates and 48 kHz mono PCM masters for the recordings. The package uses the portfolio's SVG primitives and WAV mastering helper.

```sh
python3 asset-production/kilnkeeper/build.py --masters .cache/kilnkeeper-masters
python3 asset-production/kilnkeeper/build.py --inventory-only
```

The [360 transparent 512 px WebP masters](vessel-masters.zip) are packaged outside the runtime installation. To repack the UI atlases from their extracted directory, run `python3 asset-production/kilnkeeper/vessels.py --plates DIRECTORY`.

Each release includes two pinned Fontsource 5.3.1 Latin weight-axis subsets. To reproduce the font copy, pass `--fonts DIRECTORY` containing the two original `fontsource-variable-{family}-5.3.1.tgz` packages. Normal game builds read the checked-in files.

## Registration

| Set | Content mapping |
| --- | --- |
| Vessel bodies | Cups alternate beaker and handled mug, bowls alternate basin and footed forms, and vases alternate bottle and urn. Within each family the next pair of profiles advances through four mould and slip variants. The catalogue walks the twelve authored shelves once and retains their original shape, glaze and heat. |
| Plates | Each of 18 form/glaze sheets contains four rows of 128 px cells. Columns 0–4 are raw, exact, near, cracked and finished. Columns 5–10 are the six registered firing frames. Every form rests on the same foot line. PNG is the 2× fallback for a typical 64 px shelf image. The optional master export writes all 360 state images at 512×512. |
| Studio | Three 2048×1365 AVIF cutaways follow the four-commission chapters. The four glaze-room cuttings rotate with commission position in the chapter. Two registered SVG door plates, a 16-frame ash strip and a sheet of 28 ink tools accompany the cutaways. |
| Sound | The clay contact and selection sounds, stoke, vent, fire latch, exact, near, crack, synergy, win and fail each rotate two independent takes. The kiln/rain room beds and two marimba arrangements each loop 75 seconds. A batch introduces the marimba at the underlying room clock position. Sources use the 68 BPM grid. |

[Per-file sizes and SHA-256 digests](delivery.json) · [Cue levels, durations and sample loop bounds](audio.json) · [Runtime body mapping](../../game-portfolio/games/02-kilnkeeper/src/bench/catalog.ts)
