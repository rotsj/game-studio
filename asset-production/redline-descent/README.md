# Redline Descent production pack

Run the following from the repository root with the game’s locked npm dependencies installed. Python requires Pillow and NumPy. The game lock supplies Sharp’s SVG rasterizer. FFmpeg and ffprobe provide libopus encoding and file inspection.

```sh
python asset-production/redline-descent/build.py
python asset-production/redline-descent/sound.py
python asset-production/redline-descent/inventory.py
```

The build writes local art and sound to the game’s public/mine directory. The authored panel SVG lives directly in that directory. Fontsource supplied the shipped Latin WOFF2 subsets and OFL notices. The Fontsource package paths are files/barlow-condensed-latin-700-normal.woff2, files/ibm-plex-mono-latin-500-normal.woff2 and files/atkinson-hyperlegible-next-latin-400-normal.woff2. Their notices contain the original copyrights.

Each 2048×1024 stratum atlas pairs the service level with a transparent retaining-wall plane. The renderer holds one stratum, one rig/drone resolution tier, the guardian page and the hardware page. The cell-to-ID table and SHA-256 digests are in delivery.json.

The Foley masters are mono at 44.1 kHz. The split-stem scores and mono mine air masters are 48 kHz. The score’s left channel carries the baritone and bowed drum. Its right channel carries only percussion. Web Audio combines them in flight and fades the kick out in the chamber without restarting the musical figure. Opus decodes all three to 48 kHz. Variation selection uses presentation counters. The sound design and visuals never request randomness from the simulation host.
