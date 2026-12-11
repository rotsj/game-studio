# Tideglass asset notices

The harbour plates, waterworks fittings, chart engravings, interface icons and synthesized sound bank are original project material. They are distributed with Tideglass. The project assigns no separate license for reuse of that material.

| Collection | Source and delivery records |
| --- | --- |
| Glass, ceramic, brass and chart frames | The chart kit reuses the project's Phase 2 fitting masters and extends them with six frame engravings, target states, effects and the four-way junction. [Chart recipe](../../../asset-production/tideglass/chart-kit.py) |
| Six harbours, rain, fog and spindrift | Seeded vector cuts, maritime illustrations and the 2048 × 1024 AVIF print process. [Harbour recipe](../../../asset-production/tideglass/harbours.py) |
| Interface and install icons | Original vector masters, the 24, 32 and 48 px icon sheets, and launcher raster exports. [Insignia recipe](../../../asset-production/tideglass/insignia.mjs) |
| Maritime audio | Synthesized 48 kHz mono Ogg Opus. The bank includes two ambience stems and a 16-bar celesta and harmonium score. [Synthesis recipe](../../../asset-production/tideglass/audio_recipe.py) · [Seeds, PCM masters and encoded checksums](../../../asset-production/tideglass/audio/runtime-cues.json) |
| Complete asset register | Source path, game use, byte length, checksum and applicable registration information. [Delivery manifest](../../../asset-production/tideglass/delivery.json) |

## Fonts

The game bundles unmodified Latin WOFF2 subsets from Fontsource packages at version 5.3.1. Barlow provides reading text, Barlow Condensed provides mechanism labels and the title, and Spectral sets chart and district names. Each family ships with its original SIL Open Font License 1.1 notice. [Barlow](public/type/barlow-OFL.txt) · [Barlow Condensed](public/type/barlow-condensed-OFL.txt) · [Spectral](public/type/spectral-OFL.txt)

## Runtime code

The local vendor package `@nullbound/core` 0.1.1 supplies the simulation kernel. Its package declares `UNLICENSED`. The shipped notice reproduces its copyright statement. Development tools and their licenses are identified in the package lock and the packages themselves. [Kernel notice](public/licenses/nullbound-core.txt)
