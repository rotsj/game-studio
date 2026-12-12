# Lucky Factory

The twelve-socket assembly line now plays out a shift from bag draw through rent settlement. Producers, storage latches, conversions, machine bonuses and retirements each leave an ordered receipt. The original factory commits and saves immediately. Replaying a receipt selects the recorded sockets and machine, including the original face of a retired or ripened piece.

## Workshop and delivery

The React/Vite workshop uses a screen-printed press, powder-blue enamel, brass hardware and local catalogue lettering. The four-column cabinet, draft rail and Run Shift control fit portrait play. Desktop adds a persistent receipt. A native inspection dialog returns focus to the selected part. The narrow layout offers a scrollable draft and a fixed 52 px shift control. The system preference and the saved motion setting both suppress travel, while the receipt cursor continues to explain each operation.

The SVG master contains 72 named parts, 40 machine plates, six starter insignia and twelve charter seals. The 112 catalogue entries display the original rule text. The live line shares a 1024 × 448 surface of 112 badges. The inspection cards retain the original vectors. Ten transparent 256 × 256 actuator pages supply four poses for each of the 40 machines. Three 2048 × 1024 WebP workshops, the illustrated press, paper frame, flow arrow and installation art complete the print set. A mono Ogg/Opus bank contains four 45-second contract-tier tracks, a 60-second room loop and 36 Foley variations. A tier change crossfades the score, production cues duck it and insolvency stops the machinery.

The asset recipes, parameter ledger, export hashes, nominal artwork dimensions and font notices are checked in with the game. A standalone worker verifies each response before activating a completed install, with six simultaneous downloads. Routes, manifest identity and save key are preserved. Cold offline testing exposed an origin-varying response from the preview server. Cache lookup now handles that header while checking the stored digest. The assembled arcade uses its existing scoped worker and static headers. [Inventory](../../../game-portfolio/games/13-lucky-factory/scripts/catalogue/inventory.json) · [Audio parameters](../../../game-portfolio/games/13-lucky-factory/scripts/catalogue/audio-ledger.json) · [Rights and rebuild instructions](../../../game-portfolio/games/13-lucky-factory/ASSET-LICENSES.md)

## Preservation and review

The production record is captured inside the original payout operations. It replaces the prior second payout calculation used to obtain tile values. The kernel still owns its random stream, graph, actions and checkpoint. The receipt is optional presentation data outside the version-three kernel snapshot. A repeated click delivered to an already committed control cannot dispatch a second action. Sixteen successive checkpoint hashes from the pre-remaster seed-44 engine are pinned in the determinism suite.

The initial integrated review showed a missing pause glyph, a press overlapping the cover lettering, and desktop drafts cropped below the fold. A first pass replaced font glyphs with drawn controls, separated the mobile cover subjects and compacted the short desktop. The second pass moved the portrait receipt control into the masthead, put compact draft tools in the rail header, separated socket colors, aligned the triggered actuator to its machine and retained a visible Run Shift state while drafting. The final review corrected the terminal shift and billed rent readouts, expanded play controls to a 48 px minimum, and restored the 72 px account strip at 390 px. A full draw exposed expensive vector repaints in Linux WebKit. Sharing the live badge surface and animating the belt by transform retained the engraving at socket size. The triggered machine now has a traced connection to an actual participating socket.

[Opening comparison at 390 px](13-lucky-factory/before-390.jpg) · [Workshop cover](13-lucky-factory/menu-390.jpg) · [320 × 568](13-lucky-factory/shift-320.jpg) · [390 × 844](13-lucky-factory/shift-390.jpg) · [440 × 956](13-lucky-factory/shift-440.jpg) · [1280 × 720](13-lucky-factory/shift-1280.jpg) · [1440 × 900](13-lucky-factory/shift-1440.jpg)

[Full twelve-part draw with four machines](13-lucky-factory/dense.jpg) · [Reduced-motion replay](13-lucky-factory/dense-quiet.jpg) · [Campaign completion](13-lucky-factory/won.jpg) · [Insolvency](13-lucky-factory/lost.jpg) · [Opening through first paid contract, including pause and resume](13-lucky-factory/first-contract.webm)

## Verification

- Lint, TypeScript, the production build and 25 unit tests passed. The simulation tests cover receipt order, storage and conversion, rent reconciliation, all twelve charters, deterministic replay, rewind and legacy checkpoint recovery.
- Chromium and Linux WebKit each passed 24 browser scenarios. A legal 80-shift campaign paid all 20 contracts and continued into endless mode. A separate legal run ended in insolvency. Other cases covered all five viewport sizes, keyboard and pointer cancellation, repeated Run Shift activation, receipt replay, daily restart, missing or corrupt saves and independent audio controls.
- Both engines completed the first daily contract offline at 390 and 1280 px on the assembled arcade route. All 41 audio files decoded offline at 390 px. Tests checked scoped cache keys, the production CSP, all 112 catalogue illustrations and rules, failed worker installation, waiting updates, neighboring caches and online repair. Audio output was muted. All 41 re-synthesized Ogg files matched their checked-in hashes.
- All five live viewport captures and the dense, terminal and reduced-motion captures received visual review. The projected four-channel decode of every supplied raster, including every background, actuator page, live badge and install icon, is **29.51 MiB** against the 30 MiB asset budget. Browser-created glyph, SVG and compositing surfaces are outside this calculation.

The standalone production directory contains 76 files totaling 2,213,033 bytes. The workshop art accounts for 668,796 bytes, audio for 1,110,901 bytes, and fonts with notices for 59,831 bytes. The assembled installation cached 76 scoped entries, 2,209,160 bytes. The highest local server body count through the first draft was 3,380,706 bytes, including concurrent worker installation. The specified limits are 160 files, 15 MiB installed and 9 MiB first launch. [Recorded measurements](13-lucky-factory/measurements.json)

| 390 × 844 cold standalone profile | First animation frame with menu control | Run Shift to next animation frame | Full draw frame interval, median / p95 / p99 |
|---|---:|---:|---:|
| Chromium | 530 ms | 34 ms | 16.7 / 16.8 / 83.3 ms |
| Linux WebKit | 380 ms | 345 ms | 19 / 115 / 137 ms |

The profile sampled a legal seed-44 shift with twelve drawn parts over 3.8 seconds. The mounted daily measurements in the JSON include Playwright interaction and polling delays. The mounted cold-menu observations ranged from 781 to 2219 ms across engines and widths, and include concurrent precaching. All runs used local production files on a shared Linux host.

## Remaining limits

The WebKit profile had slower frames during a full resolution. A sustained 60 fps on the reference phones and input within 1.2 seconds on their cold mobile connection remain unverified. At 320 px a long draft description can require a short vertical scroll above the fixed lever. Physical touch comfort, browser chrome and safe areas, assistive-technology speech, thermal behavior, and the speaker/headphone mix need device review. No shared infrastructure changes are required.
