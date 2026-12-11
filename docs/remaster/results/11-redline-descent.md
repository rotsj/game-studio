# Redline Descent

Redline Descent keeps its 120 ms recoil simulation and renders the mine as a side-on excavation shaft. Each of the six strata has a separate machinery and retaining-wall plate, shelf casting, hazard treatment, guardian, score and ambience. The three suits now carry their workshop silhouettes into flight. The desktop field has a stratum log and keyboard legend. On compact phones, two instrument rows sit above the field and the 56 px steering and fire controls stay below it.

[Before, first drop and final core](../../../asset-production/redline-descent/previews/descent-review.webp) · [Local full-size captures](../../../game-portfolio/games/11-redline-descent/evidence/remaster/shipped)

## Rules and presentation

- The game reads committed snapshots to drive recoil, a 70 ms bloom, 120 ms exhaust, a 35 ms hit pose, landing compression, bank receipts and the result crack. It derives simultaneous shot and kill feedback from separate snapshot deltas. A blocked exit, plated core, prism shield and guardian cooldown have distinct indicators.
- A full-motion descent interpolates lateral movement between committed ticks. Recoil and landing respond on the input or contact edge. The trajectory preview is cached by immutable run and steering direction. Two small cached Canvas layers hold the current back wall and rail plane. Active debris is capped at 96. Reduced motion removes parallax, sprays and decorative animation while retaining target and shield marks.
- Each score carries its baritone figure and bowed metallic overtones in one channel and irregular kick in the other. The mixer combines them in flight and removes the kick in the safe chamber. Cue variation and stereo placement use presentation state. The original music and sound settings remain independent.
- All workshop cells map to existing equipment IDs. The rules file, save key, schema, action order, 30 sectors, campaign, UTC daily and bounded endless generators are unchanged. The standalone build now uses the arcade’s existing integrity-checking worker template. The assembled game retains its installed identity at `/games/redline-descent/`. No shared source changes were required.

## Asset delivery

The 68 pack files total 4,773,488 bytes. Fifteen WebP files include six 2048×1024 layered strata, the hoist illustration, two rig and drone resolution tiers, guardians, eight types of hardware and effects per stratum, suit plates and a 36-cell equipment page. Two SVG libraries supply panel and equipment artwork. Three WOFF2 subsets carry their OFL notices. The 44 Opus files comprise six 40–50 s split-stem scores, six 45 s mine-air loops and 32 mono Foley and settlement cues. The remaining JSON file maps workshop cells. The standalone build has 79 files and occupies 4,867,012 bytes, within the 14 MiB and 180-file allowances.

The highest actor tier and one level plate account for 21.13 MiB of RGBA8 before the cover, HUD pages, scaled layers and canvas backing. The renderer retains one stratum at a time. Actual peak resident texture memory and device-managed eviction were not measured. The asset ledger records source, dimensions, hashes, channel counts and durations. [Production recipes and provenance](../../../asset-production/redline-descent/README.md) · [Delivery ledger](../../../asset-production/redline-descent/delivery.json)

## Iteration and validation

The first integrated captures showed the Foundry fan stretched vertically and the pilot’s outline disappearing beside it. Aspect-correct sampling, a darker back wall, a larger rig/drone scale and a brighter double-rim ore resolved those conflicts. A second review exposed detached shelf lips and the lack of a guardian cue below the camera. Narrow rear hangers, per-stratum castings, a corrected boot pivot and an offscreen lock indicator addressed them. Inspection of the assembled menu led to a separate row for the arcade navigation and update controls.

The local evidence includes all five requested viewports, simultaneous steering and firing, the legally reached final guardian, reduced motion, an uninterrupted first drop through pause/resume and the first safe chamber, and the native result screens. Older menu and flight captures remain on disk as comparison material. [Local baseline frames](../../../game-portfolio/games/11-redline-descent/evidence/remaster/before) · [Flight through the first chamber](../../../game-portfolio/games/11-redline-descent/evidence/remaster/flight-to-chamber.webm)

The assembled-scope check used the real arcade finalizer, navigation, update module, worker and game CSP. Chromium and WebKit installed 79 cache entries totalling 4,862,019 bytes, performed the opening shot, and restored the run and fired again offline. In both engines the manifest ID matched the public route. The checks recorded zero out-of-scope game requests, CSP violations or uncaught errors through the offline action.

| Assembled launch | Chromium | WebKit |
| --- | ---: | ---: |
| Response body bytes through the first kill | 6,116,404 | 6,056,642 |
| First kill | 2.27 s | 1.44 s |
| Worker ready when checked | 2.81 s | 2.43 s |

The local server counted uncompressed response bodies from the page and worker, including duplicate fetches. Both launches fit the 8 MiB first-play allowance. Chromium’s page connection used 10 Mbit/s and 100 ms RTT. The worker traffic may have bypassed that throttle. WebKit used loopback. Both samples registered the first kill within 5 s. [Request and cache measurements](../../../game-portfolio/games/11-redline-descent/evidence/remaster/metrics/subpath.json)

A 144-frame desktop Chromium sample at 390×844, DPR 2, held an earned final guardian alive. Median frame interval was 16.7 ms and p95 was 33.3 ms. The same browser measured 16.8 ms p95 on an empty page. The game’s measured presentation callback was 1.3 ms p95 and the 120 ms rule-and-save callback was 8.2 ms p95. A more heavily contended sample had a 116.7 ms p95 frame interval. The local renderer missed the 22 ms frame target. The iPhone 13 and Pixel 6a frame budget, physical touch latency, Home Screen lifecycle, live texture residency, loop-boundary listening and mono/headphone mix remain unverified. [Guardian frame sample](../../../game-portfolio/games/11-redline-descent/evidence/remaster/metrics/guardian-cadence.json)

Lint, type checking, production build and all 32 Vitest cases passed. Tests exercised the original 40-seed progression sweep, the 24 module behaviors and 12 weapon signatures, verified kernel replay, and a legacy run without an engine journal through its next landing. With effects enabled and with reduced motion, the opening kill count advanced from zero to one and the first shelf restored seven charges with matching hull, gems, cargo and combo.

Browser coverage included two independent thumbs, cancellation, keyboard fire, daily and endless mid-flight continuation, win/loss, retry, pause/resume, safe-chamber background audio suspension, cache repair and waiting updates. All 44 Opus files decoded and the saved first kill survived offline reload. Chromium’s original amber-frame assertion exposed an intermittent blended border during the first-action guide. The guide now pulses a separate inner highlight while keeping the control edge stable. The WebKit suite skips its Chromium-protocol-only native multitouch case.

Across the full suite and the targeted reruns after the safe-chamber and guide fixes, 19 distinct Chromium cases and 18 distinct WebKit cases passed. The native Chromium multi-touch case accounts for the one WebKit skip.
