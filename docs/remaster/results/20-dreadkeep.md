# Dreadkeep

Dreadkeep now presents its reverse tower defense as a cut-paper gothic theatre. Four masonry sets, articulated rescue parties, six captive costumes and 36 illustrated tools share the same printed material and light. The gate opens onto the actual entry floor. A crimson pennant identifies the carrier, and the binding display distinguishes a recovery, a broken final seal and an escape. The route and installed identity remain `/games/dreadkeep/`.

## Rendering, controls and sound

PixiJS 8 draws a cached stage and pooled, registered sprites. Previous and current fixed-step snapshots drive walk interpolation, short attack poses, status glyphs and grouped impacts. The renderer uses Canvas when WebGL refuses a context or advertises a software rasterizer. Both backends use the same floor and slot coordinates. Reduced motion removes positional easing and particles while retaining trait, target and outcome information.

The fear, binding, party and gate strip sits above the board. A selected tool shows its floor, rank and available actions. At 390 × 844 the board occupies 58% of the viewport height. At 320 px the cutaway is 288 px wide, with 48 px floor triggers and 52 px action controls. Desktop places the arsenal beside the keep. Confirmed placement, stacking, casts, cooldowns, ranks, recycling and intercepts drive the visual and audio feedback. Each floor has a synchronized one-minute melody, bass and ambience. At nine simultaneous heroes the music drops to bass to make room for the fighting and captive bells.

## Delivery

| Inventory | Shipped footprint or count |
| --- | ---: |
| Standalone production build | 119 files, 6,353,307 bytes |
| Finalized arcade subpath, including navigation and worker | 120 files, 6,361,919 bytes |
| Original WebP graphics | 15 files, 1,287,492 bytes |
| Actor, tool and effects frames | 265 registered 128 px cells on two pages |
| Interface portraits | 64 on one 768 × 768 sheet |
| Original Opus audio | 60 mono cues and 12 stereo loops, 4,224,122 bytes |
| Local OFL type | 3 WOFF2 files, 63,528 bytes |
| All 15 WebPs expanded once to RGBA8 | 30.13 MiB |

The editable recipes produce four 2048 × 1024 master sets and the 1024 px runtime bands. The largest runtime atlas measures 1980 × 1980. Physical GPU allocation, browser copies and mipmaps are excluded from the RGBA figure. The installed package is below the 34 MiB and 240 file limits. The scoped server counted uncompressed response bodies, including duplicate browser and worker requests. Chromium transferred 6,300,679 bytes through first action (1.75 s) and 8,411,727 bytes through installation (2.16 s). WebKit transferred 6,946,821 bytes through first action (11.97 s) and completed installation in 18.01 s. Both transfers were below 20 MiB on loopback. [Recipes, geometry and cue ledger](../../../asset-production/dreadkeep/production/README.md) · [Rights and original assets](../../../game-portfolio/games/20-dreadkeep/ASSET-LICENSES.md)

## Gameplay and browser evidence

The existing content definitions, rules, 0.1 s authoritative clock, kernel, replay codec, score handler and `dreadkeep-save` format are preserved. The opening release test found three Couriers and three Squires scheduled with zero arrived and zero defeated. The November 30, 2026 pre-remaster daily recording still verifies at 7,237 points, 64 seconds, 42 kills and an intact crown. Both browser engines produced server-verifiable daily recordings from real control inputs. Both engines won sieges 1, 45 and 90 through touch controls and lost an undefended siege through a real escape. The stage-90 clears each recorded 153 defeats. The scoped test installed the finalized game under the strict production CSP, verified the asset scope, then restored campaign, daily and Nightmare play offline. The audio tests decoded all 72 opus streams and checked their channels and duration.

Lint, type checking and the production build passed. All 143 unit tests passed. Across the browser runs, all 27 Chromium scenarios and all 27 WebKit scenarios passed. After shared-host timeouts on the initial runs, the WebKit daily passed within its original 120 s limit both at 1× DPR with reduced motion and at the default 2× DPR with full motion. Browser coverage includes WebGL and Canvas placement, interrupted input, live-wave restoration and both carrier interception outcomes. Tests used local scores and an in-process score verifier. No hosted score was submitted.

## Visual review

The first integration left hero prints too close in value to the masonry and detached the desktop floor tabs from their board. The first refinement enlarged and relit the paper actors, subdued the masonry, added high-contrast troop traits and next-arrival scouting, and attached desktop floor triggers to the stage. On the next review at 320 × 568, the selected-floor detail fell below the useful planning area and the arsenal moved when the wave started. The second refinement compressed the status rows and pinned the action rail across phases. Separate role silhouettes, guest pennants and print edges improved recognition in the seven-floor siege. Both reviews used real browser captures. The two sets include opening menus and live waves at 320 × 568, 390 × 844, 440 × 956, 1280 × 720 and 1440 × 900. [Before](20-dreadkeep/before) · [After](20-dreadkeep/after) · [Late rescue party](20-dreadkeep/after/late-party.jpg) · [Final siege victory](20-dreadkeep/after/siege-90-victory.jpg) · [Undefended escape](20-dreadkeep/after/escaped.jpg)

## Frame measurements and device acceptance

The test restored a real stage-90 wave at 440 × 956, with motion enabled, 20 active heroes and a 2× browser viewport. A screenshot preceded 120 animation-frame intervals per backend. The browser runs were sequential on a shared four-CPU Linux worker using software graphics. These numbers include scheduling and browser composition. A separate blank-page sample of 120 intervals measured p95 at 16.8 ms in Chromium and 30 ms in WebKit. [Captured timings and completed sessions](20-dreadkeep/measurements.json)

| Engine and renderer | Median | 95th percentile |
| --- | ---: | ---: |
| Chromium WebGL | 16.7 ms | 83.3 ms |
| Chromium Canvas | 16.7 ms | 33.3 ms |
| WebKit WebGL | 83 ms | 385 ms |
| WebKit Canvas | 67 ms | 440 ms |

The 33 ms late-wave target remains open. The Chromium Canvas median reached 60 Hz and its 95th percentile landed on two display intervals. The WebKit sample fell below the 30 fps target in both renderers. Direct hardware GPU memory, physical input-to-photon timing, phone speaker balance, thermal endurance, home-screen resumption and the shaped 10 Mb/s cold-start profile remain unverified. Shared infrastructure requires no changes.
