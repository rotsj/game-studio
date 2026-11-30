# CI and portrait expansion checkpoint

Epic: reliable per-game CI for the existing twenty games, followed by four independent portrait games under the same quality and workflow requirements.

## Original twenty-game gate — passed

On 2026-11-30, all twenty game workflows and repository policy passed. Every game's source was compared with its passing commit. Every deployment job was skipped, and GitHub Actions artifact count was zero. Expansion began only after this gate.

Corrections included stable arsenal/phase layout in Dreadkeep, bounded real-input long-campaign checks for Mothline and Clockwork House, and explicit CI rendering resolution for their long software-rendered campaigns. Separate portrait/high-DPI checks remain at 2×.

- [Mothline](https://github.com/rotsj/game-studio/actions/runs/46482672124): 26 browser cases, both engines.
- [Clockwork House](https://github.com/rotsj/game-studio/actions/runs/46482672139): 22 browser cases, all rooms and earned memory routes.
- [Dreadkeep](https://github.com/rotsj/game-studio/actions/runs/46483788138): complete hosted gate, deployment skipped.

## Repository and workflow policy — passed

795 previously tracked generated files were removed from the current index, with local copies preserved. History was not rewritten. Root and all twenty-four game ignore files match exactly. Guards check the tracked index, effective nested ignore rules and forbidden artifact actions; 47 shared tooling tests pass, including force-added output and nested-negation regressions.

Twenty-four isolated game workflows use exact game-directory push/PR filters. Shared policy has its own workflow. Verification installs locked dependencies, checks lint/types, runs unit/content tests, builds and exercises Chromium/WebKit. No upload/download artifact actions or Actions dependency caches are used. Previously created legacy workflow artifacts were removed; ongoing artifact-count audits remain zero.

Cloudflare jobs follow Munchies' verify-before-release/current-main pattern and require explicit manual `deploy=true`. They rebuild and retest independently instead of transferring an artifact. No deployment was triggered. The two Cloudflare secrets were absent when audited and must be configured before individual deployment.

## Four-game expansion

| Game | Hosted verification |
| --- | --- |
| 21 — Ricochet Radio | [Passed](https://github.com/rotsj/game-studio/actions/runs/46499830930); deploy skipped |
| 22 — Brine & Brass | [Passed](https://github.com/rotsj/game-studio/actions/runs/46494958265); deploy skipped |
| 23 — Vellum Oath | [Passed](https://github.com/rotsj/game-studio/actions/runs/46494128537); deploy skipped |
| 24 — Switchback Links | [Passed](https://github.com/rotsj/game-studio/actions/runs/46502942848); deploy skipped |

Final audit passed: all 24 game directories match their latest successful hosted run, all 24 deployment jobs were skipped, repository policy passed, and repository-wide GitHub Actions artifact count is zero. No generated output is tracked. [Volume III's quality report](VOLUME-THREE-QUALITY-REPORT.md) records references, content, actual playthroughs, limitations and size/performance measurements.


## Volume Four and manual trigger — completed

The shared deployment workflow now exposes a manual game selector through `workflow_dispatch`, retaining reusable `workflow_call` behavior. The verification-only manual run passed with deployment skipped: [46508853314](https://github.com/rotsj/game-studio/actions/runs/46508853314).

| Additional game | Hosted CI |
| --- | --- |
| 25 — Velvet Vault | [Passed](https://github.com/rotsj/game-studio/actions/runs/46514895348); deploy skipped |
| 26 — Ember Choir | [Passed](https://github.com/rotsj/game-studio/actions/runs/46514895698); deploy skipped |

Final audit on source commit `fb0bfe12717a39f1b60ee5d991ebb744522ad745`: all 26 game directories match their latest successful hosted run; all deployment jobs skipped; repository policy passed; zero GitHub Actions artifacts. Both new games have complete Chromium/WebKit playthroughs and offline/update checks. [Volume Four quality report](VOLUME-FOUR-QUALITY-REPORT.md) records content, decision-policy evidence and verification limits.


## Volume Five — completed

| Additional game | Hosted CI |
| --- | --- |
| 27 — Junction Bloom | [Passed](https://github.com/rotsj/game-studio/actions/runs/46531449433): 9 unit and 18 browser cases; deploy skipped |
| 28 — Saffron Shift | [Passed](https://github.com/rotsj/game-studio/actions/runs/46531449515): 10 unit and 24 browser cases; deploy skipped |

Both 48-stage campaigns completed through touch input in Chromium and WebKit. Repository policy passed with 52 tooling tests. The final audit on source commit `fd3c1fd28c49df3923bfc25d4fbdc24f5fab5088` matched all 28 game directories to successful hosted runs, all deployments were skipped, and Actions artifact count remained zero. No generated output is tracked. See [Volume Five quality report](VOLUME-FIVE-QUALITY-REPORT.md) for mechanics, reference palettes, distribution sizes and verification limits.
