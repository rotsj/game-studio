# Ashen Expedition

The 25-floor expedition now plays on an illustrated lantern atlas. The complete chart remains visible in portrait. Opening the satchel gives the six slots and talent list their own scroll area while the map, supply strip and enemy intent stay in view. Desktop places the inventory beside the map. The title, pause, outcome and journal share locally drawn engravings and Castoro and Source Sans 3 lettering.

[Original title](12-ashen-expedition/before-title.jpg) · [Original opening](12-ashen-expedition/before-floor.jpg) · [Remastered cover](12-ashen-expedition/title.jpg) · [Uninterrupted opening through pause, resume and identification](12-ashen-expedition/first-descent.webm)

## Delivery and preservation

- Canvas 2D paints the same 9 × 11 grid in 40-unit coordinates. One pair of resolved snapshots supplies the player’s 140 ms walk, ordered 110 ms enemy transitions, damage numerals, 180 ms exploration reveal, selection and guardian feedback. A new legal command interrupts presentation immediately. Terminal and descent tableaux have a 450 ms input guard. Reduced motion uses a short reveal fade and settled figures.
- The compass and engraved paper occupy unknown cells. Recalled ground and current sight use the rule mask. Actors, lantern illumination and targeting stay inside current sight. The high-contrast setting adds marked remembered-cell edges. The loupe reads from the same registered artwork as the chart.
- Art is original and local. Five 1024 px terrain sheets contain sixteen variants for each of thirteen terrain types. The shared figure sheet contains 928 poses for four classes, twenty behavior recipes and five guardians. The 48 item engravings have a common sealed wrapper, class seals, guardian marks and equipment outlines. The application loads the current biome’s tile sheet on entry. The service worker installs every biome as encoded media.
- Five 50 s scores and five 60 s rooms use the local 48 kHz synthesis recipes. Forty effects and four class motifs provide resolved-turn feedback. The beds crossfade, the lantern controls room tone and confirmed cues duck the beds. Settings and audio gesture requirements are preserved.
- The existing rules, kernel, seeds, command payloads, save key, version-2 persistence, public route and installed identity remain intact. Seed 16 takes the Vanguard from (1,9) to the trap at (1,8) on turn 1, leaving 42 HP, 35 hunger and 25 lantern. Tests check the five newly mapped coordinates, immediately interrupt the reveal with the return move, then restore both modeled fog and remembered chart pixels offline from the legacy run-only save.

[Reproducible recipes and rights](../../../game-portfolio/games/12-ashen-expedition/ASSET-LICENSES.md) · [Export registrations and hashes](../../../game-portfolio/games/12-ashen-expedition/scripts/art/inventory.json) · [Audio parameters](../../../game-portfolio/games/12-ashen-expedition/scripts/art/audio-index.json)

## Visual review

The opening pass exposed three problems at phone scale. Wall and floor shared too much value, buttons depended on missing pause and launch glyphs, and title lettering hid the lantern bearer. The next plates darkened and raised the wall course, added cut edges to the chart, moved the bearer clear of the wordmark and supplied stencil controls.

The guardian and full-satchel pass exposed raw intent IDs and a scrolling equipment view that lost the threat line. The final layout keeps the chart and telegraph above an independently scrollable sheet, gives guardians a brass surround and translates intent into action text. It also distinguishes a recent wound from combo and low-light edge. Film inspection caught a brief unpainted chart at cold start. Class selection now prepares the shared figures and the paper stays visible while the entered biome loads.

The first playable chart was inspected at all five sizes. The 320 × 568 layout has a 288 px chart, four 52 px direction pads and a fully visible action row. The largest encounter captured four visible foes on floor 25. The browser outcomes and their portraits were inspected at game scale.

[320 × 568](12-ashen-expedition/floor-320.jpg) · [390 × 844](12-ashen-expedition/floor-390.jpg) · [440 × 956](12-ashen-expedition/floor-440.jpg) · [1280 × 720](12-ashen-expedition/floor-1280.jpg) · [1440 × 900](12-ashen-expedition/floor-1440.jpg) · [Guardian](12-ashen-expedition/guardian.jpg) · [Full satchel](12-ashen-expedition/satchel.jpg) · [Victory](12-ashen-expedition/victory.jpg) · [Loss](12-ashen-expedition/loss.jpg)

## Verification

Lint, type checking and the production build passed. All 26 unit tests passed, including a complete 25-floor replay checksum, 48 item recipes and the existing 80-run audit, with 79 victories. Twelve distinct browser scenarios passed in each engine across suite and focused runs. They exercised a real-control 25-floor victory, starvation/combat loss, retry, journal/save persistence, pointer cancellation, repeated keyboard actions, offline launch, high contrast, reduced motion, all 54 Opus decodes and service-worker update/repair. The long campaigns used an extended test-runner deadline on the shared Linux host. The arcade finalizer also produced the scoped install under `/games/ashen-expedition/`. Both engines restored and played the subpath offline under the game CSP. No shared source or hosting changes were required.

| Local measurement | Chromium 156.0.8078.79 | Linux WPE WebKit 27.2 |
| --- | ---: | ---: |
| Cold bytes through usable menu | 3,094,214 | 332,199 |
| Cold bytes through first directional action | 9,887,350 | 7,060,477 |
| Cold bytes through complete offline installation | 9,887,350 | 7,060,477 |
| Scoped cache files / bytes | 83 / 6,818,556 | 83 / 6,818,556 |
| Delivered wait through synchronous commit and repaint work, p95 | 206.9 ms | 74 ms |
| Delivered wait through next frame callback, p95 | 341.6 ms | 375 ms |
| Frame interval during repeated turns, p95 | 116.7 ms | 269 ms |
| Settled frame interval, p95 | 16.8 ms | 47 ms |

The server counted uncompressed response bodies, including concurrent worker traffic. Standalone installation is 6,822,428 bytes across 83 files. The 13 visual collections occupy 2,937,096 bytes, audio occupies 3,675,993 bytes and the three WOFF2 subsets with their two license notices occupy 61,054 bytes. The 10 MiB first-play, 18 MiB installed and 220-file budgets were met. An RGBA8 accounting of the folio images, two biome atlases during turnover, a 576 × 704 terrain buffer, the largest 970 × 1186 board buffer and loupe is 34.84 MiB against the 44 MiB allocation. Browser-owned surfaces and actual GPU residency were not measured. Audio adds about 20.1 MiB of float32 mono PCM for the current 50 s score and 60 s room at 48 kHz, with temporary overlap during a crossfade.

[Chromium measurements](12-ashen-expedition/chromium-scope.json) · [WebKit measurements](12-ashen-expedition/webkit-scope.json)

The 100 ms response and sustained 60 fps transition targets remain open on the measured host. The smallest viewport uses one resource strip with labeled values and switches focus information into the intent strip during a press. It preserves the 288 px map and reachable controls in the available height. Physical iOS/Android installation, ten-minute thermal pacing, maximum GPU/PCM residency, speaker and headphone balance, three-loop listening, assistive-technology use and unassisted first-player recognition remain unverified. Automated gameplay remained muted.
