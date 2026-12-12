# Wordweft — textile studio

The six books now open on illustrated needlework samplers. A wooden loom holds the crossing grid, six distinct seam patterns identify the regional spools, and the selected cell names its position and constraints. At phone widths the spool sits under the board. On desktop it shares a second column with the active book’s rules and the crossing ledger.

## Implementation and preservation

- Vue still renders native buttons. A press previews a letter and its two crossings. Cancellation leaves the board intact. Mouse, touch and keyboard feed the same host actions. The selected cell stays in place across redraws. Arrow keys move between open cells, letter keys place from the active spool, and Escape holds the weave.
- A paid placement threads in over 150 ms. Pencil marks and ink have different marks and sounds. A rejected letter shows a knot and the rule’s reason. Check and hint update the stitch counter before their reveal. A solved board traces its validated words while the next action is available. Reduced motion keeps the marks and text.
- The six book scores and six shuttle beds use separate audio settings. The instrument and Foley layers fade on book changes, pause suspends the graph, and short cues follow validation. A saved Sprint displays its original elapsed clock.
- The kernel, topology, save version, lexicon, layouts and content IDs are unchanged. The view copies the host’s clock scalar on STEP, which avoids re-rendering a stationary non-Sprint grid. Existing all-120-stage checksums, solver runs, alternate legal words and replay tests still apply. The frozen opening save in the fixture directory came from the pre-remaster browser after its first A. [Original checkpoint](../../../game-portfolio/games/19-wordweft/tests/fixtures/original-opening.json)
- The standalone worker verifies each asset before activation and limits concurrent install requests. It ignores Vary when matching same-origin, hash-verified files, which lets Chromium reopen the Vite preview offline on its first reload. The assembled route uses the arcade’s existing finalizer, injected navigation and worker. The game retains its route, installation identity and ENABLE notice.

## Assets and evidence

| Studio material | Count | Stored bytes |
| --- | ---: | ---: |
| Six 1600 × 960 tables, six 512 × 512 counted-thread bookplates, linen tile | 13 WebP | 499,200 |
| Book music, loom ambience and 24 action cues | 36 mono Ogg/Opus | 1,785,756 |
| Montagu Slab and Work Sans Latin fonts with OFL notices | 6 | 86,902 |
| Nine-slice embroidered hem | 1 SVG | 328 |

The vectors for the 64-unit tokens, bobbins, constraint marks and 96-unit flourish are inline. Each file in the studio manifest has a SHA-256 digest and a source recipe. The 55 generated or imported files reproduced byte-for-byte in an empty output tree. The hem is directly editable SVG. Maximum visible raster art on a desktop worktable is approximately 6.9 MiB in RGBA8. A 40-second score and a 50-second bed require 7.57 MiB of mono PCM at the 22,050 Hz decode rate. All 24 short cues together require about 1.24 MiB. GPU/compositor retention and transient native decode buffers require device measurements. [Manifest and recipes](../../../game-portfolio/games/19-wordweft/scripts/studio/) · [Rights](../../../game-portfolio/games/19-wordweft/ASSET-LICENSES.md)

The local review covers 320×568, 390×844, 440×956, 1280×720 and 1440×900. The first pass corrected the table URL on the assembled route, combined the counters in an indigo chapter band, and moved the 320 px tray caption beside the tokens. The second pass added a chapter swatch, separated rivets and notes from the letter face, reinforced the current spool, and raised the pause button above the band. A final input profile moved held-letter preview into two small reactive readouts. The 24/40 px proof includes every letter, including I and W. The continuous film covers the menu, first A, pause, resume and a solved crossing. [Before/after images](../../../game-portfolio/games/19-wordweft/evidence/studio/) · [Weave 120](../../../game-portfolio/games/19-wordweft/evidence/studio/final/last-book.png) · [Alphabet](../../../game-portfolio/games/19-wordweft/evidence/studio/final/alphabet.png) · [First weave film](../../../game-portfolio/games/19-wordweft/evidence/studio/final/first-weave.webm)

## Verification

The exact-checkpoint browser test compares the same simulation tick on both sides of reload. Under shared-host WebKit, actionability waits advanced the unmodified baseline by several real timer ticks before Pause. The fixture now fixes the test clock for that comparison. All original checkpoint assertions remain. A separate live-clock Sprint test verifies elapsed time, pause and resume. The browser checks also cover the first A and 11 stitches, free notes, undo, old-save migration, Daily and Remix results restored offline, late constraints, loss/retry, completion, the 288 px compact grid and 48 px letter tokens.

Lint, TypeScript, all 34 Vitest cases, the finalized Vite build and all 48 browser cases passed. The release browser run contained 24 Chromium 159 cases and 24 WebKit 27.2 cases with zero skips, retries or failures. Unit validation used one worker and a 30-second ceiling for the 120-stage checksum sweep. Both engines decoded all 36 sound files, started the 40/50-second layers and tactile voices, suspended audio on pause, installed the scoped worker, restored the board offline, and retained a working session during a waiting update. The finalized subpath produced zero page errors, CSP violations or out-of-scope requests. [Browser results](../../../game-portfolio/games/19-wordweft/evidence/browser-results.json) · [Unit run](../../../game-portfolio/games/19-wordweft/evidence/unit-final.log)

| Final local profile | Chromium 159 | WebKit 27.2 |
| --- | ---: | ---: |
| Cold usable board, 390×844 | 699 ms | 913 ms |
| Cold response bodies through board and offline-ready | 3,356,244 B | 3,354,595 B |
| Opening press to next frame callback | 21.7 ms | 4 ms |
| Warm preview DOM commit p95, 32 holds | 0.8 ms | 2 ms |
| Warm preview next-frame p95 | 17.7 ms | 57 ms |
| Adjacent idle-frame p95 in that probe | 19.5 ms | 52 ms |
| Separate 89-frame cadence median / p95 | 16.7 / 16.7 ms | 16 / 37 ms |

The standalone distribution is **2,808,731 bytes across 68 files**, under the 11 MiB and 150-file caps. The assembled worker cached 68 entries totaling 2,805,350 body bytes. The local server counted uncompressed response bodies, including worker traffic and duplicates, against the 7 MiB cold budget. These runs used desktop emulation on an unthrottled loopback connection. WebKit’s 57 ms preview p95 exceeded the 50 ms target. An earlier shared-host release run measured 54.3 ms in Chromium and 107 ms in WebKit. Presentation timing therefore remains qualified by load. [Chromium subpath profile](../../../game-portfolio/games/19-wordweft/evidence/studio/scoped-chromium.json) · [WebKit subpath profile](../../../game-portfolio/games/19-wordweft/evidence/studio/scoped-webkit.json)

Physical iPhone Home Screen and Android installs, sustained frame pacing and input latency on the reference phones, native memory peaks, speaker/headphone listening, storage eviction under actual device pressure, and first-time player recognition remain unverified. Shared infrastructure required no changes. Verification used local servers and a single finalized arcade game scope.
