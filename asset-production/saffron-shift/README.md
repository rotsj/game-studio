# The Evening Bistro

This is the original production source for Saffron Shift. The shared asset manifest contains representative material for four other titles. The bistro has its own complete, game-scoped inventory. [Manifest](manifest.json)

## Rebuild

Use Python 3, Pillow, NumPy, Inkscape and FFmpeg with the AAC encoder. From this directory run the commands below. The SVG and 48 kHz synthesis helpers come from the repository's asset-production tools. Each command writes only the Saffron Shift pack or its launcher icons.

```sh
python paint.py
python kitchen.py
python finishes.py
python score.py
python inventory.py
```

- `paint.py` draws the twelve recipes from clipped silhouettes, layered vegetables, bread folds, garnishes and a shared ceramic rim. The ID's station selects a WebP sheet. Its column selects the dish. Four ticket cells are 96 px, the three working rows use 160 px cells, and each two-by-two book sheet holds 384 px plates.
- `kitchen.py` paints the three 512×768 cutaways and a 900×1100 evening pass with a hand-lettered shop sign. The 960×168 order rail, four-frame steam, plate and towel strips, launch icons, district light colors and interface marks complete the kitchen. The hardware remains on the counter as tickets arrive and leave. Appliance, ticket, equipment, blackout and clean markers are bound in the game views.
- `score.py` writes a 15-call mono bank, five four-second room/appliance layers and three stereo arrangements. Plucked-string envelopes, hand percussion, resonant metal, shaped noise and deterministic seeds are the complete source. The source sample rate is 48 kHz. [Score durations and audio offsets](audio.json)
- The catalog records the SHA-256 and byte length of every runtime media file. Cooker states use the same food identity as the book and ticket. A scored, darkened cut appears on actual burns. Deadline failures use their own text call.

All recipes, illustrations, launcher artwork, sound recordings and compositions in this pack are original Small Worlds Arcade project material, redistributable with the game. No third-party media or external font is required. The game uses installed sans, serif and monospace families.
