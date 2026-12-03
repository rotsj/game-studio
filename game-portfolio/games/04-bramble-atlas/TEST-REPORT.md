# Bramble Atlas — overhaul verification

Verified 2026-12-03. This report supersedes the earlier prototype results. Scope is only `games/04-bramble-atlas`; no deployment was performed.

## Executed checks

| Check | Result |
| --- | --- |
| Strict unused-symbol lint | Passed |
| TypeScript typecheck | Passed |
| Rules, save migration and platform tests | 18 passed |
| Production build | Passed; cache `40defd3c962629a2` |
| Full Chromium + WebKit browser suite | 24 passed, no skips; 56.9 seconds |
| Main mobile configuration | 440 × 956 CSS pixels, touch enabled, device scale 2 |
| Compact portrait layouts | 320 × 640 and 390 × 844; turn button within viewport |

Each of the three starter folios completed all twelve encounters and encountered all four guardian rule sets through actual browser input in both browsers. Tested campaign seeds: Keeper 83491, Wayfarer 83588, Herbalist 83491. No state injection or rule bypass was used to win encounters; the browser selects real controls using a deterministic policy.

The first-move test starts directly on the real board, verifies the pulse/ghost affordance, holds a card to check that travel/light previews change without committing the save, slides off to cancel, and plays Trail → Thorn → Seed to trigger a real Bloom. It then deliberately misses the finishing window, records the six-health near-miss, and retries the same trail with the same opening hand.

## Input and retry measurements

Retry was measured from the real button's pointer-up event to the second animation frame, excluding automation transport time:

| Browser | Retry to painted board |
| --- | ---: |
| Chromium | 33 ms |
| WebKit | 31 ms |

Both are below the requested 300 ms threshold in desktop mobile emulation. They are not measurements from a physical iPhone. The pointer-hold screenshot was inspected for the 1.06× card lift, deeper shadow and forecasted resource/chain values.

## Visual review

Captured and inspected the requested [title](evidence/title.png), [onboarding](evidence/onboarding.png), [gameplay](evidence/gameplay.png) and [gameover](evidence/gameover.png) screenshots at 440 × 956. Additional evidence includes [held preview](evidence/chromium-held-preview.png), [320 portrait](evidence/portrait-320.png) and [390 portrait](evidence/portrait-390.png).

The reviewed screens use forest ink, parchment cards, copper/gold accents, original woodland and botanical SVG illustrations, and large serif headings. Onboarding is the playable opening hand; there are no instruction modals. Ghost guidance disappears on touch. Cards use icon-and-number effects and matching suit shapes. At compact heights the illustration shrinks before the thumb controls. Reduced motion preserves static affordances while suppressing animations.

## Rules and persistence

Focused tests cover Bloom rewards and repeated-suit resets, dusk expiration, all four guardian counters, exact per-starter card conservation, entry-versus-retry hand/deck identity, score checkpoint restoration, corrupt saves and v4-to-v5 profile migration. A retry preserves prior encounters, restores 32 spirit, and cannot accumulate repeated points from the failed encounter.

Across 60 seeded policy runs, guardian/Bloom-aware play won **35/60** and collected **649** specimens; the unaware heuristic won **7/60** and collected **457**. These are policy comparisons, not human win-rate or retention estimates. Data: [depth-policy.json](evidence/depth-policy.json).

Browser checks also passed production offline startup and play, waiting-worker update behavior without interrupting an active session, missing/corrupt cache repair under the hosting CSP, persisted settings, pause/resume, saved continuation, invalid JSON recovery, storage denial, and background suspension. The manifest uses standalone portrait mode, local icons and relative scope/start paths. The page uses `viewport-fit=cover` and CSS safe-area insets.

## Evidence and limits

The complete browser report is [browser-results.json](evidence/browser-results.json). Retry measurements are [Chromium](evidence/chromium-touch-timing.json) and [WebKit](evidence/webkit-touch-timing.json). The production bundle is **620.1 KiB raw**, **429.6 KiB gzip estimate** across all dist files, including PNG installation icons; this is a per-file compression estimate, not a hosted transfer measurement. See [build-summary.json](evidence/build-summary.json).

Build output, screenshots, traces, and test reports remain ignored and are not tracked by Git. Older evidence files may describe previous builds; only the named files above describe this overhaul.

No physical iPhone 17 Pro Max installation, listening session on phone speakers, human onboarding study, or production deployment is claimed. Desktop WebKit emulation does not prove installed iOS behavior or App Store-level player reception.
