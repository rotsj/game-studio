# Bellwether remaster

Bellwether now places the performer at a brass instrument beneath a moonlit observatory window. The broad bronze, square gold and fluted silver bells carry the same eye, diamond and star engraved on their approaching notes. The score, contact lamps, chord bridge, sustained ribbon, calibration display and written judgments support sound-off play. Tap, multi-touch, A/S/D, 1/2/3 and focused Enter/Space operate the instrument. The six integrity pips, three rounds and score stay visible above the strike line.

The existing Canvas 2D and DOM application retains the v4 profile, public route, PWA identity, phrase definitions and nullbound host. The score reads the host's phase, calibrated clock, notes and pending releases. Effects and audio consume those results. A normal failure, rehearsal, daily return, perfect cadence and new unlock have distinct treatments. Reduced motion uses stationary beat positions, tenth-second timing labels and persistent contact outlines. [Gameplay rules](../../../game-portfolio/games/06-bellwether/src/sim/rules.ts) · [Score](../../../game-portfolio/games/06-bellwether/src/score.ts)

## Production assets

| Collection | Delivery |
| --- | --- |
| Instrument and setting | Three original 512 px engraved bell illustrations with idle, pressed and resonant treatments. A concert window, separate score landscape, 18 SVG signs, six family approach treatments, a 24-frame pooled dust atlas, calibration card and matching installation icons. |
| Sound | Twelve 48 kHz mono bell articulations, eighteen event cues and six entrances in a single predecoded bank. Six 60-second room performances stream one family at a time. Loop ranges and event offsets are retained at sample precision. |
| Type | Barlow Condensed SemiBold and Atkinson Hyperlegible Next Regular, Latin WOFF2, with both full OFL notices in the offline package. |

The art recipe constructs the bell cross-sections, metal bands, engravings, score glyphs and landscape from local paths. The room renderer uses seeded circular band-limited noise and low-register motifs under the playable parts. Brief fades at the file boundaries suppress Opus predictor discontinuities found during browser decoding. [Recipes, source attribution and sample map](../../../game-portfolio/games/06-bellwether/ASSET-LICENSES.md)

## Gameplay and browser evidence

Legacy action recordings from revision `16981b2` reproduce scores 65 and 330 and checksums 1873370301 and 1760675469 with a +60 ms calibration. Unit coverage plays all thirty authored phrases and seeded dailies, restores pending holds and chords and verifies the rewind journal. Browser play includes three scored returns, unlocking the next movement, six-miss failure, practice settlement, daily and legacy v4 continuation, early release, broken chords and two simultaneous contacts. An opening Low press gives **Ready** at zero score. An offset attack 240 ms before the target with +100 ms calibration displays **In time · early** and scores 65. [Recorded actions](../../../game-portfolio/games/06-bellwether/tests/legacy-performance.test.ts) · [Browser checks](../../../game-portfolio/games/06-bellwether/tests/presentation.spec.ts)

The standalone finalizer uses the arcade's existing integrity-checking worker template. Both standalone and isolated assembled builds install and restore offline. The assembled test applies the production CSP, inspects requested paths and decodes all seven audio files after disconnection. The browser update fixture checks waiting activation, preservation of an existing profile and repair of a missing or damaged cache entry. No shared source or hosting configuration changed.

## Visual review

| Viewport | Original score | Remastered score |
| --- | --- | --- |
| 320 × 568 | [Before](06-bellwether/before-320.webp) | [After](06-bellwether/after-320.webp) |
| 390 × 844 | [Before](06-bellwether/before-390.webp) | [After](06-bellwether/after-390.webp) |
| 440 × 956 | [Before](06-bellwether/before-440.webp) | [After](06-bellwether/after-440.webp) |
| 1280 × 720 | [Before](06-bellwether/before-1280.webp) | [After](06-bellwether/after-1280.webp) |
| 1440 × 900 | [Before](06-bellwether/before-1440.webp) | [After](06-bellwether/after-1440.webp) |

The first integrated review exposed a missing pause glyph, a desktop movement rail that could scroll away from its selected tile and small, disconnected pad housings beneath tall portrait scores. The first refinement replaced the control icon, corrected the rail's local coordinates, deepened the velvet console and enlarged its portraits. The second review exposed an orphaned title suffix at 320 px and generic timing instructions over chord phrases. The second refinement gave the title more width, retained a 64 px pause target, added family-specific instructions and separated the 180 ms contact ring from the 12 fps dust tail. A final panel check widened the calibration stave. The score canvas and console also have independent paint boundaries following a Linux WebKit rendering comparison. The instrument now uses the same fixed pad ordering in every capture. [First pass](06-bellwether/pass1-320.webp) · [Second pass](06-bellwether/pass2-390.webp) · [Menu](06-bellwether/after-menu-390.webp) · [Desktop menu](06-bellwether/after-menu-1440.webp) · [Calibration](06-bellwether/settings.webp)

The uninterrupted muted browser recording starts from a fresh menu, previews a bell, pauses, resumes, follows the prompt and loses on repeated wrong strikes. [Performance clip](06-bellwether/performance.webm) · [Pause](06-bellwether/pause.webp) · [Three-seal completion and unlock](06-bellwether/victory.webp) · [Normal failure](06-bellwether/failure.webp)

## Measurements and limits

| Check | Local result |
| --- | --- |
| Static and simulation | Strict TypeScript lint, type check and production build passed. All 24 unit and deterministic replay tests passed. |
| Browser play | 18 distinct scenarios passed in each engine. The main run passed 32 of 32 cases across Chromium and WebKit. Focused runs covered the additional calibration layout and imported daily finale, plus affected checks after the final tuning. |
| Standalone install | 1,869,654 bytes in 29 files, including hosting headers, build info and worker. |
| Arcade install | 1,877,043 bytes in 30 files at `/games/bellwether/`, using the actual arcade finalizer and menu navigation. |
| Cold transfer | Chromium served 2,312,901 bytes and WebKit served 2,313,473 bytes through the first successful pad input. Installation had completed by then. Counts include document and worker response bodies on an uncompressed local HTTP server. |
| Offline audio | Both engines decoded the bank to 807,480 frames and each room to 2,880,000 frames, mono at 48 kHz. The largest room endpoint step was 0.000214 of full scale. |
| Decoded allocation | At 440 × 956, three instrument illustrations, the dust atlas, the score window, the measured 812 × 908 score buffer and the float32 bell bank total approximately 11.4 MiB. The browser manages streamed media, composite surfaces and image residency. The physical-device peak remains unmeasured. |

[Build, browser and decode measurements](06-bellwether/validation.json)

The paired cadence runs used the original and remastered builds at 440 × 956, DPR 2, on the shared Linux host. Each played the same chord movement in Practice, sampled 240 frame intervals and delivered 21 pad contacts. Each contact changed its pressed state during dispatch. The measured input interval ends at the next browser frame callback.

| Headless engine | Original median / p95 frame | Remaster median / p95 frame | Original / remaster p95 input interval |
| --- | --- | --- | --- |
| Chromium 159 | 16.7 / 50.0 ms | 16.7 / 50.0 ms | 50.6 / 87.8 ms |
| WPE WebKit | 72 / 260 ms | 35 / 239 ms | 528 / 310 ms |

**The 18 ms p95 frame target and 50 ms p95 input target remain open on the measured host.** Idle-menu p95 intervals in the remastered captures were 16.8 ms in Chromium and 37 ms in WPE WebKit. Physical iPhone and Android installation, simultaneous thumb contact, speaker/headphone balance, acoustic latency, GPU memory, long-session frame pacing and first-time player recognition remain unverified. [Chromium measurements](06-bellwether/chromium-cadence.json) · [WebKit measurements](06-bellwether/webkit-cadence.json) · [Original Chromium](06-bellwether/baseline-cadence/chromium-cadence.json) · [Original WebKit](06-bellwether/baseline-cadence/webkit-cadence.json)
