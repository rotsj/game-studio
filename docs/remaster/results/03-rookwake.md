# Rookwake

The 18-watch campaign now plays on an engraved rescue chart. Six illustrated coasts identify successive groups of watches. A brass cutter turns to its bearing. Route dots, a projected hull and a receipt beneath the destination show the distance and consequences before release. Striped pennants mark threatened cells. A torn shield distinguishes an absorbed strike from losing a hull point. The same outcomes appear in the accessible labels and watch ledger.

The DOM retains its 30 native buttons through turns and retries. The deterministic rules, watch definitions, scoring, save key and PWA identity are unchanged. A pre-remaster v5 save restores at its original turn. On a fresh opening, a canceled hold preserves the tide, score and three lamps. Releasing on the first lamp advances the tide, rescues one and scores 100.

## Media and installation

| Collection | Shipped files | Bytes |
| --- | ---: | ---: |
| Six coastal plates, sea chart, six actor engravings and five eight-frame strips | 18 | 836,032 |
| Nineteen cues, three harbour beds and 64 BPM concertina-and-strings score | 23 | 1,310,149 |
| Local Archivo Narrow and IBM Plex Mono with OFL notices | 4 | 238,959 |

Twelve editable current cuts feed the chart. The weather beds last 80, 80 and 40 seconds. The score repeats every eight bars. Only the current weather and score decode as sustained tracks. They occupy at most 10.1 MiB of PCM at 24 kHz. Short cues total 3.05 MiB at 48 kHz. All raster source dimensions and nominal vector/icon sizes together equal 14.75 MiB of RGBA. Chromium’s sampled JS heap reached 4.55 MiB while previewing the final storm watch and fell to 3.35 MiB on pause. Browser compositing surfaces and physical-device memory peaks were unmeasured.

The standalone build has 56 files totaling 2,568,786 bytes. The worker verifies the full asset set before activation and lets failed installs retry from the same save. Both engines launched on the assembled arcade route under its CSP and made the second rescue offline. The assembled cache holds 56 files totaling 2,562,945 bytes, plus a 9,459-byte worker on disk.

| Raw cold response bytes on the assembled route | Playable board | First pickup | Offline ready | Duplicate requests |
| --- | ---: | ---: | ---: | ---: |
| Chromium | 2,529,091 | 3,286,512 | 3,286,512 | 36 |
| WebKit | 3,096,243 | 3,105,702 | 3,105,702 | 15 |

These local transfers include concurrent worker requests. A separate Chromium run with a 10 Mb/s, 100 ms page-network profile reached the first playable frame at 1.04 s, first pickup at 2.16 s and offline readiness at 2.23 s. Worker traffic had no separate throttle. All requests stayed within the game scope. No shared changes are required.

## Verification and player review

Lint, TypeScript, all 21 unit tests and the production build passed. Chromium and WebKit passed 71 browser cases across the release suite and subsequent offline profile checks. WebKit skips one Chromium-specific CDP touch injection. Both engines completed all 18 watches through touch and a separate offline campaign, then migrated v2, v3 and v4 profiles while disconnected. Coverage includes canceled input, focus, reduced motion, route consequences, corrupt media, waiting updates, audio decoding and offline music across pause/resume.

Visual review covered 320×568, 390×844, 440×956, 1280×720 and 1440×900. The first pass corrected broken coasts and clipped controls. The second quieted water hatching behind storm pennants, restored tide labels and separated earned and torn shields. A third pass retained the chart on retry and removed redundant paint. The board measures 280×336 on the smallest phone and 350×420 at 390 px. At 1440×900 it reaches 640×768 beside the ledger. At 1280×720 it fits the available height at 491 px wide. [Before](../../../game-portfolio/games/03-rookwake/evidence/before-390x844.png) · [After](../../../game-portfolio/games/03-rookwake/evidence/release-390x844.png) · [Uninterrupted rescue](../../../game-portfolio/games/03-rookwake/evidence/rescue.webm)

Three 60-second emulated Chromium samples on the final storm watch had 16.7 ms median frame intervals. Their p95 values were 33.3, 16.8 and 16.8 ms against the 20 ms target, with p99 of 83.4, 49.9 and 33.4 ms. Longest intervals were 350, 183 and 350 ms. Thirty held previews reached the next rendered frame in 11.1 ms median, 38.9 ms p95. Physical Home Screen installation, ten-minute thermal/frame pacing, screen-reader use, speaker/headphone balance and multi-title quota pressure remain unverified. [Local frame samples](../../../game-portfolio/games/03-rookwake/evidence/frame-runs.json)
