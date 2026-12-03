# Kilnkeeper — v5 overhaul verification

Verified locally on 2026-12-03. Scope: game 02 only. This report supersedes the earlier market-economy prototype report.

## Executed checks

| Check | Result |
| --- | --- |
| TypeScript unused-symbol checks | Passed |
| Svelte template/type check | Passed, zero warnings |
| Pure rules, campaign solver, storage and WebAudio | 16 tests passed |
| Full Chromium + WebKit browser suite | 24 tests passed, zero skips or failures |
| Final label/layout adjustment | 8 targeted browser tests passed; screenshots refreshed |
| Production build | Passed; cache `526ba6efc617b17e` |
| Touch portrait layouts | 320×640, 390×844, 440×956 |
| Standalone safe-area simulation | 62 px top and 34 px bottom; controls remain inside the usable screen |

The full browser suite plays all twelve commissions through real tap controls in both engines and earns all 36 maker’s marks. It also checks direct onboarding without a tutorial modal, pointerdown lift at 1.06 scale, uncommitted previews, canceled heat input, glaze combos, exact-heat chains, cracking, one-renown loss, retry, progression, settings, save continuation, corrupt/denied storage, suspension, offline startup, waiting-worker updates, and missing/corrupt cache repair. Native dialogs contain focus during pause and results.

The pure-state solver finds legal winning routes for every commission and verifies valid resulting saves and attainable top marks. Unplanned single-pot firing scores materially below informed batching. These are mechanics checks, not a human enjoyment study.

## Visual evidence

Captured at 440×956 CSS pixels with touch enabled and visually inspected:

- [Title](evidence/title.png)
- [Wordless onboarding](evidence/onboarding.png)
- [Gameplay and next-combo preview](evidence/gameplay.png)
- [One-renown near miss](evidence/gameover.png)
- [Pointerdown feedback](evidence/chromium-touch-feedback.png)
- [WebKit gameplay](evidence/webkit-gameplay.png)

Inspection caught and corrected a clipped fire button and shelf-label placement. The final screenshots show the full action deck, distinct glaze silhouettes/patterns, a clear score goal and action budget, visible first-pair affordances, and compact outcome previews without instruction panels.

[Full browser results](evidence/full-browser-results.json) retain the 24-test run. [Final targeted results](evidence/browser-results.json) record the eight layout/screenshot checks after the final CSS adjustment. Generated evidence, browser traces, and build output are ignored by Git; no workflow artifacts were added.

## Retry and delivery limits

Both browsers measured retry below 0.3 seconds. Exact latest measurements are retained in [Chromium retry](evidence/chromium-retry.json) and [WebKit retry](evidence/webkit-retry.json). Measurement begins on retry pointerdown and ends on the first animation frame after the fresh board replaces the result dialog. This measures the local browser transition, not physical-device touch latency.

The production distribution is approximately 260 KiB raw, including icons and the service worker; per-file gzip estimate is approximately 187 KiB. No runtime fonts, artwork, audio downloads, analytics, or services are required.

No deployment, physical iPhone 17 Pro Max test, or App Store review is claimed. Desktop WebKit emulation and synthetic safe areas cover the intended layout and PWA contracts but do not replace installed-device verification. Existing v4 active economies are incompatible with this rebuilt game; valid audio/motion preferences migrate into a fresh v5 campaign.
