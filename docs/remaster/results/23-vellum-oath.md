# Vellum Oath · Phase 3

Vellum Oath now plays across an illuminated legal folio. The desk keeps the next three intentions, both law positions and the cost of a broken promise visible as the hand changes. The arcade route and installed identity remain `/games/vellum-oath/`. [Before](23-vellum-oath/before-duel.png) · [After](23-vellum-oath/duel-390.webp) · [Recorded opening duel](23-vellum-oath/first-duel.webm)

## Court, clauses and sound

Eight engraved ovals frame the painted rivals. Eighteen clause engravings have four school-specific tool marks and ink separations. Native text shows the edict, forecasts, prices and result. An eight-card hand scrolls horizontally. Desktop adds a side codex. Revision pairs the deck with offers, upgrades, removal, rest and route risk. [Cover](23-vellum-oath/after-cover.webp) · [Revision](23-vellum-oath/revision.webp) · [Defeat](23-vellum-oath/defeat.webp) · [Victory](23-vellum-oath/victory.webp)

Keyed leaves keep duplicate IDs distinct. A lifted copy follows one transform per frame. Release reads the live drop boundary and dispatches once. Escape, canceled and unpaid drops return the leaf over 90 ms without spending ink. Charge labels, a wax fracture, damage ripple and ink underline follow the result. Reduced motion keeps selection, charges and debt readable in place. [Denied write](23-vellum-oath/denied.webp)

A 64 s stereo chamber ground supports a separately sampled instrument color per school. Eight house cadences, four nib strokes, two wax stamps, a snap with a low resonator, page turn, ward, healing, impact and settlement share a 48 kHz mono bank. Two room recordings run for 20 and 24 s. Playback caps cue voices at five, ducks the beds during actions and stops on pause or background. Music and effects keep independent saved switches. [Cue map](../../../game-portfolio/games/23-vellum-oath/public/folio/cue-map.json)

## Delivery and preservation

| Runtime collection | Contents | Bytes |
| --- | --- | ---: |
| Printed leaves | Four transparent 1260 × 1680 pages, each with eighteen registered 420 × 280 cuts | 1,183,046 |
| Court | Eight 512 × 640 portrait crops plus eight removable vector crests | 606,308 |
| Score, cues and rooms | Four AAC-LC files | 1,060,082 |
| Desk and typography | Three 960 × 1280 desk treatments, deck back, paper, nine-cell wax sheet, subset book serif, cue index and notices | 101,005 |
| New local folio assets | 34 runtime files | 2,950,441 |

The original atlas remains available offline. CSS embeds eight vector status masks. The inventory records registrations, sample windows, hashes and the OFL-licensed Court Book font subset. Local recipes use Pillow, NumPy, Inkscape, FFmpeg and fontTools. [Inventory](../../../asset-production/vellum-oath/inventory.json) · [Generators and provenance](../../../game-portfolio/games/23-vellum-oath/ASSETS.md) · [Credits](../../../game-portfolio/games/23-vellum-oath/public/folio/CREDITS.txt)

Content definitions, rules, the Nullbound kernel, the version-one save and replay contracts are unchanged. A checkpoint produced by the preceding build restores in both browser engines. Each actual UI command from that restore was compared with a separately loaded kernel through the next offer and deck revision. A second mixed-school run checks both law slots, duplicate hand IDs, three- and four-beat expiry, break damage, debt collection, rejected actions and restored hand order. Daily, seeded expeditions, Endless, chapters, medals, ascensions and their original progress remain available. [Legacy fixture](../../../game-portfolio/games/23-vellum-oath/tests/fixtures/legacy-v1.json) · [Subpath scenarios](../../../game-portfolio/games/23-vellum-oath/tests/folio.spec.ts)

## Browser review

The first review replaced a duplicated desktop portrait with the selected leaf and corrected illegible pause and slot marks. The next pass redrew the pressed-leaf ornament, corrected portrait focal points and reclaimed room on short phones. An eight-card run exposed a clipped End Beat at 1280 × 720 and a school label colliding with wrapped rules. The shorter desk and flexible engraving height address both. [Old cover](23-vellum-oath/before-cover.png) · [New cover](23-vellum-oath/after-cover.webp)

| CSS viewport | First duel | Crowded court with reduced motion |
| --- | --- | --- |
| 320 × 568 | [Opening](23-vellum-oath/duel-320.webp) | [Eight cards](23-vellum-oath/busy-320.webp) |
| 390 × 844 | [Opening](23-vellum-oath/duel-390.webp) | [Eight cards](23-vellum-oath/busy-390.webp) |
| 440 × 956 | [Opening](23-vellum-oath/duel-440.webp) | [Eight cards](23-vellum-oath/busy-440.webp) |
| 1280 × 720 | [Opening](23-vellum-oath/duel-1280.webp) | [Eight cards](23-vellum-oath/busy-1280.webp) |
| 1440 × 900 | [Opening](23-vellum-oath/duel-1440.webp) | [Eight cards](23-vellum-oath/busy-1440.webp) |

The four school sheets and eight house portraits were inspected against live native text at CSS-pixel scale. The assembled build resolves every ID, house and edition locally while offline. [Cinder](23-vellum-oath/school-ember.webp) · [Thicket](23-vellum-oath/school-jade.webp) · [Bastion](23-vellum-oath/school-iron.webp) · [Refrain](23-vellum-oath/school-echo.webp)

[Stag](23-vellum-oath/house-0.webp) · [Fox](23-vellum-oath/house-1.webp) · [Owl](23-vellum-oath/house-2.webp) · [Serpent](23-vellum-oath/house-3.webp) · [Tortoise](23-vellum-oath/house-4.webp) · [Moth](23-vellum-oath/house-5.webp) · [Crane](23-vellum-oath/house-6.webp) · [Lion](23-vellum-oath/house-7.webp)

## Tests and budgets

The standalone build comprises 46 files and 3,880,486 bytes. The assembled arcade scope comprises 47 files and 3,887,880 bytes (3.71 MiB), against allowances of 145 files and 24 MiB. Cache Storage contained 46 entries and 3,879,600 response-body bytes in both browser engines. The finalizer uses the existing integrity-checking worker, game cache prefix and scoped build templates. All background resources and audio reside under the game path. Shared infrastructure changes were unnecessary.

At 440 × 956 and DPR 2, the Linux fixture limited page and worker traffic to 10 Mb/s aggregate with 100 ms request latency. It recorded uncompressed bodies with revalidation. Warm resume continued an offline save. The 120 drag intervals include moving a held leaf. Tracing and audible output were disabled on the shared test host. [Chromium request log](23-vellum-oath/chromium-profile.json) · [WebKit request log](23-vellum-oath/webkit-profile.json)

| Measured milestone | Chromium | WebKit |
| --- | ---: | ---: |
| First usable control, bytes / time | 479,314 / 0.84 s | 440,256 / 0.77 s |
| First successful write, delivered bytes / time | 1,306,370 / 1.74 s | 1,810,855 / 2.49 s |
| Cold transfer through offline-ready, bytes / time | 5,698,502 / 6.35 s | 5,698,735 / 6.48 s |
| Duplicate requests across the session | 22 of 70 | 21 of 69 |
| Warm offline resume | 0.43 s | 0.49 s |
| Drag median / p95 / p99 / longest | 16.7 / 16.8 / 49.9 / 66.6 ms | 16 / 29 / 62 / 190 ms |

Both first-play transfers fit 3.5 MiB. Full installation also downloads the other school sheets, rooms, portraits and endings. Its worker refetches some foreground resources during integrity verification. Chromium met the 18 ms drag p95 target. WebKit exceeded it, and both desktop samples exceeded the 33.4 ms p99 target.

Four decoded clause sheets require 32.30 MiB as RGBA8. Adding a 960 × 1280 desk, one portrait, wax, paper and a deck back gives 39.39 MiB. An extra desk and portrait during a transition bring the image estimate to 45.32 MiB. If the browser retains all eight house-map portraits and a second desk with those four sheets, the raster estimate reaches 52.82 MiB before compositor surfaces. Actual image retention, vector masks, device scaling and mipmaps depend on the engine. The physical 52 MiB residency limit remains unmeasured. The mono cue bank decodes to about 5.15 MiB of 48 kHz float PCM. Music and room beds use streaming media elements. Chromium reported a 10.46 MiB JavaScript heap sample after the offline drag. WebKit did not expose this counter.

Lint, TypeScript checks, the production build and all 29 rule, decision and determinism tests passed. Chromium and WebKit each passed all 18 browser tests, including first-install failure and recovery. Browser coverage exercises first, middle and final six-duel chapters through real actions, victory, defeat, revision, pause/resume, touch, keyboard, rejected actions and legacy saves. Both browsers installed the assembled scope under the production CSP, decoded all four AAC resources offline, read every school and house, and verified waiting updates, uninterrupted saves and repair of missing or corrupted entries. The crowded hand received a separate check for full End Beat visibility and text-label separation at every review width.

With Tideglass and Vellum Oath open on one origin, a Vellum update encountered a 503, an interrupted response and a simulated quota exception. Both browsers kept the active editions and saves. A complete update waited for the old court client to close, then both games accepted an offline action. A failed first install now reports its status and discards its rejected cache so the next action can retry. [Two-title results](23-vellum-oath/two-title.json)

Physical iPhone Home Screen and Android installation, long thermal runs, device input-to-display latency, physical storage eviction and sustained quota pressure, speaker/headphone listening and independent first-player readability remain unverified. The illustrations reuse the same eighteen motif compositions across schools as specified. The score's school colors use short separately triggered layers over the common ground. Validation stayed local.
