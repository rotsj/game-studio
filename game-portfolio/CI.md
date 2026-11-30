# Continuous integration and manual releases

Every registered game has `.github/workflows/<game-slug>.yml`. Push and pull-request path filters contain exactly `game-portfolio/games/<game-slug>/**`. The shared `_game-ci.yml` also has a manual game-selection entry point. `repository-policy.yml` tests shared scripts, ignore rules, action pins and workflow contracts. Shared workflow/tooling changes require manually verifying the affected games; they deliberately do not broaden game path filters.

## Verify

From the repository root, dispatch an individual game without deployment:

```sh
gh workflow run 20-dreadkeep.yml --ref main -f deploy=false
gh run list --workflow 20-dreadkeep.yml
gh run view <run-id> --log-failed
```

Each clean Ubuntu runner uses Node 26.13.0 and the game's lockfile, then runs lint, typecheck, unit/content tests, production build and real touch-browser tests in Chromium and WebKit. Browser coverage includes gameplay/progression, persistence, portrait layouts, offline loading and service-worker updates. A failed gate prevents deployment. Tests emit console logs; temporary screenshots/reports remain on the runner and disappear with it.

The long Mothline and Clockwork House campaign suites use 1× backing resolution on CI's software graphics runners while preserving the 440×956 CSS viewport, both browser engines, every real input and all campaign assertions. Their separate smoke, portrait-layout and interaction suites retain 2× high-DPI coverage. This avoids thousands of accelerated-clock frames or an entire 60-room campaign saturating software rasterization; it does not change the shipped games. Local default runs remain 2×. Per-wave/wing console diagnostics identify slow advances or stuck controls without uploaded traces.

Local shared checks:

```sh
cd game-portfolio
npm ci
npm run test:tooling
node tools/repository-hygiene.mjs
node tools/game-workflows.mjs
```

`node tools/game-workflows.mjs --write` regenerates wrappers after adding manifest entries. Each new game must own a package/lockfile, tests and Wrangler config, and pass the same gates.

## Where the Run workflow button lives

Open [Deploy or verify one game](https://github.com/rotsj/game-studio/actions/workflows/_game-ci.yml) in Actions, then choose **Run workflow**. Select **main**, choose a game, and enable **deploy** when you want to publish it. Leaving deploy unchecked runs verification only. The numbered game workflows still offer their own manual deploy checkbox.

Previously the shared workflow had only `workflow_call`, so GitHub did not show a Run workflow button on that entry. It now also declares `workflow_dispatch`; the game dropdown is generated from `games.json` to stay current.

## Deploy one game

Configure repository or `production` environment secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The token must permit Pages deployment; Dreadkeep's existing KV binding must belong to that account (see its `DEPLOYMENT.md`). In GitHub Actions, choose the game's workflow, select `main`, and enable **deploy**. Equivalently:

```sh
gh workflow run 20-dreadkeep.yml --ref main -f deploy=true
```

The default is false. Pushes and pull requests cannot deploy. The deployment job checks out exactly the verified SHA, independently rebuilds and reruns all checks without transferring artifacts, and checks GitHub's current main ref immediately before publishing. An outdated run skips publishing. Deployments for a game serialize. Missing secrets fail clearly. Pinned local Wrangler creates a Pages project only if necessary, deploys to production, then verifies `build-info.json` and `sw.js` match the local verified build byte-for-byte.

This follows Munchies' locked tooling, verification-before-release and current-main checks, with manual per-game release control as required here.

## Output policy

Root and game ignore files exclude dependencies, dist/build directories, evidence, coverage, Playwright outputs, caches, logs, TypeScript build metadata and local environment files. Source assets and authored content remain tracked. Tooling tests intentionally force-add forbidden files and introduce nested ignore negations to prove the guard catches them. CI checks the tracked index and effective ignore rules again after building/testing.

No upload/download artifact actions or Actions dependency caches are used. Existing generated output was removed from the current Git index; local files and historical commits were preserved. Archived quality reports describe earlier local verification; their `evidence/` paths refer to ignored local output, not repository attachments.
