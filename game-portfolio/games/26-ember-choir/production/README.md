# Ember Choir source cartoons and recordings

Run the following in the game directory with Python 3, NumPy, Pillow, Inkscape, FFmpeg and ffprobe. All paths resolve relative to the source files. The asset generator uses a fixed decorative seed, independent of gameplay.

```sh
python3 production/glass.py
python3 production/score.py
python3 production/inventory.py --check
```

After intentional art or arrangement changes, run `python3 production/inventory.py` to refresh the fingerprints.

The glass recipe authors the voice silhouettes, inner cuts, sung expressions, objective mounts, twelve-petal rose, seven lancets, gallery stalls, perspective paving and masonry arches. It rasterizes layered SVG cartoons to transparent 144 px voices and a 768 × 1024 nave, and calls `panes.py` to bake four cut orientations for each of four glass hues. The 512 px grain plate is the material master. Only baked panes are needed while tracing. Shield, crowned boss, flame, cage, pierced seal and lever ornaments use separate outer plates. The numeral cradle stays live.

The score recipe writes six 64-second stereo movements at 48 kHz. Each transposes and rearranges the organ bass and answering vowel phrase. A separate eight-second room bed and mono cue reel share the same clock. Use `--masters PATH` to retain the generated 24-bit PCM masters. The game streams the visible family's AAC-LC recording and room bed. The cue reel is decoded once and supports at most six overlapping transients. All material was authored for this game. File fingerprints and geometry are recorded in [inventory.json](inventory.json).
