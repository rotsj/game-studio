# Bellwether asset provenance

The bell designs, engravings, score glyphs, celestial window, application icons, sounds and compositions are original Small Worlds Arcade project material. No separate redistribution license has been assigned to that original material. All samples were synthesized locally. There are no performer or recording-library rights to clear.

| Local font | Origin | Shipped file SHA-256 | License |
| --- | --- | --- | --- |
| Barlow Condensed SemiBold, Latin | The Barlow Project Authors, Fontsource package `@fontsource/barlow-condensed@5.3.1` | `215a93c696f442034a46fbb382958f753fda60e30490683aeea6b235fcbb2b66` | [SIL OFL 1.1](public/instrument/Barlow-OFL.txt) |
| Atkinson Hyperlegible Next Regular, Latin | The Atkinson Hyperlegible Next Project Authors, Fontsource package `@fontsource/atkinson-hyperlegible-next@5.3.1` | `5cb240a4d99ab7e6fc3a4d4e6d11d89789fdffe9c86a8384000d662c53283f6f` | [SIL OFL 1.1](public/instrument/Atkinson-OFL.txt) |

The two Fontsource WOFF2 files are unchanged upstream Latin subsets. Both full license notices ship in the offline installation. The files are available from the [Barlow Condensed package](https://www.npmjs.com/package/@fontsource/barlow-condensed/v/5.3.1) and the [Atkinson Hyperlegible Next package](https://www.npmjs.com/package/@fontsource/atkinson-hyperlegible-next/v/5.3.1).

The existing `@nullbound/core` v0.1.1 kernel ships through the repository's vendor archive. Development tool licenses are recorded in the locked packages.

## Rebuilding the instrument

Run the following from the Bellwether game directory. The art renderer requires Sharp on Node's module path. The audio renderer requires Python with NumPy and FFmpeg with libopus. Generated output is checked in and these tools are unnecessary for ordinary development, builds and offline play.

```sh
python scripts/remaster/art.py
python scripts/remaster/audio.py
```

The [art recipe](scripts/remaster/art.py) draws front-facing paths in a shared 204-unit field and rasterizes straight-alpha sRGB WebP images. Low, mid and high occupy 512 × 512 pixels each. The suspension pivot is the upper centre of the frame. CSS articulates the same pad illustration on press, sustained contact and resonance. Reduced motion retains the edge change and the illuminated symbol. The illustrated 1000 × 620 concert window, its 800 × 496 score edition and the launcher icon use the same source geometry. Eighteen viewBox 24 glyphs fit the score, grade strip, calibration card and movement picker. The 512 × 512 atlas holds 24 ring/dust frames in eight columns, with each 64 × 64 frame centered in a 64 × 128 cell.

The [audio recipe](scripts/remaster/audio.py) writes signed 24-bit, 48 kHz mono PCM to FFmpeg and encodes Ogg/Opus for distribution. The bell bank contains twelve pad tones, eighteen event cues and six family entrances. Each sample begins at attack. The exact sample offsets, lengths and sustain loop points are recorded in the [bank map](src/bank.json). Sustain loops run from sample 19,200 to 28,800 relative to the attack. Releasing a pad fades its source and a completed hold plays a separate short release. The other six files are circular 60-second 48 kHz room performances, one per existing rhythm family. The active room streams through a ducking gain stage. The input bank is decoded before a run. Voice allocation is bounded at twelve plus the active room. [WAV master and encoded Ogg hashes](scripts/remaster/audio-sha256.json)

The browser test of the assembled game checks exact decoded lengths, loop endpoint steps, scoped loading, cached playback and the saved controls in both engines. [Presentation checks](tests/presentation.spec.ts)
