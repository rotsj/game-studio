# Tint Tactics — Phase 3

The playable remaster keeps the TypeScript/DOM/SVG renderer and the original campaign, daily and endless games. The new printmaker’s slab uses thick gouache blocks, stamped denominations, clipped glass, brass pins, a patterned wild, striped row shutters and a live input-direction stencil. A handbook illustrates each rule. The title, index, pause, controls, settlement and installation mark share the studio’s paper, ink and lettering.

## Play and preservation

The presentation reads committed source/destination pairs from the existing host. Forward travel lasts 140 ms, a merge blooms for 110 ms, and Undo travels in reverse. A held drag uses the actual preview, including rotated moves. A blocked direction gives a short nudge and reason. A solid direction plate marks the worker’s answer. A fresh press immediately takes control of the committed state. Reduced motion uses a short opacity change. Move buttons, keyboard controls, pointer cancellation, storage keys, route and installed identity are retained.

The puzzle file, solver, kernel, topology, hints worker and save schema match the baseline. Tests fingerprint the 48 contracts, independently solve them at their published pars, replay journals and check all 144 stars. The browser suite completes all 48 through visible controls, verifies move-limit loss, and restores legacy and damaged-checkpoint saves through their next move. Additional coverage compares Up, Undo and a captured swipe cell for cell, checks a real mid-preview cancellation, and confirms that a worker hint preserves the board.

## Assets and delivery

The standalone build has **54 files totaling 2,877,792 bytes (2.74 MiB)**, against 7 MiB and 90 files. All media and fonts load from the game scope. Each standalone cache entry is hashed before activation, with four concurrent install requests. The assembled test exercises the arcade’s actual finalizer, navigation, manifest rewrite and service worker at `/games/tint-tactics/`.

| Shipped collection | Contents |
| --- | --- |
| Artwork | Six 1600 × 920 seeded WebP monoprints with book-specific stencil impressions, an editable palette/brush/tube illustration, an inline 48-unit symbol library, live value faces and app icons |
| Type | Three local Nunito Latin WOFF2 weights and the original SIL OFL license |
| Audio | 18 mono Opus event cues, six 35-second scores and six 45-second paper ambience loops, totaling 2,228,853 bytes |
| Mix | Cue variants follow interaction order. The score crossfades between books, cues duck the background, and pause releases active voices. All 30 assets decoded in both browsers. Maximum decoded peak was 0.599 full scale. |

A decoded paper occupies 5.62 MiB in RGBA. Two overlapping papers occupy 11.23 MiB against the 16 MiB visual-source allocation. Runtime browser compositor allocations depend on DPR and implementation. At 48 kHz, the two active mono audio beds use 14.65 MiB float PCM, temporarily doubling during a crossfade. [Asset hashes, byte sizes and content mappings](../../../game-portfolio/games/16-tint-tactics/scripts/production/inventory.json) · [Recipes and rights](../../../game-portfolio/games/16-tint-tactics/ASSET-LICENSES.md)

## Browser measurements

Both browsers ran locally with muted output. A cold assembled-scope run used a server-wide 10 Mb/s transfer budget and 100 ms response delay. The figures include concurrent installer response bodies. Warm timings cover offline reload, Continue, Undo and the next committed Up.

| Browser | Visible Play | First committed move | Bytes through move | Complete offline cache ready | Cold body bytes through ready | Warm continuation |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chromium | 0.90 s | 1.78 s | 425,903 | 5.59 s | 3,443,679 | 1.02 s |
| WebKit | 1.12 s | 3.00 s | 1,485,898 | 5.09 s | 3,299,771 | 1.49 s |

Chromium observed 14 repeat requests and WebKit observed 13 while the shell and installer overlapped. Assembled Cache Storage contained 54 scoped entries and 2,876,683 body bytes. The browser tests exercise scoped fonts and assets under the shipped CSP, offline campaign and daily actions, a worker hint, settings, save restoration, waiting updates and damaged-cache repair. A separate interrupted-update probe returned a 503 for the sixth book. Both browsers rejected that installation, preserved the previous board and unrelated cache, and allowed an offline Undo and reapplication. The five-view screenshot test checks the Undo dock and direction target sizes on the dense final contract. A 320 px proof preserved focus after keyboard activation, fitted a restored 49,152-value face and kept the Settings back button reachable with text enlarged to 200%.

On the dense 390 × 844 Chromium board, 40 delivered drag events reached the next animation-frame callback in 3.1 ms median, 14.1 ms p95 and 95.2 ms maximum. This desktop observation measures event-to-frame callback latency. Physical touch-to-display performance needs device measurement.

## Visual review

The opening, played and high-density frames were captured and inspected at 320 × 568, 390 × 844, 440 × 956, 1280 × 720 and 1440 × 900. At 320 px the framed slab measures 288 px and the four arrow targets are 52 px high. The uninterrupted local clip covers starting a table, moving, undoing, pausing, resuming, canceling a preview and earning stars.

1. The integrated compact view spent a full row on duplicate branding and pushed status below the dock. The first refinement folded pause into the table heading, condensed the rule counters, replaced a missing pause glyph with a drawn stencil and kept the handbook in the compact pause menu.
2. The opening ring indicated a source without its travel edge, the rotating input needed a physical direction reference, and portrait cropping hid much of the printed surface. The next refinements added the edge stencil, mapped direction plates, book-specific stencil impressions and a portrait crop that exposes the brush pull. Result layouts reserve space for the actual earned stars and next action.

[Before](../../../game-portfolio/games/16-tint-tactics/screenshots/review-before.webp) · [After](../../../game-portfolio/games/16-tint-tactics/screenshots/review-after.webp) · [Title and settlement screenshots](../../../game-portfolio/games/16-tint-tactics/screenshots/)

Full-size local evidence is in the game’s `evidence/remaster/` directory, including `before/`, `integrated/`, `pass1/`, `final/`, the 9.6-second `final/studio-play.webm`, input latency, audio decode, cold/warm delivery and offline-install records.

## Validation and remaining work

Lint, typecheck, production build and 25 unit/rules/replay tests passed. All 20 browser cases passed in Chromium and all 20 passed in WebKit across runs. In WebKit, the 48-contract visible-control traversal completed at DPR 2 in 3.3 minutes. Loaded repeat runs exceeded the unchanged four-minute campaign-test deadline. Two stopped on table 45. The screenshot check originally allotted 30 seconds for five navigations and captures. One repeat exhausted this allowance after an earlier 14.1-second pass. The new five-view check retained the same geometry assertions and passed separately in 55 seconds with a 90-second allowance for all five captures. The updated assembled offline and cancellation tests also passed separately in both engines. An additional uninterrupted release-build check activated the visible semantic direction controls in each engine, checked every move, and finished with 390 legal slides, 48 won contracts and 144 stars.

The studio uses baked stencil impressions on the paper and live SVG stencils for active constraints. The smallest layout opens its illustrated handbook from Pause. Physical iPhone and Android Home Screen installation, sustained on-device frame pacing, maximum endless numeral proofing on a phone, speaker/headphone listening, real browser-quota exhaustion and independent first-time player recognition remain unverified. Shared infrastructure required no changes. The assembled-scope fixture uses only this game.
