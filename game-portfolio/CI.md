# Continuous integration and arcade releases

The combined arcade uses `.github/workflows/arcade.yml`: relevant pushes to `main` automatically deploy the one `small-worlds-arcade` Worker after full verification passes, while pull requests only verify. Changes anywhere under `.github/workflows/` are relevant. A current-main check prevents obsolete runs from publishing. See [the arcade release guide](ARCADE.md) for setup. Individual game workflows are manual verification entry points only; they do not deploy the retired standalone Pages projects.

The arcade workflow reads `games.json` and runs `_game-ci.yml` as a complete, `fail-fast: false` matrix, so every game receives locked installation, lint, typecheck, unit/content checks, build, and Chromium/WebKit touch-browser coverage for the same SHA. Its independent aggregate-site job rebuilds every game, validates the release configuration and built service workers, runs `npm run test:built` after the aggregate build, checks arcade code, browser-tests the library and all entry points, and performs a dry-run Worker deployment. The final **Verify whole arcade** gate requires both the game matrix and aggregate-site job to succeed; a failure, cancellation, or skip blocks deployment. `repository-policy.yml` tests shared scripts, ignore rules, action pins and the manual-only workflow contracts.

## Verify

From the repository root, dispatch an individual game verification:

```sh
gh workflow run 20-dreadkeep.yml --ref main
gh run list --workflow 20-dreadkeep.yml
gh run view <run-id> --log-failed
```

Each clean Ubuntu runner uses Node 26.13.0 and the game's lockfile, then runs lint, typecheck, unit/content tests, production build and real touch-browser tests in Chromium and WebKit. Browser coverage includes gameplay/progression, persistence, portrait layouts, offline loading and service-worker updates. These workflows report each game's verification status; the combined arcade workflow runs its own release gates. Tests emit console logs; temporary screenshots/reports remain on the runner and disappear with it.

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

Open [Verify one game](https://github.com/rotsj/game-studio/actions/workflows/_game-ci.yml) in Actions, then choose **Run workflow**. Select **main** and choose a game. The reusable workflow input is only the game selector; the numbered workflows are also manual verification entry points.

Previously the shared workflow had only `workflow_call`, so GitHub did not show a Run workflow button on that entry. It now also declares `workflow_dispatch`; the game dropdown is generated from `games.json` to stay current.

## Deploy the arcade

Only `.github/workflows/arcade.yml` publishes. It rebuilds and verifies every game, then deploys the current `main` commit to the combined Worker. Configure `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` as described in [the arcade release guide](ARCADE.md). The token must permit Workers deployment and access to Dreadkeep's existing `LEADERBOARD` KV namespace. Preserve that namespace and the Worker binding when cleaning up obsolete Pages projects.

The deployment job rebuilds each game and repeats the non-browser game gates, then repeats aggregate-site validation, built service-worker regression tests, arcade checks, and library browser tests without transferring generated output. The full per-game browser suites have already passed through the matrix for that exact SHA.

## Output policy

Root and game ignore files exclude dependencies, dist/build directories, evidence, coverage, Playwright outputs, caches, logs, TypeScript build metadata and local environment files. Source assets and authored content remain tracked. Tooling tests intentionally force-add forbidden files and introduce nested ignore negations to prove the guard catches them. CI checks the tracked index and effective ignore rules again after building/testing.

No upload/download artifact actions or Actions dependency caches are used. Existing generated output was removed from the current Git index; local files and historical commits were preserved. Archived quality reports describe earlier local verification; their `evidence/` paths refer to ignored local output, not repository attachments.
