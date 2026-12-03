# Redline Descent — overhaul verification

Verified locally on 2026-12-03. This overhaul has not been deployed or tested on a physical iPhone.

## Automated checks

- `npm run lint`: passed (TypeScript plus unused-symbol checks).
- `npm test`: 27 tests passed across four files. Coverage includes legal full campaigns, the 40-seed sweep, all weapon/perk signatures, 60-room bounded endless progression, combo/cargo banking and loss, clear bonuses, legacy saves, and damage that occurs on the same tick as healing.
- `npm run build`: passed. The native Canvas build emits 33.73 kB JavaScript / 14.23 kB gzip and 10.59 kB CSS / 3.05 kB gzip. Eight local assets are precached.
- `npm run test:e2e`: 29 passed, one intentional skip, in 26.8 seconds. Chromium and WebKit use a 440×956 mobile viewport, touch enabled, and 2× device scale. The skipped case uses Chromium's native multi-touch injection protocol; shared pointer tests pass in both engines, and the native two-thumb test passes in Chromium.

The browser suite verifies direct entry without a tutorial modal, a frozen first playable frame, the first touch kill, a visible x2 airborne chain, real sector advancement and drafting, an earned final win, failure and retry under 300 ms, pause/resume, persistence, independent music/SFX preferences, corrupt/denied storage, suspension, offline startup, and safe service-worker updates. Secondary portrait checks cover 320×640 and 390×844.

## Screenshot review

Captured and visually inspected the requested files:

- `screenshots/01-title.png`: industrial SVG rig, heavy display typography, amber launch action.
- `screenshots/02-onboarding.png`: pulsing first target and reload shelf, projected landing, ghost-hand fire cue, unobstructed center shaft.
- `screenshots/03-gameplay.png`: touch-earned x2 chain, live depth/ammo, independent thumb zones.
- `screenshots/04-gameover.png`: legal failed-run replay finished by the actual game tick, 20 m near-miss, immediate retry.

WebKit comparison captures use the `webkit-` prefix in the same folder. All four canonical screens fit within 440×956 without scrolling or overlap; visible buttons meet the 44×44 minimum. The left/right gauges and control zones have separate bounding boxes.

Source-token checks restrict UI, Canvas/SVG art, icons, manifest and browser chrome to the five assigned colours. Computed styles verify 0px radius, 2px amber selection border, polygon chamfers and no shadow. Icon PNGs contain exactly five colours. Rendered screenshots contain roughly 98–99% exact LUT pixels; remaining edge pixels come from browser antialiasing and the ghost-hand opacity, not additional authored pigments.

Screenshots, browser traces, reports and dist output remain local ignored artifacts. Final diff whitespace checks pass. Browser emulation and legal replay evidence do not claim a physically played, timed 30-sector iPhone session or a live deployment.
