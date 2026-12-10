# Continuous integration and arcade releases

The combined arcade uses `.github/workflows/arcade.yml`: relevant pushes to `main` automatically deploy the one `small-worlds-arcade` Worker after full verification passes, while pull requests only verify. Changes anywhere under `.github/workflows/` are relevant. A current-main check prevents obsolete runs from publishing. See [the arcade release guide](ARCADE.md) for setup. The shared single-game workflow is also a manual verification entry point; it cannot deploy the retired standalone Pages projects.

The arcade workflow reads `games.json` and runs `_game-ci.yml` as a complete, `fail-fast: false` matrix with `browser_only: true`. The combined job installs independent game lockfiles with at most four concurrent npm processes. Each game gets a locked install, standalone build and its full Chromium/WebKit touch-browser suite. After every matrix job succeeds, **Verify and publish combined site** checks out the same SHA and runs the remaining suites once:

- `arcade-build.mjs --check`: every game's lint, typecheck and unit/content tests, then fresh builds and combined-site assembly. Two games run at a time, each with a single Vitest worker, so nested test pools do not oversubscribe CI CPUs.
- `test:built`: built service-worker navigation and integrity regression tests.
- `test:tooling`: shared tooling, workflow, hygiene, build and release tests.
- `check:app`: arcade typechecking and Vitest tests. Build/release tooling tests already ran above.
- Arcade `test:e2e`: library navigation, all game entry points, offline/update behavior and portfolio smoke coverage in Chromium and WebKit.

That same job validates release configuration, performs a Worker dry run and conditionally publishes its tested output. After combined-site browser verification, no build or test suite runs again before publishing. The earlier standalone builds stay on the matrix runners; the combined job creates the fresh aggregate build it tests and publishes. Matrix failures, cancellations or skips prevent the combined job from starting; a failed combined check prevents its publishing steps. **Verify whole arcade** reports the final matrix and combined-job results, including deployment failures. `repository-policy.yml` is manual-only because all its checks already run in the arcade workflow.

Browser jobs use the official HTTPS Ubuntu archive instead of the hosted image’s Azure mirror for system libraries. A slow Azure mirror consumed over 30 minutes in one verification job and caused the job to expire during otherwise passing browser tests.

## Verify

From the repository root, dispatch an individual game verification:

```sh
gh workflow run _game-ci.yml --ref main -f game=20-dreadkeep
gh run list --workflow _game-ci.yml
gh run view <run-id> --log-failed
```

Manual single-game verification uses Node 26.13.0 and the game's lockfile, then runs lint, typecheck, unit/content tests, production build and real touch-browser tests in Chromium and WebKit. The internal `browser_only` input defaults to false and is not exposed in the manual dropdown. Browser coverage includes gameplay/progression, persistence, portrait layouts, offline loading and service-worker updates. Tests emit console logs; temporary screenshots/reports remain on the runner and disappear with it.

The long Mothline and Clockwork House campaign suites use 1× backing resolution on CI's software graphics runners while preserving the 440×956 CSS viewport, both browser engines, every real input and all campaign assertions. Their separate smoke, portrait-layout and interaction suites retain 2× high-DPI coverage. This avoids thousands of accelerated-clock frames or an entire 60-room campaign saturating software rasterization; it does not change the shipped games. Local default runs remain 2×. Per-wave/wing console diagnostics identify slow advances or stuck controls without uploaded traces.

Local shared checks:

```sh
cd game-portfolio
npm ci
npm run test:tooling
node tools/repository-hygiene.mjs
node tools/game-workflows.mjs
```

`node tools/game-workflows.mjs --write` updates the shared workflow's game dropdown after adding manifest entries. Each new game must own a package/lockfile, tests and Wrangler config, and pass the same gates.

## Where the Run workflow button lives

Open [Verify one game](https://github.com/rotsj/game-studio/actions/workflows/_game-ci.yml) in Actions, then choose **Run workflow**. Select **main** and choose a game. The manual form contains only the game selector; there are no numbered workflow wrappers.

Previously the shared workflow had only `workflow_call`, so GitHub did not show a Run workflow button on that entry. It now also declares `workflow_dispatch`; the game dropdown is generated from `games.json` to stay current.

## Deploy the arcade

Only `.github/workflows/arcade.yml` publishes. It rebuilds and verifies every game, then deploys the current `main` commit to the combined Worker. Configure `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` as described in [the arcade release guide](ARCADE.md). The token must permit Workers deployment and access to Dreadkeep's existing `LEADERBOARD` KV namespace. Preserve that namespace and the Worker binding when cleaning up obsolete Pages projects.

Publishing happens at the end of the combined-site job, using the exact `arcade/dist` directory that passed its checks. The job verifies that its SHA is still current on `main`, deploys without rebuilding, then compares the production version manifests and service workers with the tested files. Release runs use the protected `production` environment and a shared concurrency group; verification-only runs use the `verification` environment and a separate group per run. Production approval, if configured, happens before the combined build and tests start.

## Output policy

Root and game ignore files exclude dependencies, dist/build directories, evidence, coverage, Playwright outputs, caches, logs, TypeScript build metadata and local environment files. Source assets and authored content remain tracked. Tooling tests intentionally force-add forbidden files and introduce nested ignore negations to prove the guard catches them. CI checks the tracked index and effective ignore rules again after building/testing.

No upload/download artifact actions or Actions dependency caches are used. Existing generated output was removed from the current Git index; local files and historical commits were preserved. Archived quality reports describe earlier local verification; their `evidence/` paths refer to ignored local output, not repository attachments.
