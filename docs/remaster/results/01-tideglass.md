# Tideglass · Phase 3 remaster

The remaster uses the existing arcade route at `/games/tideglass/`. All 60 campaign charts, six districts, campaign replay, dated Daily and seeded Remix use the original TypeScript and Nullbound simulation. The game adds a brass-and-glass inspection board, six engraved harbours and a locally produced maritime score. The PWA keeps its existing identity. [Production brief](../production/01-tideglass.md) · [Before and after, chart 51](../../../game-portfolio/games/01-tideglass/evidence/remaster/comparison.jpg)

## Implementation

- The SVG renderer registers fittings, valves, links and island symbols to the model’s actual port masks and wet set. One persistent SVG symbol sheet supplies both the board and its held preview. A dashed ghost predicts a legal turn. Release rotates its fitting over 160 ms, delays its linked partner by 40 ms and fills new water at 90 ms per tile. The held route travels at 140 ms per tile. The 12 impact variants, directional sputters, per-cell score and three foam densities follow the committed result. [Chart renderer](../../../game-portfolio/games/01-tideglass/src/chart-art.ts)
- Turn, Surge and score sit above the field. The bottom shelf holds the objective and Restart. Desktop adds a district rail and a chart key. At 320 px a six-column chart uses the full 288 px grid for 48 px cells. Coordinates link dark targets to the failure report. Touch, mouse and keyboard retain their original turn semantics. Reduced motion keeps state, route and focus feedback. [Interface](../../../game-portfolio/games/01-tideglass/src/interface.ts)
- The first legal turn admits the 16-bar celesta and harmonium loop over two 80-second harbour stems. The music and effects preferences remain independent. Flow, dry sputter, link, valve, Surge, failure, completion, medal, district and Daily cues are selected from game events. Playback caps concurrent effect voices and ducks the bed for settlement. [Audio implementation](../../../game-portfolio/games/01-tideglass/src/platform.ts)
- The standalone worker verifies every response against its digest before promoting a staged installation. Failed installs preserve the prior working version. The integrated site uses its existing scoped worker. All runtime code, art, fonts and sound load locally under the game scope. [Standalone finalizer](../../../game-portfolio/games/01-tideglass/scripts/finalize.mjs)

## Asset delivery

| Collection | Delivered |
| --- | --- |
| Chart | 32 SVG modules, including wet/dry pipe families, ceramic socket, pump, harbours, valves, delivery marks and six district frames. Quarter turns use registered centre pivots. |
| Harbour | Six 2048 × 1024 AVIF plates and three transparent SVG weather layers. The first district opens on a lighthouse, with island settlements, drawbridge works, buoy channels, chimneys and an aqueduct across later districts. |
| Audio | 33 mono 48 kHz Ogg Opus assets. Six flows, four blocked-port sputters, four linked clicks, three completion stingers, three medal fanfares, ten further action/result cues and three loops. |
| Type and interface | Five local WOFF2 subsets across Barlow, Barlow Condensed and Spectral, their OFL notices, vector interface icons with 24/32/48 px proof sheets, and four launcher icon exports. |

The delivery manifest checksums 86 source or runtime assets. It labels the three inspection sheets and the chart modules embedded into JavaScript. Rebuild the chart kit with `chart-kit.py`, the harbour plates with `harbours.py`, the audio with `audio_recipe.py`, the icons with `insignia.mjs`, and the checksum inventory with `delivery.py`. The pinned `fonts.py` importer reads three Fontsource 5.3.1 tarballs. Recipes live under `asset-production/tideglass/`. [Delivery manifest](../../../asset-production/tideglass/delivery.json) · [Notices](../../../game-portfolio/games/01-tideglass/ASSET-LICENSES.md)

## Visual review

The same capture sequence recorded the title, opening board, first scored release and restored chart 51 at 320×568, 390×844, 440×956, 1280×720 and 1440×900. The PNGs and uninterrupted 390 px voyage clip are local, ignored evidence. [Baseline captures](../../../game-portfolio/games/01-tideglass/evidence/remaster/before/) · [Final captures](../../../game-portfolio/games/01-tideglass/evidence/remaster/final/) · [Voyage clip](../../../game-portfolio/games/01-tideglass/evidence/remaster/final/first-voyage.webm)

1. The first integrated frames sometimes showed a hand and targets before the external pipe art painted. The board now paints from shared inline symbols. The 720 px-high desktop shelf initially fell below the screen. Moving its controls into the right rail kept the field centred and Restart visible.
2. On the compact dense chart the original inset consumed part of each touch target. The compact view now gives the six columns equal 48 px cells, with the engraved frame overlaid. The launch text initially crossed the moon and lamp. Reframing the mobile print and retaining its decoded image across screen changes cleared both silhouettes. The shoreline, waves and district landmarks received a second engraving pass.
3. The outcome review separated a first medal from an improved medal, fixed the singular turn count and made unresolved target coordinates a complete sentence. Completion and award cues now land with the settled winning route. Sampling live glyphs over all six harbours found the longest district heading reached 2.71:1 against the moon. A stronger indigo overlay raised the worst sampled heading to 5.46:1 at 390×844. Other sampled labels measured at least 8.19:1. [Interaction, pause, medal, defeat and monochrome review](../../../game-portfolio/games/01-tideglass/evidence/remaster/final/outcome-review.jpg)

## Verification

- Strict TypeScript lint, type checking, 29 unit/model tests and the production build passed. The rules file matches the pre-remaster Git blob `b67e22c9b1de4f65d4407ffe9528cbfb89742a3c`. Tests exercise seed repeatability, 1,200 generated chart/seed combinations, score history, kernel replay, rewind and save/load continuation.
- 50 browser cases passed across Chromium and WebKit, with zero skipped, failed or flaky cases. The final header-only contrast adjustment received a separate six-district pixel check and a full-site Chromium smoke run. The standalone worker version is `ef4b225d45017858`. [Browser results](../../../game-portfolio/games/01-tideglass/evidence/browser-results.json) · [Contrast samples](../../../game-portfolio/games/01-tideglass/evidence/remaster/final/contrast.json)
- Both engines played the entire campaign sequentially offline on the assembled subpath, restored halfway through and matched every final chart to the model. Four Daily and four Remix actions matched saved SHA-256 reference logs from revision `9489375`. The first hinted release spent one turn and scored 100. Native touch cancellation, drag-away cancellation, repeated turns, keyboard-only completion, pause/resume, old profiles, cache corruption, rejected installs and waiting updates were exercised.
- All 33 Ogg assets decoded in Chromium and WebKit. All 86 delivery records matched their source bytes and digests. The 320 px proof crops a valve, linked rotary, wet elbow and unmet harbour from one real chart. A 200% reading-panel check kept Back reachable. [Native-size fittings](../../../game-portfolio/games/01-tideglass/evidence/remaster/final/valve-link-wet-elbow-unmet-harbour.png) · [Distinct award treatments](../../../game-portfolio/games/01-tideglass/evidence/remaster/final/awards-review.jpg)
- A separate local assembly used all 28 existing game builds and the real arcade builder. Its 469 files totalled 12,297,735 bytes. On that site, muted Chromium made the hinted Tideglass move and reopened its save offline with Kilnkeeper installed on the same origin. Both games retained their own cache and reopened offline. [Assembled title](../../../game-portfolio/games/01-tideglass/evidence/remaster-full-site-menu.png) · [Assembled play](../../../game-portfolio/games/01-tideglass/evidence/remaster-full-site-play.png)

## Measurements and limits

| Measure | Local result | Allocation |
| --- | ---: | ---: |
| Cold transfer through usable board | 2,363,723 bytes (2.25 MiB) | ≤3 MiB |
| Standalone install | 2,306,062 bytes · 62 files | ≤7 MiB, ≤110 files |
| Assembled Tideglass scope | 2,313,949 bytes · 63 files | ≤7 MiB, ≤110 files |
| Chart 58, 36 occupied cells, 240 desktop frames during input | 16.8 ms p95 | ≤22 ms p95 on reference phone |

On local ARM64 macOS in muted Chromium 160 at 440×956 and DPR 2, the usable board appeared in 602 ms. The first rotation committed in 672 ms and the worker was ready when checked at 673 ms. One held input took 37.5 ms to its next preview frame callback. Seven releases took 15.0–20.8 ms to the next frame callback. The 10 Mbit/s, 100 ms RTT profile applied to the Chromium page target. Worker requests may use an unthrottled target. The server counts compressed response bodies for all requests started by each marker, including in-flight bodies, and excludes HTTP headers. The reload restored the saved chart offline. An in-flight worker update request crossed the offline toggle. [Request and timing samples](../../../game-portfolio/games/01-tideglass/evidence/remaster-benchmark.json)

One harbour decoded to RGBA8 is 8 MiB. A transition can involve two plates (16 MiB), and browser-retained surfaces add to that. The 24 MiB resident imagery ceiling has no measured physical-device result. Audio decoded to float32 at 48 kHz is a separate allocation. The full mono bank would occupy 42.94 MiB as float32 PCM. Playback decodes sounds on demand and retains decoded buffers for the session.

The desktop board reaches 720 px where height permits and scales down to keep the HUD and actions on screen at 1280×720. The compact six-column crop is the presentation adjustment to the original board surround. Physical iPhone Home Screen and Android installation, sustained phone frame pacing, resident GPU memory, mono speaker/headphone listening, storage eviction under device pressure and first-time player recognition remain unverified. The release required no shared infrastructure changes. Validation ran locally and did not publish a release.
