# Mothline production assets

Run the following from the repository root with the arcade's Sharp dependencies installed. The authoring scripts use Python 3, NumPy, Node, Sharp with librsvg, and FFmpeg with libopus. The game has no build-time dependency on these tools.

```sh
python asset-production/mothline/illustrate.py
python asset-production/mothline/score.py
python asset-production/mothline/delivery.py
```

The vector generator creates four conservatories, a frontispiece, six foliage passes, twenty chapter seals, registered lamp and moth sheets, resistance and route symbols, and four animated effect strips. The press sheets preserve 384 px unit cells and 512 px effect cells. The browser samples 128 and 64 px unit cells and 64 px effects at the same pivots. Frame indices, silhouettes, branch sets, palettes, stem loop points and checksums are recorded in [the delivery inventory](delivery.json).

The score recipe synthesizes two variants of 21 cues and eight mono Opus stems. Idle and wave stems span 4,320,000 samples at 48 kHz. To restore the original Spectral Regular subset and license, pass the official `@fontsource/spectral@5.3.1` tarball path to `delivery.py`. The same script gathers runtime dependency notices from the game's installed lockfile.

After building the game, `node asset-production/mothline/verify.mjs visual clip late chromium webkit` creates a scoped assembly with the arcade's own finalizer and CSP. It records five viewport sizes, a real wave settlement, a twenty-six-moth lured-wave fixture, and offline restoration and decoding in both browsers. It writes ignored evidence below the game. Use `CHROMIUM_PATH` to select a local Chromium executable. Audio stays muted throughout automated playback.
