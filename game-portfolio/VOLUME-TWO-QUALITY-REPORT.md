# Volume II — final quality report

Verified 2026-11-30. All ten additional games are independently built and deployed on Cloudflare Pages. **302 game unit checks and 248 complete-suite browser checks pass**, plus 15 affected-game tooling tests, 20 offline navigation regression checks and 20 hosted browser sessions. Chromium and WebKit use a 440 × 956 portrait viewport with touch emulation and DPR 2. Games 01–10 production-source fingerprints still match their historical baseline.

## Play and measured size

The size columns include the complete client distribution, excluding hosting headers. Gzip is a sum of individually compressed files, not an observed network transfer. Dreadkeep's server function is separate from its client distribution.

| Game | Primary stack | Unit / browser | Raw KiB | Gzip KiB | Play |
| --- | --- | ---: | ---: | ---: | --- |
| Redline Descent | Phaser | 23 / 24 | 1373.6 | 363.7 | [Open](https://small-worlds-redline-descent.pages.dev) |
| Ashen Expedition | Canvas 2D + TypeScript | 21 / 20 | 58 | 28.1 | [Open](https://small-worlds-ashen-expedition.pages.dev) |
| Lucky Factory | React + DOM | 15 / 20 | 266.7 | 91.6 | [Open](https://small-worlds-lucky-factory.pages.dev) |
| Crown & Consequence | Svelte | 14 / 22 | 139 | 57.9 | [Open](https://small-worlds-crown-and-consequence.pages.dev) |
| Corebound | Matter.js + Canvas 2D | 35 / 26 | 132.4 | 55.9 | [Open](https://small-worlds-corebound.pages.dev) |
| Tint Tactics | SVG + TypeScript | 14 / 24 | 52.5 | 28.2 | [Open](https://small-worlds-tint-tactics.pages.dev) |
| Sunward City | Three.js + TypeScript | 13 / 32 | 594.9 | 175 | [Open](https://small-worlds-sunward-city.pages.dev) |
| The Clockwork House | Babylon.js + TypeScript | 18 / 22 | 1668 | 413.2 | [Open](https://small-worlds-clockwork-house.pages.dev) |
| Wordweft | Vue + DOM | 14 / 26 | 306.5 | 116.3 | [Open](https://small-worlds-wordweft.pages.dev) |
| Dreadkeep | PixiJS + TypeScript | 135 / 32 | 635.8 | 204.2 | [Open](https://small-worlds-dreadkeep.pages.dev) |

## Content depth and playthrough evidence

Counts alone were not the acceptance test. Rules, economies and level arrangements were revised when a naive strategy bypassed intended challenges, content was inert, or a later scenario could not be completed from its real starting resources.

| Game | Implemented content | Evidence of varied play |
| --- | --- | --- |
| [Redline Descent](games/11-redline-descent/TEST-REPORT.md) | 30 rooms / 6 biomes; 12 weapons, 24 modules, 6 guardians | 40 seeded campaign pilots, all three suits, 60-room bounded endless audit; actual early/middle/final controls and earned final-shot win. |
| [Ashen Expedition](games/12-ashen-expedition/TEST-REPORT.md) | 25 floors / 5 biomes; 4 classes, 48 items, 18 talents | 80 complete expeditions (20 seeds × 4 classes), 444–921 turns; actual 25-floor browser campaigns, five bosses, failure and save continuation. |
| [Lucky Factory](games/13-lucky-factory/TEST-REPORT.md) | 72 parts / 40 machines; 20 contracts, 12 charters | Whole 80-shift campaign through visible choices in both browsers; targeted recipe/machine effects, insolvency and comparison against first-offer play. |
| [Crown & Consequence](games/14-crown-and-consequence/TEST-REPORT.md) | 120 petitions / 12 arcs; 6 eras, 16 legacies, 8 traits | Whole 120-decision browser reigns; 15 nonfatal legacy routes plus death, delayed consequences, successor persistence and 240-decision endless audit. |
| [Corebound](games/15-corebound/TEST-REPORT.md) | 64 sectors / 8 planets; 6 block behaviors, 12 upgradeable tools | All 64 sectors reached by sequential physical volleys. Direct-core shots fail 31/48 later boards; later median four volleys and twenty blocks destroyed. Actual drag play includes early/middle/final boards. |
| [Tint Tactics](games/16-tint-tactics/TEST-REPORT.md) | 48 contracts / 6 rule families; 3 difficulties and endless | All 48 contracts solved through actual controls in both browsers; independent solver validation, scarce moves, glass/anchors/wilds/closed lanes/rotation, eight endless seed comparisons. |
| [Sunward City](games/17-sunward-city/TEST-REPORT.md) | 36 charters / 6 terrain families; 24 buildings, 12 policies | All 36 legal policies begin with the declared 178–218 treasury. Named causal building/research effects; real construction of six distinct charter families in both browsers, tax tradeoffs and flood penalties. |
| [The Clockwork House](games/18-clockwork-house/TEST-REPORT.md) | 60 rooms / 6 wings; 5 guards, lifts, lamps, machinery and memories | All 60 standard and memory routes solved; all 60 rooms completed through browser controls in both engines, mandatory-memory workshop samples, capture, undo and restart. |
| [Wordweft](games/19-wordweft/TEST-REPORT.md) | 120 crossing grids / 6 constraint families; 13,607-word runtime lexicon | All 120 independently solved with visible constraints (eight accepted alternate fills); actual early/middle/final puzzle completion, notes, hints and saved work. |
| [Dreadkeep](games/20-dreadkeep/TEST-REPORT.md) | 90 stages / 6 biomes; 36 traps, 144 ranks, 72 branches | 90-stage legal career; machine and creature build campaigns (failed attempts retained and retried with counters), 30 dailies, 12 endless sieges, ten Nightmare rounds; actual stage 1/45/90 and daily browser wins. |

Dreadkeep also implements an eight-tool loadout, automatic/manual/creature surfaces, in-siege upgrading and recycling, three-creature floor limits, captive rescue/recovery, 16 hero archetypes, six bosses, 18 equipment relics, 30 achievements and 12 earned cosmetic looks. The final browser siege uses three relics bought with coins earned by its preceding campaign. The balanced 90-stage model campaign totals approximately 2.65 hours of simulation clock; browser tests may choose accelerated speed. Neither measure is a human retention study. [The parity matrix](games/20-dreadkeep/CASTLE-DOOMBAD-PARITY.md) distinguishes the original browser implementation from native platform services.

## Visual and interaction review

[Reference research](VOLUME-TWO-REFERENCES.md) records the paid/editorial category selection and official screenshots. This is a cross-category shortlist, not a current top-nine sales ranking. Art, names, writing and level layouts are original.

![The ten menus](evidence/volume-two-menus.jpg)

![The ten gameplay surfaces](evidence/volume-two-games.jpg)

The comparison was reviewed for color identity, readable HUDs, portrait fit and distinct interaction. It spans crimson industrial descent, moss dungeon tiles, an orange mechanical cabinet, a mustard portrait court, amber/violet excavation, cyan/coral tile faces, a sunny 3D city, a teal/brass stealth dollhouse, woven word pages and a violet/acid-green castle. Checks cover touch targets, small portrait sizes, pause/resume, settings, gesture cancellation and recovery from malformed/denied storage. Redline's Phaser canvas uses capped DPR backing resolution; the 3D games cap resolution and redraw after state changes.

## PWA, hosting and regression repair

Each game owns its manifest, icons, dependency lockfile, source, saves, audio, worker and Pages configuration. All nine client-only games work without a backend. Dreadkeep gameplay also works offline; its optional daily scorebook uses its own Pages Function and KV binding. The live backend accepts a score only after replaying the recorded legal run and deriving the result itself. Test entries are removed after production verification.

The production check found a Cloudflare-specific redirect issue that local static previews did not reproduce: `/index.html` redirects to `/`, so a cached redirected navigation response could fail offline. All ten workers now return normalized navigation responses and verify the cached HTML's integrity. The fix has a 20-case generated-worker regression suite, redirecting-server browser coverage, and actual public-URL offline checks in both engines. Waiting updates preserve active sessions and saves; missing and corrupt assets repair online.

[Deployment records](evidence/volume-two-deployments.json), [hosted checks](evidence/volume-two-hosted-checks.json), [build and performance measurements](evidence/build-measurements.json), and each game's evidence directory record what ran. Dreadkeep also passed four subsequent actual-control checks of its read-only live-state observation path; the observer returns copies and cannot grant resources. The per-game browser JSON reports cover complete suites; supplemental redirect/update logs document the final worker repair without replacing the full gameplay reports.

## Performance and limits

The shipped client bundles range from approximately 28 to 413 KiB when individually gzipped. Desktop browser RAF sampling has a median around 16.7–17 ms; that measures callback cadence, not GPU frame time, battery use or physical iPhone performance. Engine chunk-size warnings remain for Phaser, Three.js and Babylon.js; complete offline bundle sizes are reported above.

No physical iPhone 17 Pro Max, Safari installation on hardware, thermal/battery test, multi-hour human retention study or native Game Center integration was performed. The games are original PWA adaptations with documented feature coverage; this report does not certify commercial AAA equivalence or identical Castle Doombad levels/art/content. Daily puzzle modes in finite-library games transparently reuse that library; remix/endless modes are identified per game rather than implying every daily is newly authored.

The workspace has no Git metadata or remote. The twenty-game affected-path workflow, lockfiles and direct current-main deployment gate are prepared and locally checked; a hosted GitHub Actions run cannot be claimed here. Direct Cloudflare deployments and live browser verification did run using the existing authenticated account. The first ten games' production files were preserved.
