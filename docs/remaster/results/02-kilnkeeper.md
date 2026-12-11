# Kilnkeeper · Phase 3 remaster

Greenbank Pottery now has a front-facing illustrated kiln, a shelf of signed studio ware and a firing ledger. A player can hold either opening Amber vessel to try the batch, see each piece earn three renown and read the separate three-point glaze match before firing. The first pair settles on turn one at nine renown, heat four and four actions remaining. [Local before-and-after comparison](../../../game-portfolio/games/02-kilnkeeper/evidence/comparison.jpg)

## Implementation

- Svelte components register the kiln, vessel plates, shelf, receipt and result to the original stage, piece and heat values. The press previews the batch before release. Vent and stoke rotate the dial immediately. Exact, near and cracked work have different prints, symbols, text and sounds. The latch, six-frame firing strip, light, staggered reveal and glaze braid run independently of the committed turn. The result and retry controls are available as soon as the rules settle. [Workbench components](../../../game-portfolio/games/02-kilnkeeper/src/bench/)
- The original twelve commissions, v5 state validation, Nullbound host, deterministic replay, scoring, move costs, marks and collection progression remain in place. Two optional presentation fields retain finished glaze grades and the pre-fire heat across a reload. Older profiles retain their original game state and the ledger reconstructs a receipt when the recorded consequences identify it. [Receipt restoration](../../../game-portfolio/games/02-kilnkeeper/src/bench/receipts.ts)
- The two-take Foley families cover clay contact, selection, draft, vent, fire latch, exact glaze, matte glaze, fracture, synergy and both commission results. A selected batch admits the 68 BPM marimba over the room bed. The sample player bounds voices, ducks the bed and releases inactive loop buffers. Sound, music and reduced motion retain independent settings. [Studio audio](../../../game-portfolio/games/02-kilnkeeper/src/bench/StudioSound.ts)
- The standalone worker stages and hashes the complete scoped installation before activation. The aggregate build uses the existing arcade finalizer, route, manifest identity and navigation. The release needed no shared infrastructure changes. [Standalone worker generator](../../../game-portfolio/games/02-kilnkeeper/scripts/finalize.mjs) · [Local aggregate verification](../../../game-portfolio/games/02-kilnkeeper/scripts/verify-assembly.mjs)

## Production assets

| Set | Delivery |
| --- | --- |
| Studio and instruments | Three 2048×1365 AVIF chapter plates, four seasonal cutting illustrations, open and closed doors, a 16-frame ash sheet, 28 SVG tool marks and an illustrated installation icon. |
| Ceramics | Six forms, four body variants, three glazes and five state plates. Eighteen registered WebP sheets and eighteen 2× UI PNG alternatives include the six-frame transformations. The 360 transparent 512 px WebP masters are bundled separately from the installation. |
| Audio and type | Twenty-two 48 kHz mono Ogg effect variants, four 75-second Ogg loops and two local OFL Latin variable fonts with their notices. The audio ledger records samples, loop bounds, PCM levels, encoded loudness and true peak. |

The 81 art, music, font and license delivery records match the runtime file digests. Normal builds read the checked-in assets. [Production recipes and archive](../../../asset-production/kilnkeeper/README.md) · [Delivery hashes](../../../asset-production/kilnkeeper/delivery.json) · [Provenance](../../../game-portfolio/games/02-kilnkeeper/ASSET-LICENSES.md)

## Visual review

The local captures include the cover, opening, two-piece forecast, settled receipt and a three-piece Cobalt Run batch at 320×568, 390×844, 440×956, 1280×720 and 1440×900. Additional frames show pause, exact settlement, crack risk, a shattered shelf and the reduced-motion equivalent. An uninterrupted capture follows the first commission through firing, pause, resume and success. [Final frames](../../../game-portfolio/games/02-kilnkeeper/evidence/final/) · [First commission clip](../../../game-portfolio/games/02-kilnkeeper/evidence/final/first-commission.webm) · [Baseline frames](../../../game-portfolio/games/02-kilnkeeper/evidence/before/)

1. The first browser proof revealed that CSS variables resolved plate URLs below the bundle directory. The plate resolver now anchors them to the game document. The narrow mast also received a single-line imprint. Both checks ran again under the production subpath.
2. In the loaded frame, the warm pots blended into the firebrick and the desktop receipt left a large blank area. The revision added a key line, a larger one- or two-piece chamber scale, distinct fracture edges, a printed outcome stamp and the permanent desktop firing scale. Held danger and near matches now have different border patterns.
3. At 320×568 a third forecast row pushed the fire control over the heat controls. The compact view combines the commission, renown, moves and pause in one header and keeps both action rows together. The horizontal shelf retains complete vessel labels and a visible next-piece edge.

## Validation

The game passed lint, Svelte type checking and 23 Vitest checks. The rules tests exercise deterministic winning lines for all twelve commissions, recorded replay checksums and v5 checkpoint continuation. Added receipt tests compare every authored shelf at heat zero through nine. Browser coverage exercises real campaigns, both settlement outcomes, held cancellation, a refused fourth piece, keyboard-only reduced-motion completion, historical save restoration, waiting updates, cache repair and offline decoding of all 26 sounds and 40 raster exports. [Rules and browser coverage](../../../game-portfolio/games/02-kilnkeeper/tests/)

The full 440×956, DPR 2 run passed 35 of 36 Chromium/WebKit cases, including all twelve real touch commissions in both engines. The Chromium waiting-update check reached its 30-second limit. Bounding the standalone install and promotion queues to four concurrent operations reduced that check to 9.8 seconds. All eight final worker, media-decoding and compact-layout cases passed across both engines, covering the remaining case. The compact test verifies that the complete three-piece shelf clears both action rows at 320×568. Result-to-retry measured 28.5 ms in Chromium and 81 ms in WebKit. [Full dual-engine run](../../../game-portfolio/games/02-kilnkeeper/evidence/complete-campaign-browser-results.json) · [Final worker verification](../../../game-portfolio/games/02-kilnkeeper/evidence/worker-browser-results.json)

### Local measurements

| Measure | Result |
| --- | --- |
| Standalone installation | 5,623,647 bytes across 88 files, within the 145-file and 11 MiB caps. |
| Assembled installation | 5,631,065 bytes across 89 files. Both engines installed the real Kilnkeeper subpath, reopened it offline and completed the saved commission at 19 renown with its installed PWA identity. |
| Active image estimate | A 2048×1365 RGBA plate and six 1408×512 RGBA vessel sheets total 27.16 MiB. The small door, ash and UI layers are additional. Browser-retained surfaces across chapter transitions were not instrumented. |
| Desktop frame sample | 180 consecutive frames of a three-piece Cobalt Run batch at 390×844, DPR 2, produced 16.7 ms median, 16.8 ms p95, 33.3 ms p99 and a 66.7 ms maximum. |

The assembled route served 1,469,885 response-body bytes by the first usable Chromium control and 627,290 in WebKit. Cold first selections took 1.99 s and 3.67 s respectively. Cold transfer through the checked offline installation came to 6,541,551 and 7,015,387 bytes, including 22 and 24 duplicate responses. Each browser stored 5,617,470 response bytes in its 88-entry cache. The warm offline action took 1.05 s in Chromium and 2.46 s in WebKit against a 2 s target. Timings include Playwright input delivery. Chromium's page target used a 10 Mb/s, 100 ms RTT profile, and worker traffic may use the host connection. WebKit used the local connection.

[Aggregate transfer, cache and offline results](../../../game-portfolio/games/02-kilnkeeper/evidence/assembled-scope.json) · [Frame intervals](../../../game-portfolio/games/02-kilnkeeper/evidence/final/frame-samples.json)

The 320 px layout allows the chapter header to give way to the compact commission identifier. The chamber includes its gauge and ledger in the portrait height allocation. Physical iPhone and Android installation, sustained device frame pacing, resident GPU memory, actual device storage pressure, headphone and mono-speaker listening and first-time player recognition remain unverified.
