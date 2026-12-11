# Crown & Consequence

The Svelte court now presents each audience across an illustrated writing desk. The speaker’s face, profession and heraldic affiliation stay above the petition. Both decrees show their real forecast, including signs and crests. The calendar and all four exact balances remain visible through a swipe. A seal opens the year and text of a pending promise under its principal affected power. Desktop readers see recent rulings and accounts alongside the court. The compact folio uses a 288 px petition and a two-by-two meter strip. [Before court](../../../game-portfolio/games/14-crown-and-consequence/screenshots/remaster/before-court.webp) · [Remastered court](../../../game-portfolio/games/14-crown-and-consequence/screenshots/remaster/after-court.webp) · [Pending promises](../../../game-portfolio/games/14-crown-and-consequence/screenshots/remaster/dense-ledger.webp)

## Art and sound

Twelve original 768 px busts have registered facial layers, role objects and 24 conditional costume favours. The six architectural backdrops combine a common seated horizon with a cloister, drying gallery, fleet, winter stores and festival lanterns. The register contains eight trait badges, sixteen legacy dies and 26 promise seals, with 256 px wax impressions. The book uses a local OFL serif for petitions, a blackletter face for era headers, original chapter initials and locally drawn application icons. The inventory binds all 120 cards to a speaker and court and records 104 source and runtime asset hashes. [Era plates](../../../game-portfolio/games/14-crown-and-consequence/screenshots/remaster/era-plates.webp) · [Recipes](../../../game-portfolio/games/14-crown-and-consequence/ART-DIRECTION.md) · [Inventory](../../../game-portfolio/games/14-crown-and-consequence/scripts/court/inventory.json) · [Rights](../../../game-portfolio/games/14-crown-and-consequence/ASSET-LICENSES.md)

Six 50-second chamber arrangements and six 45-second court ambiences accompany 36 mono Opus effects. Both browser engines decoded all 48 files and all six 1920×1080 landscapes. The music, room and cues follow the saved switches. A due promise cracks the wax, succession has its own three-note entrance, and pause suspends the room. Blink, breath, speech, the 220 ms page turn and crest collapse honor reduced motion.

## Gameplay and verification

The content, rules and nullbound kernel are byte-identical to the base revision. Tap, keyboard and captured horizontal swipes dispatch the same choice at the original 65 px commitment threshold. The card ignores a second pointer. Capture loss, cancellation and window blur clear the preview. An accepted first left choice changed the saved count from zero to one.

The pre-remaster browser fixture contains a year-six printer debt. The production subpath restored it offline beneath People with the original –5 People and –3 Treasury consequences. Continuing with the same choices reproduced the full fall and successor states from the original build. Tests also played 120 decisions through all six eras, checked the final legacy after reload, replayed and rewound a kernel checkpoint, and exercised daily, endless and era revisits. [Original save and expected states](../../../game-portfolio/games/14-crown-and-consequence/tests/fixtures/original-dynasty.json) · [Browser assertions](../../../game-portfolio/games/14-crown-and-consequence/tests/court.spec.ts)

Lint, type checking, production build and all 18 Vitest cases passed. All 16 Chromium browser cases passed. All 16 WebKit cases passed across profiles. At 2× DPR on this shared Linux renderer, the six-era route exceeded its 180-second test budget and the screenshot walk exceeded 45 seconds. The unmodified six-era test passed at 1× DPR with reduced motion in 2.4 minutes. The screenshot walk passed at 2× with a longer runner deadline. Checks cover standalone offline startup, the assembled scope with the arcade navigation and worker, CSP, offline media decode, storage denial, safe waiting updates, corruption repair, pause/resume, cancel and repeat input. No shared infrastructure change is required.

## Visual review

The opening was played and inspected at 320×568, 390×844, 440×956, 1280×720 and 1440×900. The first review exposed a cropped miniature on short phones and missing pause and direction glyphs. A horizontal cover composition and drawn marks corrected them. A second review exposed a successor selector expanding past the page and overlapping outgoing and incoming petition text. The verdict now wraps to its column, a wax impression marks the settlement, and the outgoing image leaves the new text immediately readable. Later inspection caught a moving eye painted over a veil. The registered mask preserves the original painting order. [Before cover](../../../game-portfolio/games/14-crown-and-consequence/screenshots/remaster/before-title.webp) · [Remastered cover](../../../game-portfolio/games/14-crown-and-consequence/screenshots/remaster/after-title.webp) · [Drag preview](../../../game-portfolio/games/14-crown-and-consequence/screenshots/remaster/shipped-drag.webp) · [Era and legacy states](../../../game-portfolio/games/14-crown-and-consequence/screenshots/remaster/settlements.webp) · [Uninterrupted launch, pause, succession and return](../../../game-portfolio/games/14-crown-and-consequence/screenshots/remaster/audience.mp4)

## Delivery and open measurements

| Production measure | Local result | Brief |
|---|---:|---:|
| Cold response bodies through first decree on assembled scope | 6,929,652 bytes | ≤12 MiB |
| Standalone distribution | 5,701,698 bytes, 99 files | ≤22 MiB, ≤150 files |
| Assembled distribution | 5,710,334 bytes, 100 files | Same allocation |
| Installed Cache Storage response bodies on assembled scope | 5,695,863 bytes, 99 entries | Full offline play |
| Decoded two backgrounds, two intrinsic-size busts and full wax proof atlas | 33.1 MiB of RGBA8-equivalent surfaces | ≤48 MiB resident imagery |

CSS, font, audio, image and script URLs stay inside the game scope. The 3,711,753-byte sound bank decodes on demand. One active 50 s score plus its 45 s room uses 17.4 MiB of 48 kHz mono float PCM, separate from the imagery allowance. The image estimate counts the named active surfaces. Actual browser retention, compositor surfaces and driver memory remain unmeasured.

On the assembled route, a cold Chromium page target shaped to 10 Mbit/s and 100 ms RTT produced a usable menu in 2.48 s and the first committed decree in 4.58 s. Installed continuation took 1.94 s. The local server counted uncompressed response bodies from the page and worker, including 22 duplicate requests through offline readiness. Worker requests may bypass page-target throttling. [Delivery samples](14-crown-and-consequence-measurements.json)

Software rendering on the shared runner missed the steady 60 fps drag and 80 ms committed-feedback targets. In one 390×844 Chromium run, 90 drag frames had a 32.1 ms median interval and a 107.5 ms p95. Across 18 decision clicks, the synchronous handler took 49.5 ms p95 and the next frame callback arrived at 417.3 ms p95. The visible press preview arrived much sooner. Sixteen delivered pointer-down events reached their next animation frame within 18.9 ms. A second commit run observed further scheduling variability. Moving permanent portrait ink to cached SVG images halved application JS from 292.6 kB to 145.2 kB and left only the small expression layers live. [Input samples](14-crown-and-consequence-measurements.json)

Physical iPhone Home Screen and Pixel installation, sustained thermal/frame timing, memory peaks, hardware storage-pressure recovery, human recognition and speaker/headphone listening remain unverified. Automated audio ran muted.
