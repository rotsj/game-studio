# Ricochet Radio asset notices

The RR–21 receiver, station beds, faceplate engravings, hardware, symbols and launcher icons are original project artwork. The six idents, two transformer-room beds, tuned notes and mechanical recordings are original project compositions and synthesis. These assets ship with Ricochet Radio. The project assigns no separate license for reuse. Every runtime file resolves inside the game scope.

Instrument Sans is by the Instrument Sans Project Authors, copyright 2022, under the SIL Open Font License 1.1. The game includes the unmodified Latin variable-weight WOFF2 from Fontsource Variable Instrument Sans 5.3.1. [Font license](public/cabinet/Instrument-Sans-OFL.txt)

## Reproduction

Run these commands from the game directory with Python 3, NumPy, Pillow, Inkscape and FFmpeg with AAC encoding. The recipes use the repository’s shared SVG geometry and 48 kHz audio synthesis helpers. No runtime asset service or account is required.

```sh
python3 scripts/production/cabinet.py
python3 scripts/production/broadcast.py
python3 scripts/production/inventory.py
```

The audio recipe writes uncompressed mono effects and stereo music/room PCM masters under `.cache/masters`. The shipped mechanics bank contains the individual cue offsets and lengths listed in the cue map. The hardware frame map records source-pixel bounds and pivot coordinates. The cabinet recipe traces frame geometry, routes etched conductors, punches the grille, lights the receiver and applies deterministic material grain. Live contact surfaces use Matter vertices. [Hardware pivots](src/hardware.json) · [Cue markers](src/cues.json) · [Hashes, dimensions and codec inventory](scripts/production/inventory.json)
