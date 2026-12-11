# Switchback Links — verification

The [Phase 3 implementation report](../../../docs/remaster/results/24-switchback-links.md) records current browser, offline and performance results. The November verification below covers the earlier build.

Verification date: 2026-11-30. Lint/types, all 19 unit/content tests, production build and all 30 Chromium/WebKit browser cases passed locally. The current rules/session tests cover all 48 holes across standard and alternate tees (96 legally simulated routes), the actual three-slot bag and medal economy, full-circle aiming, multi-shot continuation, limited water skipping, stable resting state, bank/gate collisions, terrain/club differences, strict saves and per-shot clock propagation.

The browser campaign completes all 48 career holes through real drag shots and club selection, purchases and fits an earned club, reloads that inventory, then completes alternate tees across all six terrain families. A separate complete six-hole UTC daily includes a real out-of-bounds shot and retry, verifies summed strokes and checks that career locks remain intact. No ball is teleported, win flag assigned or unlocked gear injected. The planner uses cloned model predictions; actual browser progress comes only from ordinary controls.

The final local/hosted test totals, install size and desktop timing are recorded in the parent expansion quality report. Platform coverage includes exact active-ball reload, paused/background timing, separate audio/motion settings, corrupt/incompatible/denied saves, waiting worker updates, missing/corrupt cache repair and offline reload. Actual portrait UI/screenshots are inspected at 320 and 440 CSS pixels with touch and DPR 2.

Evidence, screenshots, traces and built files remain local/ignored and are never uploaded as GitHub Actions artifacts. Desktop automation does not establish physical iPhone, battery/thermal behavior, human difficulty or multi-hour retention. Deployment was not triggered.
