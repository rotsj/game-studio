# CI and portrait expansion checkpoint

Epic: establish reliable per-game CI for the existing twenty games, then add four independent portrait games under the same quality and workflow requirements.

1. Repository hygiene: remove generated output from the tracked index, preserve local copies, verify all ignore layers and regression-test policy.
2. Per-game CI: isolated paths; locked lint/type/unit/build/Chromium/WebKit checks; no workflow artifacts; manual-only, current-main Cloudflare deployment jobs patterned on Munchies.
3. Hosted verification: push and monitor every current game, correct failures, confirm all twenty pass and artifact count is zero. Do not deploy.
4. Only after that gate: select four distinct portrait categories, research their App Store visual references, implement substantial content/replay depth, playtest, add workflows, and verify hosted CI. Do not deploy.

Current: local hygiene and workflow implementation; initial legacy run stopped and its twenty artifacts removed. Linux exposed Sunward's narrow-menu overflow and Dreadkeep's repeatedly replaced control elements; fixes are under verification. No new-game implementation has begun.
