# CI and portrait expansion checkpoint

Epic: establish reliable per-game CI for the existing twenty games, then add four independent portrait games under the same quality and workflow requirements.

1. Repository hygiene: remove generated output from the tracked index, preserve local copies, verify all ignore layers and regression-test policy.
2. Per-game CI: isolated paths; locked lint/type/unit/build/Chromium/WebKit checks; no workflow artifacts; manual-only, current-main Cloudflare deployment jobs patterned on Munchies.
3. Hosted verification: push and monitor every current game, correct failures, confirm all twenty pass and artifact count is zero. Do not deploy.
4. Only after that gate: select four distinct portrait categories, research their App Store visual references, implement substantial content/replay depth, playtest, add workflows, and verify hosted CI. Do not deploy.

Current: ignore/workflow implementation is committed and pushed in `20cb8c8`. Repository policy and 17 game workflows passed hosted CI. The legacy run was stopped and its twenty artifacts removed; repeated API checks report zero artifacts. No deployment has been triggered.

Remaining CI work:

- Clockwork House: the full 60-room Chromium test exceeded its old 300-second total budget; WebKit completed the same sequence. Commit `796225d` retains every room and memory route, bounds each input to six seconds, logs wing progress, disables unused CI tracing and provides 420 seconds for the whole campaign. That rerun reached room 60 before its total budget expired. The next correction limits only long CI campaigns to 1× backing pixels; high-DPI smoke coverage remains 2×. All six local campaign checks pass with the exact CI browser configuration. Current hosted rerun: https://github.com/rotsj/game-studio/actions/runs/46482672139.
- Mothline: commit `e5df1cc` retains static garden/lamp geometry instead of rebuilding it every frame. Unit checks and all 26 local browser checks passed; an unchanged garden screenshot has the same bytes. The remaining accelerated-clock workload drives thousands of frames on software graphics; the next correction applies 1× backing resolution only to the five campaign scenarios and retains 2× smoke coverage, with per-wave console diagnostics. Current hosted rerun: https://github.com/rotsj/game-studio/actions/runs/46482672124.
- Dreadkeep: arsenal nodes now survive fixture/selection changes, phase controls reserve fixed space with scrollable previews, and static keep scenery is retained. All 135 unit tests and all 34 browser checks passed locally across Chromium/WebKit; the exact CI Chromium early/middle/daily/layout subset also passed. Hosted rerun follows this commit.

Expansion is still gated. Four possible categories have official App Store references inspected, but no new-game implementation has begun: pinball ([INKS](https://apps.apple.com/us/app/inks/id1081847121)), fishing ([Ridiculous Fishing EX](https://apps.apple.com/us/app/ridiculous-fishing-ex/id1610164691)), card combat ([Dawncaster](https://apps.apple.com/gb/app/dawncaster-deckbuilding-rpg/id1555459868)), and golf ([Golf Peaks](https://apps.apple.com/us/app/golf-peaks/id1419542293)). New games must use original art/content, strong category-specific palettes, substantial changing challenges and the same CI gates.

Manual deployment setup: neither repository secrets nor environments currently contain the Cloudflare credentials. Configure `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` before manually selecting `deploy=true`.
