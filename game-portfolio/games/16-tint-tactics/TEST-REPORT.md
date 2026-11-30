# Local verification — 2026-11-30

## Hosted release check

[Tint Tactics is live](https://small-worlds-tint-tactics.pages.dev). `evidence/volume-two-hosted-checks.json` records clean Chromium and WebKit online checks: startup, tutorial, pause/resume, and saved offline continuation passed without uncaught errors. `evidence/redirect-update-checks.log` separately verifies normalized redirected root HTML and its integrity after update. This is automated desktop-browser evidence, not a physical-phone test.

TypeScript lint and build pass. 14 model/platform tests pass. All 48 boards have independently verified exact-par solutions; every special rule has a focused causal test. Generator routes are replayed as legal moves. Blind cycling fails most contracts. Eight deterministic endless strategies score above identical-start cycling controls; observed runs last 42–216 moves, reaching values up to 192. These are automated results, not human play-time estimates.

24 Chromium/WebKit browser checks pass, including all 48 real control-driven contract completions at par in each engine, actual move-budget loss, undo/save restoration, pointer cancellation and swipe, daily/endless modes, onboarding, pause/resume/restart, audio settings, three portrait sizes, storage denial, suspension, offline launch and safe service-worker updates. Final saved terminal states and 144 earned stars are asserted. Screenshots inspected for board legibility and touch layout.

Evidence: `evidence/unit-results.json`, `evidence/browser-results.json`, `evidence/generator-routes.json`, `evidence/endless-audit.json`. No human multi-hour play session is claimed.
