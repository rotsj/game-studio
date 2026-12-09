# Small Worlds arcade

Play the deployed library: [Small Worlds](https://small-worlds-arcade.rogiervdwel.workers.dev).

`game-portfolio/arcade` produces one Cloudflare Worker with static assets: the visual library at `/` and all 28 independently built PWAs at `/games/<game-name>/`. For example, Tideglass is `/games/tideglass/` and Dreadkeep is `/games/dreadkeep/`.

The builder copies each isolated game build and the arcade's own library files into the Worker output. This preserves the games' relative asset URLs, PWA manifests and service-worker scopes. The combined Worker is the only deployment target; legacy standalone Pages projects can be deleted. Browser saves belong to an origin, so saves from an old per-game `pages.dev` address do not migrate automatically to the combined site.

The aggregate build adds a library link to game menus and regenerates integrity-checked, game-specific offline caches that include that link. It never rewrites the standalone source/builds. The library stores favorites and recent games in the browser; it does not add accounts or cloud-save synchronization.

## Getting updates

The arcade checks `/site-build.json` when it opens, when you return to its tab, after reconnecting, and every five minutes while visible. Closely spaced return events are combined into one check. The **Game updates** section also has a **Check for updates** button. When a newer deployment exists, **Refresh arcade** loads its current library and code. The library itself has no service worker; its entry points and version manifest require HTTP revalidation.

The library also asks the browser to check updates for games you have already opened. Each game checks its own update on the same schedule and exposes its status under **Game updates** in its menus. Unvisited games download their current version when first opened. No check downloads all 28 games onto the device.

A game update downloads and verifies every offline asset before it is ready. It waits while any window for that game is open: it never forces a reload or replaces an active game. Finish playing, close the game's tab or installed Home Screen app, and reopen it from the arcade to use the update. Close any other windows for that game too. Some browsers retain a previous page in their history cache, so navigating away or pressing Reload alone may leave the update waiting. Saved progress stays in browser storage. Checks need a connection and run only while the browser is active; a closed or suspended iPhone app cannot keep polling.

## Verify locally

```sh
cd game-portfolio/arcade
npm ci
node ../tools/arcade-build.mjs --check
npm run check
npx --no-install playwright install chromium webkit
npm run test:e2e
```

`--check` runs every game's lint, typecheck and unit suite before making its production build. Run the built service-worker regression suite after that aggregate build:

```sh
cd ..
npm run test:built
```

To reproduce the full individual-game browser matrix locally after installing each game's browser engines, run:

```sh
for game in games/*; do (cd "$game" && npx --no-install playwright install chromium webkit); done
for game in games/*; do (cd "$game" && npm run test:e2e -- --reporter=line); done
```

The generated `dist/` directory is ignored and is never transferred between CI jobs.

## Release

The **Small Worlds arcade** GitHub Actions workflow automatically deploys pushes to `main` that change a game, the library, shared tooling/dependencies, `.gitignore`, or any workflow under `.github/workflows/`. Pull requests run verification without publishing. It reads `games.json` and runs the reusable game workflow for every registered game in a `fail-fast: false`, browser-only matrix: locked install, standalone build and the full Chromium/WebKit touch-browser suite. After all games pass, the combined-site job runs every game's lint, typecheck and unit suite once with `arcade-build.mjs --check`, builds the combined site, tests built service workers, runs shared tooling tests, checks arcade code, browser-tests the library and entry points, and performs a Worker dry run. Matrix failures, cancellations and skips block this job; any failed check blocks its publishing steps. **Verify whole arcade** reports both jobs' final results.

The combined-site job checks out the same SHA as the game matrix and publishes its tested `dist/` directly, without rebuilding, rerunning suites or transferring artifacts. It only publishes if that SHA is still the tip of `main`, then compares `site-build.json`, `build-info.json` and `sw.js` for every deployed game byte-for-byte with the tested output. CI uses `check:app` for arcade typechecking and Vitest; the build/release tooling tests run once in `test:tooling`. The separate Repository policy workflow remains available manually but no longer duplicates automatic checks.

Set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as repository or `production` environment secrets. The token needs Account **Workers Scripts: Edit**, **Account Settings: Read**, and **Workers KV Storage: Edit** access for the account; the existing `LEADERBOARD` KV namespace remains bound for Dreadkeep's replay-verified scorebook. Workers deploys use the account's `workers.dev` hostname until a custom domain is attached.

The Worker name is `small-worlds-arcade`. The workflow also has a manual **Run workflow** option for the same combined Worker: leave `deploy` unchecked for verification only, or enable it to redeploy the current `main`. Deployments serialize so they cannot overwrite each other concurrently; an outdated commit is skipped immediately before publishing. Individual game workflows are manual-only, verify their selected game, and cannot deploy standalone Pages projects.

When deleting the obsolete Pages projects, preserve Dreadkeep's existing `LEADERBOARD` KV namespace and its binding in the arcade Worker. The combined scorebook continues to use that data.

### GitHub setup

Add the two secrets under **Settings → Secrets and variables → Actions**, either at repository scope or in the `production` environment. Use a dedicated API token scoped to the Cloudflare account with the permissions above; do not copy the local Wrangler OAuth session into GitHub. Release runs use the `production` environment and serialize the combined build, checks and publishing in one concurrency group. Missing credentials fail before that build starts. If production requires reviewer approval, GitHub waits before starting the combined job. Pull requests and verification-only manual runs use the separate `verification` environment and a unique concurrency group per run; they do not enter production or execute credential/publishing steps.

The arcade source, tools, lockfile, and `.github/workflows/arcade.yml` must be committed and pushed together. Until they reach GitHub and the secrets are configured, this workflow cannot update the live site.

### First local publication

After installing the locked dependencies for the repository, every game and `arcade`, an authenticated Cloudflare CLI session can create the new Worker without first making an unrelated commit, push or merge:

```sh
cd game-portfolio/arcade
node ../tools/arcade-release.mjs publish-local
```

`publish-local` rebuilds all games with `--check`, runs the arcade unit and browser suites, performs a Worker dry run, requires `site-build.json` to prove every game was checked, deploys, then compares the deployed library and every game service worker/build manifest byte-for-byte. It uses the existing Wrangler OAuth login. It never accepts GitHub deployment environment variables as a substitute for those gates.
