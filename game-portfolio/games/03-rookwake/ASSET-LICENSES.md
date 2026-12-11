# Rookwake asset provenance

The coastline plates, sounding lines, water cuts, rescue equipment, application mark, original score and harbour sounds are project work. No separate redistribution license has been assigned to that original material. All runtime media and font notices ship in the game scope.

| Material | Authored source | Runtime files |
| --- | --- | --- |
| Six linocut coastlines, bathymetric underprint, twelve water cuts and the installation badge | `scripts/press.py` uses the project's SVG helpers in `asset-production/tools/art.py`. Inkscape and Pillow render straight-alpha derivatives. | `public/plates/`, `public/icon.svg`, both application icons and the touch icon |
| Cutter, lantern, reef, lighthouse, ward and storm flag | Six editable 128-unit SVGs in `scripts/art/`. All actor pivots use the cell centre. The contact frames and surf use the same cuts. | Six individual SVGs and five eight-frame WebP strips in `public/plates/` |
| Current markers, bearings, action controls and logbook lettering | Original paths and layout in `src/art.ts`, `src/main.ts` and `src/style.css` | Game bundle |
| Nineteen Foley and signal cues, three weather loops, one concertina and low-string score | `scripts/harbour.py` uses the project's 48 kHz PCM and spectral synthesis primitives in `asset-production/tools/audio.py`. No recordings or samples were acquired. | `public/audio/*.ogg`. Each cue's seed, duration in samples, peak and loop flag are in `scripts/audio-inventory.json`. |
| Archivo Narrow variable, version 3.002 | Omnibus-Type. Unmodified `ArchivoNarrow[wght].ttf` from the Google Fonts distribution | `public/fonts/archivo-narrow.ttf`, SHA-256 `adbe027f625c8393ae0f6e174e32e233dda485bc3eda5153ce428275394ef97f`. [Source and SIL Open Font License](https://github.com/google/fonts/tree/main/ofl/archivonarrow) |
| IBM Plex Mono Medium, version 2.3 | IBM. Unmodified `IBMPlexMono-Medium.ttf` from the Google Fonts distribution | `public/fonts/plex-mono.ttf`, SHA-256 `a9b4c49bb299e05b5f6c481e7fb5e78943d2793249a0c8874ab574a2d1ea6755`. [Source and SIL Open Font License](https://github.com/google/fonts/tree/main/ofl/ibmplexmono) |

The two complete SIL Open Font License notices and copyright records are included in [archivo-OFL.txt](public/fonts/archivo-OFL.txt) and [plex-OFL.txt](public/fonts/plex-OFL.txt). The game loads the fonts locally.

The simulation uses the repository's packaged `@nullbound/core`. Its package notice applies to that software. Development dependencies and their versions are listed in the lockfile.
