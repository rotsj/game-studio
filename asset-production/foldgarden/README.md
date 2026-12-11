# Foldgarden studio recipes

Run the following from this directory using Python with NumPy and Pillow. FFmpeg needs the local Opus encoder. Runtime outputs go directly into the game’s public folder.

```sh
python sculpt.py
python surfaces.py
python icon.py
python sound.py
python inventory.py
```

To refresh type, supply a directory as the sole argument to `surfaces.py` containing the two unmodified Fontsource archives `fontsource-montagu-slab-5.3.1.tgz` and `fontsource-nunito-5.3.1.tgz`. Normal builds use the packaged WOFF2 files and licences.

The uncompressed GLB contains the 18 modular ceramic fittings and 24 botanical or stone variations as named meshes. A game reads this fixed subset of GLB 2.0 and instances the modules with shared gallery materials. The cover and launcher bake those same shapes. The 1024-square slip, normal and roughness maps share UVs. Six 2048 × 1024 landscapes use predetermined chapter palettes. The 320 × 256 effects atlas contains four horizontal rows of five frames. The 24 Ogg cues and six 90-second loops use seeded, offline synthesis at 24 kHz. All art and audio generation stays outside the deterministic simulation. [Pivot and module inventory](anchors.json) · [File inventory](delivery.json)
