# Lucky Factory asset provenance

The factory illustrations, enamel badges, machine plates, actuator sheets, workshop backdrops, seals, receipt ornaments and installation icons are original project material created for this game. The score, room tone and mechanical Foley are original local synthesis. No separate redistribution license has been assigned to project originals. React and React DOM retain their MIT license.

The Archivo Black and Archivo Narrow families are by Omnibus-Type. IBM Plex Mono is by IBM. The Latin WOFF2 subsets come from Fontsource packages and retain the SIL Open Font License 1.1. The runtime includes one upstream copyright and license file for each family in `public/type/`.

## Rebuilding the assets

From the game directory, run `python3 scripts/catalogue/art.py` with Pillow and Inkscape. It emits the SVG symbol master, the SVG press illustration, three 2048 × 1024 WebP workshops, a 16-column live badge sheet, ten transparent WebP actuator pages, paper and flow assets, and the PWA icons. Each actuator page has four scope rows and four 64 px poses per row. The 130 symbol IDs map directly to the parts, machines, starters and charters displayed by React. Their nominal vector output sizes are recorded in the manifest.

Run `python3 scripts/catalogue/audio.py` with NumPy and FFmpeg/libopus for the mono 48 kHz score and mechanical bank. The audio ledger lists seeds, source PCM hashes, durations, pitched components and loop status. Run `python3 scripts/catalogue/fonts.py <package-directory>` on Fontsource tarballs for Archivo Black 5.3.1, Archivo Narrow 5.3.1 and IBM Plex Mono 5.3.2 to restore the vendored fonts and notices.

Finally, `python3 scripts/catalogue/inventory.py` records SHA-256, byte length, raster geometry, nominal icon sizes and provenance for each export. All production assets ship locally. The build reads the exported files without running the authoring tools.
