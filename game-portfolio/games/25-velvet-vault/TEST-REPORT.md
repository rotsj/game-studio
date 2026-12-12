# Velvet Vault verification — 2026-12-03

The original release measurements are preserved below. The [Phase 3 report](../../../docs/remaster/results/25-velvet-vault.md) records verification of the remastered game.


The overhaul is confined to `games/25-velvet-vault`. Lint/TypeScript validation, eight rules/session tests, the production build, and the final Playwright suite passed. The browser result is **29 passed, 1 intentionally skipped** in 17.7 seconds: Chromium and WebKit both use touch-enabled 440×956 CSS-pixel mobile emulation; the four canonical screenshot captures run once in Chromium. A separate 320×640 check also passes.

The browser suite plays a legal twelve-vault victory, triggers a real clean chain, crosses the three wings, makes losing decisions, and retries. Measured fresh-case render latency was **16 ms in Chromium** and **3 ms in WebKit**, below the 300 ms target. It also checks die and cash-in previews before release, pointer cancellation without a move, five-die save/resume, deterministic Daily cases, Endless beyond twelve vaults, independent audio/motion settings, background pause, malformed and blocked storage, offline reload, waiting updates, and missing/corrupt cache repair.

The first integration run exposed an onboarding hitbox that moved with its pulse, preventing Playwright's stable-element tap. The final implementation keeps the die stationary, pulses its outline, and animates the ghost hand separately. The previously failing persistence/Endless test passes in both browsers; the test's progression assertion remains intact.

All four requested captures were opened and visually inspected:

| Capture | Observed state |
| --- | --- |
| `screenshots/01-title.png` | Engraved vault, ivory/gold title, clear gold Open a case action |
| `screenshots/02-onboarding.png` | Five ivory dice, first-lock glow and ghost hand, no tutorial modal |
| `screenshots/03-gameplay.png` | Fifth vault, Laser Wing, earned ×4 chain, visible recast heat cost |
| `screenshots/04-gameover.png` | Real pattern-miss loss at ten heat, diagnostic feedback, prominent retry |

No overlap or horizontal overflow was observed. All visible play controls meet at least 44×44 CSS pixels at both tested viewport sizes. The ten-pip top heat meter, centered contract and five-dice tray, two crew slots, and Roll/Cash in split bar match the assigned layout.

Source inspection found exactly the five required six-digit hex colors. Computed palette tokens, 12px tray radius, and Georgia/Didot display pairing pass browser checks. The prescribed translucent gold border and black inset shadow are retained; their blending and font antialiasing create expected intermediate screenshot colors. The raster icon histogram contains exactly the same five LUT colors.

The final distribution is approximately 55.6 KB; JavaScript is 10.58 KB gzip and CSS 3.67 KB gzip. Sixty deterministic tactical campaigns exposed all 48 contracts and earned 24,443 total cache versus 13,342 for naive choices. The career test also earns all 48 treasures and all four tool unlocks through legal actions, and a bounded Endless check advances beyond twelve vaults. These measurements establish reachable rules and a decision advantage, not human retention.

Screenshots, browser reports, and built output remain Git-ignored. No deployment, artifact upload, physical iPhone test, or App Store certification was performed. Old three-die active runs safely reset; existing career collections remain compatible.
