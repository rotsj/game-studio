# Portrait expansion — games 21–24

This expansion began only after all twenty existing game workflows passed. Their current source matched passing commits, all deployment jobs were skipped, and the repository had zero GitHub Actions artifacts. The [CI checkpoint](CI-EXPANSION-STATUS.md) records the original gate and the final audit.

## Category and art research

Official App Store listings and screenshots were inspected on 2026-11-30. These are category references, not claims about a current sales-chart position. No reference-game assets are bundled.

| Game | Category reference | Original direction |
| --- | --- | --- |
| Ricochet Radio | [INKS](https://apps.apple.com/us/app/inks/id1081847121) | Cream, vermilion, teal and marigold radio-pinball cabinet |
| Brine & Brass | [Ridiculous Fishing EX](https://apps.apple.com/us/app/ridiculous-fishing-ex/id1610164691) | Ink water, luminous cyan, coral specimens and brass instruments |
| Vellum Oath | [Dawncaster](https://apps.apple.com/gb/app/dawncaster-deckbuilding-rpg/id1555459868) | Illustrated folklore rivals, jade, vermilion, ivory and wax seals |
| Switchback Links | [Golf Peaks](https://apps.apple.com/us/app/golf-peaks/id1419542293) | Olive terrain, cream scorecard, cobalt ball and clay/tangerine course marks |

## Content and verification

| Game | Implemented depth | Unit/content checks | Chromium + WebKit cases | Hosted CI |
| --- | --- | ---: | ---: | --- |
| Ricochet Radio | 42 physical stations; six mission families; four collision layouts; four earned circuits; daily/open channel | 21 | 38 | [Passed](https://github.com/rotsj/game-studio/actions/runs/46499830930) |
| Brine & Brass | Six current profiles; 36 specimens with six behaviors; 48 warrants; 18 rig sidegrades; daily/redive | 16 | 26 | [Passed](https://github.com/rotsj/game-studio/actions/runs/46494958265) |
| Vellum Oath | 72 named clauses across 18 tactical patterns; four schools; 48 duels; eight house edicts; six cadences; eight ascensions; seeded/daily/endless | 24 | 24 | [Passed](https://github.com/rotsj/game-studio/actions/runs/46494128537) |
| Switchback Links | 48 holes with alternate tees; six physical terrain families; six club techniques; three-slot bag; independent medal improvements; six-hole daily | 19 | 30 | [Passed](https://github.com/rotsj/game-studio/actions/runs/46502942848) |

Ricochet Radio certifies all 42 stock stations and a full 42-station campaign carrying earned circuits through actual Matter physics. Browser tests complete all six mission families with real drag launches, including late multiball; later saves are earned through preceding legal model play. Both distinct gate keys, a real storm-lens strike and two contributing carriers are required. No relay teleports the ball. A failure test exposed and removed an obstructed center drain; unguarded play now loses normally while every station remains beatable.

Brine & Brass certifies all 48 warrants, sequential permit unlocks, and 180 successful seeded trips across all six regions. A visible-target/current-aware policy banks 537 tags in 120 trips; a centered-line policy with the same reel-tension rule banks 316. Browser checks complete early/middle/final trips through real steering and held reel inputs, bank rewards, and verify an overheat loss, rescue releases, rig swaps and reload. Rediving retains the existing haul, remaining rig and risk.

Vellum Oath tests real edicts, cadence differences, energy, laws/debt, card synergies, deck editing, rewards and saves. Twelve full campaigns span four schools and three seeds: a tactical policy finishes 11; a clause-order battle policy using the same deck-revision logic finishes 8. Browser checks complete six-duel chapters 1, 5 and 8 through real controls, including final victory and reload mid-play. Later-game browser saves are earned through preceding legal model play. The original rival-portrait atlas and generation provenance are documented in the game's `ASSETS.md`.

Switchback Links certifies all 96 standard/alternate routes using only starter clubs and the actual cup radius/speed limit. Both browsers complete all 48 career holes through ordinary drag shots, buy/refit an earned club, reload inventory, and complete alternate tees across all six terrain families. A complete daily verifies six summed scores and a real failed shot/retry without advancing career locks. Browser planning accounts for integer screen input coordinates, then replans from the actual resting ball and gate clock; it never changes the game state. Medal rewards pay only improvement differences. Active-ball saves preserve position, velocity, club and clock.

These policies and tests measure shipped rules and reachability. They do not prove subjective enjoyment, human retention or that no universal strategy exists. No seed count is converted into unmeasured hours of entertainment.

## Size and performance

Measurements use each final local production distribution, excluding the hosting-only `_headers`. Gzip estimates independently compress each file at level 9; they are not measured network transfers. Intentional source art/icons are committed; builds and measurement output remain ignored.

| Game | Raw installed files, KiB | Gzip estimate, KiB | Desktop RAF p95, ms |
| --- | ---: | ---: | --- |
| Ricochet Radio | 131.5 | 54.5 | 16.7–16.8 Chromium; 17–19 WebKit |
| Brine & Brass | 91.5 | 66.9 | 16.8 Chromium; 17–18 WebKit |
| Vellum Oath | 847.7 | 663.7 | 16.7–16.8 Chromium; 17 WebKit |
| Switchback Links | 43.4 | 25.5 | 16.7–16.8 Chromium; 18 WebKit |

Vellum Oath's original illustrated atlas accounts for most of its size. Icon rasterizations were reduced without changing their vector artwork: Vellum's icons from over 550 KiB to about 27 KiB, and Ricochet's from about 330 KiB to 16 KiB. Brine uses code-drawn original creatures and a vector trawler; Switchback uses original vector scenery and canvas terrain textures. Each game owns its runtime and requires no portfolio launcher.

All four additions passed hosted verification; their deployment jobs were skipped. The new games contribute 80 unit/content checks and 118 browser cases across the two engines. All 24 game workflows now have passing runs matching their current game-directory source.

## Installation, CI and deployment

All four games test 320–440 CSS-pixel portrait layouts with touch/DPR 2, denied/corrupt/incompatible saves, separate music/effects/reduced motion, background suspension, offline reload, waiting worker updates and missing/corrupt cache repair. New workers wait for old clients to close and do not reload active play. Actual menu/tutorial/gameplay/settings/result screenshots were inspected locally. Desktop frame sampling and browser emulation are not physical iPhone, battery or thermal validation.

Every game has a workflow triggered only by its directory, with locked dependencies, lint/types, unit/content tests, production build and Chromium/WebKit. The reusable deploy job runs only after a manual `deploy=true` dispatch on current main, independently rebuilds/retests, checks main has not moved, publishes with Wrangler, and verifies deployed build/worker bytes. No GitHub Actions artifacts or caches are uploaded. No deployment was triggered during this task.

`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` were absent when repository secrets were audited. Configure them before individually dispatching deployment. See [CI and release commands](CI.md).
