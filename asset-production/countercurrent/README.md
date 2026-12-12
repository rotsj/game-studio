# Countercurrent river editions

The earlier Harbor Wake sample uses the game source paths from commit `16981b2`. Its alignment check runs that revision’s Canvas renderer against the sampled GLBs. [Sample renderer](source/phase2-canvas-river.ts) · [Alignment check](validate.mjs)

Run the following from the Countercurrent game directory after `npm ci`. The output stays inside the game and this recipe directory. Python needs NumPy, SciPy and Pillow built with AVIF and WebP support. FFmpeg needs the Vorbis encoder. Node with TypeScript stripping reads the real gate and obstacle definitions.

```sh
python ../../../asset-production/countercurrent/production.py
python ../../../asset-production/countercurrent/score.py
python ../../../asset-production/countercurrent/inventory.py
```

The six reaches use fixed local seeds for their cliffs, grasses, daymarks and pigment. Each course has an embedded-buffer glTF, three PNG maps and its matching AVIF orthographic tile. The glTF includes a water mesh, gate plane anchors and collision-map IDs. The browser instances repeated meshes and tiles, and applies the same height shear used by the CPU bake. Only the current course needs decoding. [Course-plane export](projection.json)

The `regatta.gltf` scenes isolate the three hulls, two post types and four obstacles. Its eight named steering poses also index the race sprite sheet. The fleet view uses 768-pixel model portraits. The 24 wake phases pack six columns of 512-pixel cells.

Each musical arrangement has three 80-second mono stems. They start together at the same audio-clock point. Charge and remaining distance change their mix. Effects are separate 48 kHz mono Ogg Vorbis files. [Cue and loop manifest](../../game-portfolio/games/05-countercurrent/public/audio/score.json)

The programme cover and interface icons are hand-drawn in TypeScript/SVG. The install SVG is the source for all three PNG icons. Inkscape exports with `inkscape public/icon.svg -w 192 -o public/icon-192.png` and the corresponding 180/512 sizes. Fontsource supplied the two OFL subsets. Asset IDs, source, pixel sizes, byte counts and SHA-256 digests are recorded per file. [Production inventory](production-manifest.json) · [Notices](../../game-portfolio/games/05-countercurrent/ASSET-LICENSES.md)
