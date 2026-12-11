# Brine & Brass · Phase 3

The restored expedition runs at `/games/brine-and-brass/`. The dock, playable field, archive, pause, winch, landing and loss use the same etched bathysphere and pressure-blue field-guide art. The installed identity and version 2 storage key are intact. [Production specification](../production/22-brine-and-brass.md)

## Delivered

- A pooled local PixiJS WebGL sea and Canvas fallback use one set of projections, visibility tests, layers, specimen frames and pivots. A lost context switches to Canvas with the current voyage intact. The art interpolates between the existing 100 ms samples. The bright centre point marks authoritative contact, and the rim keeps the original horizontal reach. Reduced motion freezes decorative water and poses.
- Six 768×1536 three-plane habitat kits distinguish shelves, vents, fractures, flutes, pillars and the rift. Each of the 36 species has six 192 px poses and a 256 px diary cut. The edition includes the ship cutaway, installed icons, eighteen locker swatches, four warrant marks, a light mask and bubble, wake and shear art. Live coral, line, thermal stripes and controls use the rule geometry.
- Porcelain instruments head the portrait view. Desktop moves the specimen and cargo register beside the same water column. The cargo drawer lists individual values, including damaged catches and the redive multiplier. A landed haul stays unbanked until the player takes the bank action. Its receipt uses the earned amount from the kernel event.
- The mix has 17 mono cues, three 24-second stereo water beds and two 64-second stereo scores. Trait, coil, release, scrape, strain, loss, landing and bank cues follow confirmed gameplay. Music and effects retain their independent preferences. Original 48 kHz WAV press masters regenerate locally. [Recipes, geometry and checksums](../../../game-portfolio/games/22-brine-and-brass/scripts/plates/inventory.json) · [Rights and notices](../../../game-portfolio/games/22-brine-and-brass/ASSET-LICENSES.md)

The standalone build has **73 files and 6,677,596 bytes** against 150 files and 28 MiB. Its worker verifies 71 entries, with cache revision `3d9c0665a4309454`. The 34 field-art files use 2,551,682 bytes. The 22 AAC releases and cue metadata use 3,438,199 bytes. The three habitat textures and current swim page total 18.56 MiB of RGBA. Fallback layer copies and canvas backing stores depend on the aperture and DPR. Peak process memory and driver-managed texture copies were not instrumented.

## Visual review

The opening, first contact, live dive, full Silt hold, damaged return, loss, and bank receipt were exercised. Before and after captures cover 320×568, 390×844, 440×956, 1280×720 and 1440×900. An uninterrupted 390 px clip covers first contact, pause, resume, landing and bank. These files remain local under the game's evidence policy. [Dock comparison](../../../game-portfolio/games/22-brine-and-brass/evidence/remaster/final/dock-comparison.jpg) · [Dive comparison](../../../game-portfolio/games/22-brine-and-brass/evidence/remaster/final/dive-comparison.jpg) · [Voyage clip](../../../game-portfolio/games/22-brine-and-brass/evidence/remaster/final/first-voyage.webm)

1. Initial play-size screenshots showed thin animal outlines disappearing into cliff hatching. Pale tissue interiors, contrasting engraved cuts and larger regional spines, fins and shell structures separate the families. Compacting the porcelain log, heat scale and console restored a roughly 470 px sea at 390×844.
2. The revised ship and desktop register exposed little machinery or cargo detail. An open service panel now shows the wound drum, pipes and dial. A portrait cargo drawer gives access to the manifest. The compact screen keeps the pedal and utility controls visible. A named thermal band and an explicit redive heat increment document the risk during muted play.
3. The first cold-install measurement showed precaching ahead of the first steer. Cold installation now starts after committed steering or a quiet dock interval. Four bounded lanes verify the standalone installation. Software renderer stalls also led to a bounded resolution downgrade and automatic Canvas handoff.

## Verification

The authoritative simulation and Nullbound kernel match base revision `16981b2`. Strict lint, type checking, 29 unit/model checks and the production build passed. Tests preserve seeds, checkpoints, action replay, legacy fish positions, damaged values, a second bank attempt, all warrants and the Survey, Daily and Endless rules. The guided test checks independent pointer ownership and cancellation. The browser voyage policy still sends real pointer steering and held winch inputs to the visible field and pedal. Its virtual clock advances one 100 ms rule sample per decision. Logical depth, catches, rewards and repeatability assertions remain in place. [Model and restore checks](../../../game-portfolio/games/22-brine-and-brass/tests/presentation.test.ts) · [Original replay contract](../../../game-portfolio/games/22-brine-and-brass/tests/determinism.spec.ts)

All 44 Playwright cases passed on the integration build, 22 per engine, with zero skipped, flaky or unexpected results. Four focused cases ran against the final build after the cargo display and cold installer timing changes. Both Chromium and WebKit passed the real touch and assembled offline voyage cases.

Both engines cold-installed the actual arcade-finalized subpath, reopened a region-five v2 profile offline with a seven-slot hold, decoded all 22 AAC files and banked 1,056 brass. Reload retained the bank. Resource checks found no out-of-scope requests or CSP violations. WPE expands the mono AAC tracks to identical stereo channels. The decode check compares those channels sample for sample. The cache repair test covers a waiting update, missing entry, corrupt entry and offline reload. [Scoped test](../../../game-portfolio/games/22-brine-and-brass/tests/remaster.spec.ts)

| Engine | Usable dock | First committed steer | Offline ready |
| --- | ---: | ---: | ---: |
| Chromium | 468,312 B | 1,932,170 B | 8,645,973 B |
| WebKit | 440,201 B | 2,292,243 B | 8,988,784 B |

The table counts uncompressed local HTTP response bodies including worker traffic and duplicate fetches. In a separate Chromium run shaped to 10 Mb/s and 100 ms request latency, the dock was usable at 1.36 s (401,985 B), first steering at 2.05 s (868,312 B) and the installation ready at 11.71 s (8,678,700 B). A warm offline reopen reached steering in 1.88 s. [Launch trace](../../../game-portfolio/games/22-brine-and-brass/evidence/remaster/final/launch.json)

Both first-steer counts meet the 4 MiB allocation. Both renderers showed specimens 5 and 6 on the same Silt snapshot at tick 97, 115.43 m, sonar range 15 m and normalized reach 0.075. Forced WebGL context loss retained those IDs and the same simulation snapshot. [Matched captures and receipts](../../../game-portfolio/games/22-brine-and-brass/evidence/remaster/final/renderer-parity.json)

In one 120-frame Silt sample on shared Linux software rendering, Canvas frame intervals were 16.7 ms median, 33.4 ms p95 and 99.9 ms p99. Forced software WebGL recorded 66.7, 133.3 and 166.7 ms respectively. Both software profiles exceeded the 18 ms p95 and 33.4 ms p99 targets. The optional forced mode keeps the selected backend for measurement. [Frame measurements](../../../game-portfolio/games/22-brine-and-brass/evidence/remaster/final/silt-frame-intervals.json)

Physical iPhone and Android Home Screen behavior, device GPU cadence and thermals, acoustic mix on speakers/headphones, long-session memory, quota exhaustion, and the five-person silhouette reading trial remain unverified. Low-resolution caustics are baked into the distant plates. The in-game lamp and current marks use separate layers. Shared infrastructure required no changes. No deployment was performed.
