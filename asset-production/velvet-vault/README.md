# The Midnight Auction

Run these recipes from this directory. They write runtime media directly to the game's scoped `public/auction/` folder. The synth also writes `src/cues.json`. The recipes require Python, NumPy, Pillow with WebP, librsvg, GDK Pixbuf, FFmpeg and ffprobe. The Foley recipe imports the existing production pack’s 48 kHz envelope and noise generators.

```sh
python3 treasury.py
OPENBLAS_NUM_THREADS=1 python3 workshop.py
python3 score.py
python3 catalog.py
```

## Materials and registration

The 48 original objects use their unchanged family and one-based contract ID. The six family plaques, rule readings and four tool engravings are drawn by the game. The 480×380 transparent sRGB object photos are centered above a common baseline at pixel 323. The 768×96 cabinet sheets hold eight 96 px cells in contract order with transparent margins. The selected lot uses one full photo. Thumbnails always use cabinet sheets.

The 768×1024 plate is cropped through its center. Each wing has a distinct lining and engraved border. A 512 px tile provides diagonal baize. The title case has its own full plate. The dice use six rounded-square mesh patches, a fixed directional light and recessed pip masks in local face coordinates. The 128 px poses and 768 px tumble atlas share a center. Face rows run one to six and the six columns finish with the idle die. Each clamp is 128×32, bottom-center registered. The two 128 px receipt seals sit side by side in one atlas.

## Playback

Each accepted reroll plays one of three cloth-damped rattles and shows six authored poses over 135 ms. A held die retains its bar. Closing a clamp rotates two clicks, opening it uses a release cue. Drawer, cash, chain, miss and receipt endings use separate attacks. All clips are mono AAC from a 48 kHz / 24-bit source. The offsets and durations in `src/cues.json` index one mechanism bank. Sound settings gate the projector bed and a maximum of four cue voices. The score has three 16-bar stereo arrangements at 80 BPM, with swung brushed noise, resonant bass and independently voiced piano. Each district loops after 48 seconds, the mono projector after 25. The miss/closure cue ducks score and room for 700 ms. Receipt endings are included in the bank. OS and game reduced-motion settings remove all tumbles, stamps and showcase shifts.

The object profiles, mesh, surface materials, composition and synthesized masters are original project work. No photographs, sampled instruments or downloaded fonts enter the pipeline. The runtime notice is in the installed scope. File dimensions, codecs and artifact hashes are recorded in [manifest.json](manifest.json).
