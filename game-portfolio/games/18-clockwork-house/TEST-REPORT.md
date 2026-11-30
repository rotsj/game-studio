# The Clockwork House — verification

## Hosted release check

[The Clockwork House is live](https://small-worlds-clockwork-house.pages.dev). `evidence/volume-two-hosted-checks.json` records clean Chromium and WebKit online checks: startup, tutorial, pause/resume, and saved offline continuation passed without uncaught errors. `evidence/redirect-update-checks.log` separately verifies normalized redirected root HTML and its integrity after update. This is automated desktop-browser evidence, not a physical-phone test.

Current repository evidence records a completed offline verification run.

- Unit suite: 18/18 passed (`evidence/unit-results.json`).
- Browser suite: 22/22 passed (`evidence/browser-results.json`) across Chromium and WebKit.
- `evidence/room-routes.json`: a legal route for all 60 campaign rooms.
- `evidence/memory-routes.json`: a legal key-and-memory workshop route for all 60 rooms.
- `evidence/campaign-audit.json`: replay audit with beat count, memory state, gate mechanic, keeper, and upper-work flag per room.
- Browser campaign checks exercised all 60 room routes and collected workshop memories in rooms 1, 36, and 60; they also cover a real keeper capture, rewind, restart, daily selection/hint, persistence, offline launch, storage failure, update handling, and six wing screenshots per engine.

The evidence establishes rule-model, saved-state, and desktop-browser-emulation behavior. It does not make a physical-device performance or playtime claim.
