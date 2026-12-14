# Small Worlds — twenty-nine independent portrait games

## Play the whole arcade

The [Small Worlds arcade](https://small-worlds-arcade.rogiervdwel.workers.dev) combines all registered games into one Cloudflare Workers deployment with a visual library, search, categories, saved favorites and recently played games. Each game keeps a separate URL and offline cache. This Worker is the only deployment target. Browser saves from legacy Pages projects do not migrate automatically.

[Play Cyber Eternal Wars](https://small-worlds-arcade.rogiervdwel.workers.dev/games/cyber-eternal-wars/) to command a squad of three transforming mecha in a 15-stage campaign, custom skirmishes or an endless gauntlet. [Game 29](games/29-cyber-eternal-wars/README.md) uses Nullbound for deterministic combat and Three.js for the 3D arena.

From `game-portfolio/arcade`, run `npm ci`, then `npm run build` and `npm run dev` for a local preview. The **Small Worlds arcade** workflow automatically deploys relevant commits to `main` after verification; pull requests only run checks. It verifies every registered game through a `fail-fast: false` matrix and independently verifies the combined site before the final **Verify whole arcade** gate allows deployment. Changes anywhere under `.github/workflows/` also trigger this workflow. See [the arcade release guide](ARCADE.md) for GitHub secrets and required Cloudflare permissions.

Volume II adds ten complete games (11–20), with distinct App Store category references, original art and separate runtimes. See [the Volume II quality report](VOLUME-TWO-QUALITY-REPORT.md), [current verification status](VOLUME-TWO-STATUS.md) and [reference research](VOLUME-TWO-REFERENCES.md). The [first-volume report](QUALITY-REPORT.md) remains historical evidence for games 01–10; their production source was preserved.

Volume III adds four games (21–24) after all twenty existing game workflows passed. See the [Volume III quality report](VOLUME-THREE-QUALITY-REPORT.md) for content, visual references, actual playthroughs, size and hosted CI. All four are now available in the combined arcade.

Generated screenshots, reports, logs and builds stay local or on the disposable CI runner. They are excluded from Git and are never uploaded as Actions artifacts.

## Play Volume II

Each URL is an independent PWA. Load online once, then use Safari → Share → Add to Home Screen. Saves stay on that origin and device. Dreadkeep's optional daily scorebook submits a replay only when the player chooses to submit it.

| Game | Content and replay modes | Play |
| --- | --- | --- |
| [Redline Descent](games/11-redline-descent/README.md) | 30 rooms, six guardians, 12 weapons, 24 modules; daily/endless | [Open game](https://small-worlds-arcade.rogiervdwel.workers.dev/games/redline-descent/) |
| [Ashen Expedition](games/12-ashen-expedition/README.md) | 25 floors, four classes, 48 items, 18 talents; seeded expeditions | [Open game](https://small-worlds-arcade.rogiervdwel.workers.dev/games/ashen-expedition/) |
| [Lucky Factory](games/13-lucky-factory/README.md) | 72 parts, 40 machines, 20 contracts; 12 charters and endless | [Open game](https://small-worlds-arcade.rogiervdwel.workers.dev/games/lucky-factory/) |
| [Crown & Consequence](games/14-crown-and-consequence/README.md) | 120 petitions, 12 arcs, 16 legacies; dynasty and daily | [Open game](https://small-worlds-arcade.rogiervdwel.workers.dev/games/crown-and-consequence/) |
| [Corebound](games/15-corebound/README.md) | 64 sectors, eight planets, 12 upgradeable tools; daily/endless | [Open game](https://small-worlds-arcade.rogiervdwel.workers.dev/games/corebound/) |
| [Tint Tactics](games/16-tint-tactics/README.md) | 48 contracts, six rule families; three difficulties and endless | [Open game](https://small-worlds-arcade.rogiervdwel.workers.dev/games/tint-tactics/) |
| [Sunward City](games/17-sunward-city/README.md) | 36 charters, 24 buildings, 12 policies; daily and sandbox | [Open game](https://small-worlds-arcade.rogiervdwel.workers.dev/games/sunward-city/) |
| [The Clockwork House](games/18-clockwork-house/README.md) | 60 rooms, six wings, five guard behaviors; memory workshop | [Open game](https://small-worlds-arcade.rogiervdwel.workers.dev/games/clockwork-house/) |
| [Wordweft](games/19-wordweft/README.md) | 120 crossing puzzles, six constraint families; remix/daily/sprint | [Open game](https://small-worlds-arcade.rogiervdwel.workers.dev/games/wordweft/) |
| [Dreadkeep](games/20-dreadkeep/README.md) | 90 sieges, 36 traps, 144 upgrades, 72 branches; four modes | [Open game](https://small-worlds-arcade.rogiervdwel.workers.dev/games/dreadkeep/) |

## Volume III

| Game | Content and replay modes |
| --- | --- |
| [Ricochet Radio](games/21-ricochet-radio/README.md) | 42 physical pinball stations, six mission families, four circuits; daily/open channel |
| [Brine & Brass](games/22-brine-and-brass/README.md) | Six regions, 36 specimens, 48 warrants, 18 rig sidegrades; daily/redive |
| [Vellum Oath](games/23-vellum-oath/README.md) | 72 clauses, four schools, 48 duels, eight edicts/ascensions; seeded/daily/endless |
| [Switchback Links](games/24-switchback-links/README.md) | 48 holes with alternate tees, six terrains, six club techniques and a three-slot bag; six-hole daily |

## Volume IV

| Game | Category |
| --- | --- |
| [Velvet Vault](games/25-velvet-vault/README.md) | Dice-heist strategy |
| [Ember Choir](games/26-ember-choir/README.md) | Tactical colour-chain puzzle |

See the [Volume IV quality report](VOLUME-FOUR-QUALITY-REPORT.md) for verified content, playtests and CI.

## Volume V

| Game | Category and replay structure |
| --- | --- |
| [Junction Bloom](games/27-junction-bloom/README.md) | Railway dispatch: 48 timetables, timed crossings, cargo, ordered stops, return loops and bridge windows |
| [Saffron Shift](games/28-saffron-shift/README.md) | Kitchen scheduling: 48 shifts, 12 recipes, six service rules and earned equipment |

See the [Volume V quality report](VOLUME-FIVE-QUALITY-REPORT.md) for verified content, visual references, full playthroughs and CI.

## Develop one game

Every directory owns its package, lockfile, renderer, rules, assets, sound, save format and tests. The arcade owns the combined Worker deployment; use Node 26.13.0 (the CI version).

For shared simulation helpers, consult the [vendored nullbound guide](../vendor/README.md).
It routes to a capability overview and tested examples so you can choose a small,
useful integration for one game. No game is required to adopt the engine.

```sh
cd game-portfolio/games/20-dreadkeep
npm ci
npm run dev -- --port 4329
```

For production/offline behavior, run `npm run build` then `npm run preview -- --port 4329`. Development mode does not install the service worker.

| Directory | Port | Primary stack |
| --- | ---: | --- |
| [01-tideglass](games/01-tideglass/README.md) | 4310 | SVG + TypeScript |
| [02-kilnkeeper](games/02-kilnkeeper/README.md) | 4311 | Svelte 5 + DOM/CSS |
| [03-rookwake](games/03-rookwake/README.md) | 4312 | Phaser + TypeScript |
| [04-bramble-atlas](games/04-bramble-atlas/README.md) | 4313 | React + TypeScript |
| [05-countercurrent](games/05-countercurrent/README.md) | 4314 | Three.js + TypeScript |
| [06-bellwether](games/06-bellwether/README.md) | 4315 | Canvas 2D + Web Audio + TypeScript |
| [07-mothline](games/07-mothline/README.md) | 4316 | PixiJS + TypeScript |
| [08-cairnfall](games/08-cairnfall/README.md) | 4317 | Matter.js + Canvas 2D + TypeScript |
| [09-the-ninth-seal](games/09-the-ninth-seal/README.md) | 4318 | Vue 3 + TypeScript |
| [10-foldgarden](games/10-foldgarden/README.md) | 4319 | Babylon.js + TypeScript |
| [11-redline-descent](games/11-redline-descent/README.md) | 4320 | Phaser |
| [12-ashen-expedition](games/12-ashen-expedition/README.md) | 4321 | Canvas 2D + TypeScript |
| [13-lucky-factory](games/13-lucky-factory/README.md) | 4322 | React + DOM |
| [14-crown-and-consequence](games/14-crown-and-consequence/README.md) | 4323 | Svelte |
| [15-corebound](games/15-corebound/README.md) | 4324 | Matter.js + Canvas 2D |
| [16-tint-tactics](games/16-tint-tactics/README.md) | 4325 | SVG + TypeScript |
| [17-sunward-city](games/17-sunward-city/README.md) | 4326 | Three.js + TypeScript |
| [18-clockwork-house](games/18-clockwork-house/README.md) | 4327 | Babylon.js + TypeScript |
| [19-wordweft](games/19-wordweft/README.md) | 4328 | Vue + DOM |
| [20-dreadkeep](games/20-dreadkeep/README.md) | 4329 | PixiJS + TypeScript |
| [21-ricochet-radio](games/21-ricochet-radio/README.md) | 4330 | Matter.js + Canvas 2D |
| [22-brine-and-brass](games/22-brine-and-brass/README.md) | 4331 | Canvas 2D + TypeScript |
| [23-vellum-oath](games/23-vellum-oath/README.md) | 4332 | React + TypeScript |
| [24-switchback-links](games/24-switchback-links/README.md) | 4333 | Canvas 2D + TypeScript |
| [25-velvet-vault](games/25-velvet-vault/README.md) | 4334 | DOM/SVG + TypeScript |
| [26-ember-choir](games/26-ember-choir/README.md) | 4335 | DOM/SVG + TypeScript |
| [27-junction-bloom](games/27-junction-bloom/README.md) | 4336 | DOM/SVG + TypeScript |
| [28-saffron-shift](games/28-saffron-shift/README.md) | 4337 | DOM/SVG + TypeScript |
| [29-cyber-eternal-wars](games/29-cyber-eternal-wars/README.md) | 4338 | React + Three.js + TypeScript |

## Verification

```sh
npm run lint
npm run typecheck
mkdir -p evidence
npm test
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

Run these within one game. Local Playwright uses installed Chrome or downloaded Chromium and Playwright WebKit. Parent tools include `node tools/check.mjs <game-slug>`, `node --test tools/affected.test.mjs`, `node --test tools/sw-navigation.test.mjs` (after building games 11 onward), `node tools/measure.mjs`, and `node tools/verify-hosted.mjs`.

The strict type/unused-symbol checks are the lint gate. Svelte also runs its template checks. The evidence separates model campaigns, actual browser controls, hosted/offline checks and desktop animation-frame sampling. It does not claim human retention or physical iPhone testing.

## PWA and deployment

Workers verify cached assets against build hashes, repair missing or corrupt entries online and normalize redirected HTML for offline navigation. Updates wait until old clients close; they do not force a gameplay reload or delete saves. Storage denial keeps an in-memory game playable.

Select any registered game in [Verify one game](../.github/workflows/_game-ci.yml) for manual verification. It checks locked installation, lint, types, unit tests, production build and Chromium/WebKit touch playtests. The separate repository policy workflow checks shared tooling, ignore rules and workflow definitions. The combined arcade workflow is the only release path and automatically deploys verified relevant `main` commits after every game and aggregate-site verification succeeds. See [CI](CI.md) and [the arcade guide](ARCADE.md) for release gates.

Dreadkeep's replay-verified daily scorebook continues to use the existing `LEADERBOARD` KV namespace through the combined Worker. Deleting obsolete Pages projects must preserve that namespace and its Worker binding. All gameplay remains offline-capable, and no GitHub Actions artifacts are created.
