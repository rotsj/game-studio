# Countercurrent · Phase 3

All 18 heats now use a painted Three.js river. Six sets of shore landmarks, striped posts and three modeled hydrofoils appear throughout the regatta programme, race and score slip. The portrait HUD and helm flank the water. Desktop adds a route chart and next-gate instrument.

## Rendering and play

- One fixed orthographic camera serves both the course glTF and the matching CPU bake. The foreground fast and safe posts, moving hazards and foil use race coordinates. The unlit gate aperture, exact bank limit and held forecast come from the same functions on both paths. The Canvas view uses pre-rendered hull yaw and hazard sprites.
- The active course alone loads meshes and maps. The renderer instances repeated scenery, caps the backing ratio at 1.5 and uses half-size maps on narrow displays. Unavailable or lost WebGL, identified software drivers, sustained slow frames and a backed-up GPU command queue select the baked view. A context switch retains the live race, held pointer and forecast.
- Gates, charge, seconds and hull remain visible. Gate numbers, inward pennants, patterned safe/fast apertures and forecast endpoints distinguish the next decision. The renderer submits a continuous update once per compositor frame and gives steering changes and discrete events an immediate draw. Pause freezes the existing scene. Reduced motion removes moving spray and water glints while retaining the collision boundary, route and position signals.
- Twelve 48 kHz mono cues cover launch, steering pressure, centre and edge lines, three Surge phases, bank and obstacle contact, qualification and settlement. Four 80-second arrangements each have calm, charge and sprint stems. The separate music and effects controls, rising semitone gate chain and gesture unlock remain available offline.

## Assets and budget

| Standalone group | Files | Bytes |
| --- | ---: | ---: |
| River models, maps, bakes, portraits, sprites, ribbon and Three.js notice | 97 | 9,130,620 |
| Twelve effects, twelve music stems and cue/loop manifest | 25 | 3,214,240 |
| Barlow Semi Condensed, IBM Plex Mono and their OFL notices | 4 | 49,682 |
| Compiled CSS and JavaScript | 3 | 618,680 |
| **Complete install, including shell, icons, headers and worker** | **138** | **13,095,758** |

The 32 MiB and 170-file install ceilings are met. The worker hashes 136 entries. The programme opens before loading the 535 kB Three module.

Every course exports a plain glTF with camera and collision-map IDs, a 2048² pigment PNG, two 1024² normal/roughness maps and a 2048×4096 AVIF fallback. The pigments originate at 512², normals and roughness at 128², and the CPU plate at 1024×2048. The shipped dimensions preserve edges across device scales. The three hulls have 768-pixel selection portraits, eight named glTF steering poses and matching 256-pixel race sprites. Spray uses 24 tiles of 512 pixels. [Production recipes](../../../asset-production/countercurrent/README.md) · [Per-file sources, byte counts and hashes](../../../asset-production/countercurrent/production-manifest.json) · [Gate planes and bank margins](../../../asset-production/countercurrent/projection.json)

The fixed wake and race atlases occupy 24 MiB and 8 MiB respectively as RGBA8. Desktop material maps total 24 MiB, portrait maps 6 MiB. The fallback release drops its full-resolution 32 MiB source after rasterizing a field-sized tile. Browser-retained CPU/GPU surfaces, render targets, peak PCM and driver allocations need physical measurement before accepting the 96 MiB decoded limit.

## Preservation and verification

The race, steering predictor and v3/v4 save implementation are byte-for-byte unchanged. The Nullbound host runs at 1/60 s. Preserved suites cover replay, qualification, collisions, courses, hull, scoring, timing, input and saves. The new projection checks cover seeded gates, both banks, obstacles, foil and post elevation across all 18 courses and five review sizes. Error stayed below 0.000001 CSS px. In the 390 px Chromium held-helm captures, the two orange gatepost patches moved at most 0.2 CSS px horizontally and 0.5 CSS px vertically across actual WebGL loss. [Modeled gate](../../../game-portfolio/games/05-countercurrent/evidence/remaster/chromium-three-held.png) · [Same gate in the bake](../../../game-portfolio/games/05-countercurrent/evidence/remaster/chromium-baked-held.png)

The production build, lint, typecheck and all 25 Vitest cases passed. All 26 standalone Playwright cases passed across Chromium and WebKit. After the worker refinements, four additional offline-resume and cache-update cases passed against the final build. They exercise a three-gate chain, second-pointer Surge, loss/retry, successful first/fork/final heats, offline saves, interrupted gestures, pause/resume, waiting worker updates and cache repair. New checks cover a held 0→50 helm during actual context loss, all 24 audio decodes and installed play across all 18 courses and the daily current. [Browser evidence](../../../game-portfolio/games/05-countercurrent/evidence/browser-results.json) · [Final worker checks](../../../game-portfolio/games/05-countercurrent/evidence/pwa-verified.log) · [Chromium decodes](../../../game-portfolio/games/05-countercurrent/evidence/remaster/chromium-decodes.json) · [WebKit decodes](../../../game-portfolio/games/05-countercurrent/evidence/remaster/webkit-decodes.json)

The assembled `/games/countercurrent/` used the actual arcade game finalizer, navigation, CSP and worker. The origin shared a 10 Mb/s response-body budget and 100 ms response delay. Measurements include page and install traffic. The harness closed active network connections and refused further requests before its installed reload.

| Measured marker | Chromium | WebKit |
| --- | ---: | ---: |
| Cold usable control | 1,099 ms | 980 ms |
| Cold steering action | 2,906 ms | 2,315 ms |
| Transferred through first steering | 1,118,539 B | 1,163,968 B |
| Offline-ready installation | 13,884 ms | 15,139 ms |
| Transferred through offline-ready | 11,264,636 B | 11,444,250 B |
| Installed usable Continue control | 366 ms | 423 ms |
| Installed Continue action | 654 ms | 2,167 ms |
| Installed Continue, Resume and confirmed steering | 2,822 ms | 6,728 ms |

Both engines cached 138 responses totaling 13,083,945 bytes and resumed with zero completed origin responses, page errors, CSP violations or successful out-of-scope loads. Chromium attempted two blocked worker-script requests offline. Across cold installation and the subsequent online reload, Chromium requested 14 paths repeatedly and WebKit 19. The WebKit Continue action exceeded the 2 s warm-input target by 167 ms. Reusing the active worker registration eliminated a WebKit offline script error observed during refinement. [Assembled subpath measurements](../../../game-portfolio/games/05-countercurrent/evidence/remaster/subpath.json)

An uninterrupted musical stem decoded to 1,920,000 mono frames at its source rate. At full combined calm/charge/sprint gains, the highest measured music peak was 0.2801 full scale and the largest endpoint jump was below 0.00056. [Offline music measurements](../../../game-portfolio/games/05-countercurrent/evidence/remaster/audio-mix.json)

## Visual review

The opening, held steering, later rapids, both settlements and paused race were inspected in the browser. The opening was captured at 320×568, 390×844, 440×956, 1280×720 and 1440×900. The local uninterrupted film follows an actual heat through pause/resume to a one-gate-short result. [Before at 390 px](../../../game-portfolio/games/05-countercurrent/evidence/remaster/before-race-390.png) · [Final visual contact sheet](../../../game-portfolio/games/05-countercurrent/evidence/remaster/final-review.jpg) · [Gate nine in Renegade Loop](../../../game-portfolio/games/05-countercurrent/evidence/remaster/late-rapids.png) · [Heat film](../../../game-portfolio/games/05-countercurrent/evidence/remaster/heat-one.webm)

1. The first review exposed weak separation between current and bank, largely interchangeable shore daymarks, and too little emphasis on the current gate. The revised river shows the exact collision margin, projected obstacle wake, numbered gate and inward pennants. Later reaches gained distinct pilot houses, headframes, sluice drums and tide stations. Charge moved into the stable instrument strip.
2. Desktop had room to show the approaching gate and side. The dark score slip also lost several text levels. The second pass added a live next-gate instrument, restored cream settlement paper with graphite text, adjusted the hero colour and shadow and moved the harbour light into the portrait crop. The fleet sheet now packs its obstacle cells together, and pause/resume keeps the model resident.

## Delivery limits

A 134-frame high-density diagnostic ran in a busy, four-vCPU headless cloud instance. Its Canvas path measured 16.7 ms median and 33.5 ms p95. Forcing Three over SwiftShader measured 316.6 ms median and 566.6 ms p95. Those software-renderer runs missed the 24 ms target and motivated retaining the baked speed tier. The supported physical iPhone and Android devices, ten-minute thermal pacing, real touch/audio latency, mono speaker and headphone mix, first-time player recognition and storage eviction remain unverified. [Headless intervals](../../../game-portfolio/games/05-countercurrent/evidence/remaster/headless-frame-times.json)

The public route, relative PWA identity, local saves and free static-hosting model remain compatible. The standalone worker bounds concurrent downloads and uses an indexed integrity map during installation and repair. The existing arcade finalizer can package the title without changes to shared infrastructure.
