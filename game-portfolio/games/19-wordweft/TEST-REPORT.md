# Verification

## Hosted release check

[Wordweft is live](https://small-worlds-wordweft.pages.dev). `evidence/volume-two-hosted-checks.json` records clean Chromium and WebKit online checks: startup, tutorial, pause/resume, and saved offline continuation passed without uncaught errors. `evidence/redirect-update-checks.log` separately verifies normalized redirected root HTML and its integrity after update. This is automated desktop-browser evidence, not a physical-phone test.

Verified locally on 2026-11-30; physical-iPhone testing is not claimed.

- Strict lint/typecheck and production build pass.
- 14 model/platform tests pass. All 120 campaign puzzles complete through the same placement reducer used by touch input. An independent dictionary solver finds a solution for every puzzle; alternative valid answers are accepted. Tests cover inventory conservation, anchors, mirrors, restricted letters, pencil notes, undo, hint/check accounting, seeded remixes, malformed saves and a failed naive-letter policy.
- 26 Chromium/WebKit checks cover touch-completed puzzles 1, 62 and 120; invalid input; notes/undo/save restoration; UTC daily determinism; 44px targets; onboarding; pause/restart; independent sound preferences; denied/corrupt storage; suspension; offline startup; waiting updates; cache repair; console/asset failures.
- Later browser samples load a campaign-progress fixture to select the puzzle, then solve it using actual cell and letter-tray clicks. This is representative UI completion, not a claim that a human played all 120 puzzles in the browser.
- `evidence/solver-audit.json` records 120 solver runs, 805 total search nodes and eight puzzles with alternative solutions. Solver node count does not measure human difficulty or play duration.
- `evidence/content-and-size.json` records approximately 314 kB raw / 119 kB independently gzipped production files. Transfer size varies with hosting compression. All puzzles and dictionary data remain available offline.
- Screenshots in `evidence/` include both engines, menus, onboarding, play, settings, pause and three completed books. The cyan/ink/pink board and region symbols were visually reviewed.

Reproduce: `npm run lint`, `npm test -- --reporter=json --outputFile=evidence/unit-results.json`, `npm run build`, `npm run test:e2e`.
