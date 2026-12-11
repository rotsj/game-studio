# Bramble Atlas production sources

Run from the repository root after installing the locked Bramble Atlas dependencies. The visual renderer resolves Sharp from the game lockfile. The offline music renderer requires Python, NumPy, SciPy and FFmpeg with libvorbis. Pillow requires WebP animation and AVIF support.

```sh
python asset-production/bramble-atlas/remaster/build.py
python asset-production/bramble-atlas/remaster/music.py
python asset-production/bramble-atlas/remaster/inventory.py
```

The plate recipe calls the representative pack’s botanical and landscape drawing functions. Each additional specimen declares its actual card ID, plant structure and pigments. The character port is 320 × 240 with a shared floor near 87% height. The 1024 × 768 animated clips contain six frames apiece. Still plates, low-memory screen derivatives and mounted hand images have separate files. The original effect strips have four consecutive 128 px cells. Family borders are generated SVG. The small seal and paper grain are authored directly in the game.

Each biome has an original 72-beat arrangement at 48 bpm. Exploration combines continuously synthesized wind, plucked strings and reed. An independently mixed combat part shares its tempo and length. Every cue uses a fixed numerical seed. The two inventories record delivered checksums, dimensions or duration and rule ownership. The essential typefaces and their OFL notices are bundled in the game’s type directory. [Game asset provenance](../../../game-portfolio/games/04-bramble-atlas/ASSET-LICENSES.md)

To regenerate the browser proof, run `npm run build` then `node scripts/press-proof.mjs` in the game directory. Set `CHROMIUM_PATH` when testing with a locally installed Chromium. The script runs the actual arcade finalizer on one temporary copy and exercises the installed subpath with its production CSP.

Run `node scripts/press-icons.cjs` in the game directory to rasterize the authored fieldbook icon at its three PWA sizes and bake the journal’s repeating paper grain.
