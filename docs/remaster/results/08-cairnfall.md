# Cairnfall remaster

Cairnfall is playable at `/games/cairnfall/`. The 24 physical trials now take place on a painted ridge. Chamfered limestone, slate, oxide and keystone surfaces rotate with their Matter bodies. The footing, shadow, landing outline and centre mark use world coordinates. Desktop players get a field journal alongside the scene. The smallest portrait layout retains a 280 px field and a separate row of 56 px aim, level and tilt controls.

The journal records the original medals and unlocks. After the two-second window, the result plaque carries a still of the real final pile, the objective, score, combo and spare-stone bonus. Captions, a sandglass and settled check marks accompany material impacts, scrapes, falls and results. The player can set music, sound, captions, contrast and motion independently. Reduced motion uses a baked still of the same view. Slow frames can select the same inexpensive composition during play.

## Preservation and verification

Matter still steps at 60 Hz. The simulation, trial definitions and nullbound host match the assignment baseline byte for byte. A read-only native contact observer measures normal momentum change across the solver and tangent speed, then pools secondary cues. The new whole-course test replays the original physical observations and checks every journal checksum, medal and terminal state across all 24 trials. Existing tests also exercise seeded parity, damaged checkpoints, legacy saves and placement perturbations.

Browser checks cover first placement, repeated actions, cancellation, tilt, score, pause, restart, restoration, eight authored touch routes, completed bridges and exhaustion. One case reloads a v4 save with the final stone in flight, checks that the trial is still open 1.6 seconds later, then observes the settled loss. Both engines decode all 29 Ogg files offline, including the three 90-second tracks, and load late-trial art. The installed worker was also exercised under the actual arcade navigation, CSP and worker template. No shared source change was required.

## Media and footprint

The local collection contains 16 pairs of 512 px stone color and relief plates, six 2560×1440 AVIF skies with WebP alternatives, three parallax ridges, six precomposited views, 12 SVG markers, a ribbon, 24 trial plaques, a cover cairn and a 24-frame contact atlas. It includes 26 short Ogg cues, three streamed wind/water/bowed-metal pieces, two OFL font subsets and new launcher artwork. Material, impulse and event mappings are recorded with the source recipes. [Inventory](../../../game-portfolio/games/08-cairnfall/scripts/art/inventory.json) · [Rights](../../../game-portfolio/games/08-cairnfall/ASSET-LICENSES.md)

The standalone distribution contains 137 files, **3,797,922 bytes** before transport compression, against an allowance of 26 MiB and 155 files. The opening AVIF expands to 14.06 MiB of RGBA. The three ridge layers add approximately 16.48 MiB, and all 16 baked relief tiles together occupy 4 MiB. These component sizes exclude browser image caches, intermediate surfaces and audio decoder memory. The 74 MiB decoded high-water target needs device instrumentation.

## Visual review

The first integrated captures made the mountains look serrated and the stone surfaces look like striped timber. The next plates filled the projected mountain faces, softened the distant terrain and added cleavage facets, lichen and fractures. A second review exposed an unresolved relative sky URL in the production bundle and ambiguous rotation/reset glyphs at phone size. A source-selected picture now addresses the sky from the game scope. Separate tilt labels, a second release row, a still-image fallback and the result specimen complete the production pass.

| Viewport | Original | Remaster |
| --- | --- | --- |
| 320×568 | [Before](08-cairnfall/before-320.webp) | [After](08-cairnfall/after-320.webp) |
| 390×844 | [Before](08-cairnfall/before-390.webp) | [After](08-cairnfall/after-390.webp) |
| 440×956 | [Before](08-cairnfall/before-440.webp) | [After](08-cairnfall/after-440.webp) |
| 1280×720 | [Before](08-cairnfall/before-1280.webp) | [After](08-cairnfall/after-1280.webp) |
| 1440×900 | [Before](08-cairnfall/before-1440.webp) | [After](08-cairnfall/after-1440.webp) |

[First integration](08-cairnfall/first-390.webp) · [Material refinement](08-cairnfall/pass1-390.webp) · [Phone journal](08-cairnfall/after-menu-390.webp) · [Desktop journal](08-cairnfall/after-menu-1440.webp) · [Muted, high-contrast and reduced motion](08-cairnfall/quiet.webp) · [Pause](08-cairnfall/pause.webp) · [Win](08-cairnfall/win.webp) · [Uninterrupted first trial](08-cairnfall/first-trial.webm)



## Measured results

Lint, type checking and the production build passed. All 20 model, replay and persistence tests passed in a serial run. A concurrent run exceeded four test time limits. All original assertions and time limits were retained. All 44 Chromium/WebKit browser cases passed across the suite and a focused rerun. One WebKit multi-viewport case exceeded its 30-second harness timeout during concurrent testing and passed on its own with the same timeout. The assigned worker also passed two targeted checks for redirected and corrupt offline navigation.

The table reports loopback measurements from a cold assembled installation at 390×844, DPR 1. Response-body totals include service-worker cache installation and duplicate deliveries. Cadence samples cover 150 consecutive RAF intervals after five physical releases in the final shelter trial. Input latency measures a directional button event to the next RAF callback. It excludes screen scan-out.

| Engine | Live bodies | Frame p50, ms | Frame p95, ms | Input p95, ms | First drop, ms | Menu, MiB | Installed transfer, MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Chromium | 5 | 16.7 | 66.7 | 65.4 | 3146 | 0.62 | 4.56 |
| Webkit | 5 | 34.0 | 119.0 | 77.0 | 6374 | 0.43 | 4.06 |

Both assembled installations reopened the saved course offline with a complete scope cache, zero escaped requests, zero CSP violations and zero uncaught errors. The test server supplied the production CSP. The measurements used a shared Linux runner and an unthrottled loopback network. [Chromium measurements](08-cairnfall/chromium-measurements.json) · [WebKit measurements](08-cairnfall/webkit-measurements.json) · [Advanced pile](08-cairnfall/chromium-advanced.webp) · [Exhausted supply](08-cairnfall/exhaustion.webp) · [WebKit pile](08-cairnfall/webkit-advanced.webp)

The original idle-field probe at 440×956 reported p95 intervals of 16.8 ms in Chromium and 39.0 ms in WebKit. During a separate run concurrent with other local checks, five-body p95 intervals reached 83.3 ms and 185.0 ms respectively. The 24 ms active-frame and 50 ms delivered-input targets remain open on the measured host. Physical iPhone and Android install, sustained frame pacing, decoded high-water memory, touch-to-display and acoustic latency, speaker/headphone balance, pressured storage, a shaped 10 Mb/s network, and first-time player recognition remain unverified. Automated game testing used muted Chromium and a silent WebKit audio sink. No external runtime service or deployment is involved.
