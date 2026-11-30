# Local verification — 2026-11-30

## Hosted release check

[Ashen Expedition is live](https://small-worlds-ashen-expedition.pages.dev). `evidence/volume-two-hosted-checks.json` records clean Chromium and WebKit online checks: startup, tutorial, pause/resume, and saved offline continuation passed without uncaught errors. `evidence/redirect-update-checks.log` separately verifies normalized redirected root HTML and its integrity after update. This is automated desktop-browser evidence, not a physical-phone test.

21 model/platform checks pass, including an80-expedition legal-action audit across20seeds and4classes, actual floor traversal, guardian completion, equipment slot replacement, item/talent consequences, finite survival, malformed-save rejection and forced-lock recovery. The campaign audit records actual outcomes, turns, gear and selected talents in `evidence/campaign-audit.json`. Planned victories use hundreds of actions; they do not skip floors by reappearing on the exit.

TypeScript lint and production build pass.20 Chromium/WebKit checks passed before the final explored-map rendering refinement. Each engine traversed all25floors through actual directional, item, talent and stair controls, defeated the final guardian and asserted saved terminal victory. A no-supply wait route genuinely died. Lifecycle, portrait sizes, audio settings, pause/restart, storage denial, offline startup and update safety are covered. The final browser JSON is the authoritative latest result after refinement.

The audit discovered and repaired staircase skipping, inert armor-dominated damage, automatic talent selection, nonpersistent equipment semantics, ranged shots through walls and resource-locked doors. Existing generic agent reports were superseded by these tests. Automated actions and browser wall time are not a multi-hour human playtest.
