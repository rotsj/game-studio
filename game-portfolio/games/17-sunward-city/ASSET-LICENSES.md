# Sunward City assets

Small Worlds Arcade created the building, shore-prop and landmark models, the fallback paintings baked from them, the terrain surfaces, two coastal prints, six charter papers, signs, seals, civic-life cutouts, effect atlas, installation icon, score and Foley for this game. The recipes and editable vector sources are included in this repository. No third-party artwork, recordings, performances or samples are incorporated. The original project material has no separate redistribution grant.

Work Sans is by the Work Sans Project Authors. IBM Plex Mono is by IBM Corp. Both families use the SIL Open Font License 1.1. The Latin WOFF2 subsets are unmodified files from Fontsource Work Sans 5.3.1 (400 and 700) and IBM Plex Mono 5.3.2 (500). The original license and copyright files accompany the runtime fonts in `public/coast/fonts/`. Source packages and checksums are recorded in `scripts/art/delivery.py` and `public/coast/inventory.json`.

Build the local artwork with Python, Pillow, NumPy, SciPy, the repository glTF writer and FFmpeg/libopus. From this game directory run `python scripts/art/models.py`, `python scripts/art/coast.py`, `python scripts/art/score.py` and `node scripts/icons.mjs`. The installation icon recipe uses the arcade's Sharp package. Run `python scripts/art/delivery.py` last to regenerate the inventory.
