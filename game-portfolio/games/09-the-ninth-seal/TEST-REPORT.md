# The Ninth Seal — overhaul verification

Verified 2026-12-03 against the local production build. This report supersedes the earlier teal redesign report.

## Executed checks

| Check | Result |
| --- | --- |
| TypeScript strict typecheck + unused-symbol checks (`npm run lint`) | Passed |
| Unit suite (`npm test`) | 17 passed |
| Production build (`npm run build`) | Passed; cache `a1d9e2e646f524ad` |
| Mobile Playwright suite (`npm run test:e2e`) | 26 passed: 13 Chromium, 13 WebKit; 40.6 seconds |
| Device emulation | 440×956 CSS pixels, `hasTouch: true`, `isMobile: true`, DPR 2 |
| Additional portrait layouts | 320×640 and 390×844 |
| Retry activation to next rendered frame | Chromium 5.7 ms; WebKit 4 ms; both below 300 ms |
| Source preservation | Authored case definitions before the save/rules section exactly match the original checkout |
| Generated-output hygiene | Screenshots, evidence, dist, browser reports and traces ignored; none tracked |

## Screenshots and visual inspection

The four requested captures are in the game's `screenshots/` directory. They were captured from UI play without injected game state and visually inspected. PNG output is 880×1912 pixels because the 440×956 viewport uses DPR 2.

1. [Title](screenshots/01-title.png): mahogany archive cover, original correspondence and wax seal, one dominant brass launch control.
2. [Onboarding](screenshots/02-onboarding.png): the first valid diary/ink pair has brass emphasis and a ghost-hand gesture; all six evidence records and the pinned deduction drawer are visible at the target viewport. No instructional modal.
3. [Gameplay](screenshots/03-gameplay.png): two deductions recorded, 300 unbanked points, next multiplier ×3, wager armed, paired evidence in the Compare inspector.
4. [Game over](screenshots/04-gameover.png): an actual failed wager followed by a contradiction produces a one-deduction near-miss and an immediate retry control.

WebKit counterparts are saved under `evidence/webkit-overhaul/`. Automated geometry checks verify that the evidence scroll region ends before the pinned drawer, drawer controls remain within the viewport, primary controls are at least 44×44 CSS pixels, and there is no horizontal overflow. Narrow layouts intentionally scroll the upper evidence inspector.

The palette test checks all authored hex colors in CSS, SVG art, platform notices, HTML and manifest against the five manifest colors. It also checks the computed LUT, 4px document radius, 1px inner outline, −5px outline offset, exact prescribed shadow, serif stack and three binder tabs. The declared translucent brass rules, black vignette shadow, normal compositing and text antialiasing create derived pixels; no additional base palette colors were introduced.

## Behavior covered

- Touch-driven completion of all 12 dossiers and 36 conclusions in both engines, with relationship inspection and stage reward screens.
- Clean chains crossing dossiers into ×4 and ×5, wager payouts/penalties, bank protection against an ordinary mistake, and retained partial conclusions after reload.
- First-frame visual cues, pointerdown lift and live evidence-slot preview before release, pointer cancellation, and ghost-hand dismissal.
- Early, pressure and sealed act rules; uninspected-record/remaining-integrity bonuses; failure invariants; checkpoint retry preventing repeat-score farming.
- v4 save migration, corrupt-save recovery, storage denial, independent audio preferences, pause/resume and background suspension.
- Production offline launch/reload and playable first moves, waiting-worker updates preserving active play, missing cache repair and corrupted cache repair.

The complete browser results are in [evidence/browser-results.json](evidence/browser-results.json). Retry measurements are in [Chromium](evidence/chromium-retry.json) and [WebKit](evidence/webkit-retry.json).

## Size and limits

The built distribution contains 11 files totaling 264,037 bytes (257.8 KiB). Compressing each file separately with gzip level 9 totals 176,606 bytes (172.5 KiB); this is a local estimate, not a measured hosted transfer.

Verification used desktop Chromium and WebKit mobile emulation. No physical iPhone test, human onboarding study, or live deployment was performed. The twelve authored cases remain a finite campaign.
