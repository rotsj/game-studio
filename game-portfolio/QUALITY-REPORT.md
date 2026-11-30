> This document covers Volume I (games 01–10). See [Volume II quality and live games](VOLUME-TWO-QUALITY-REPORT.md) for the ten additional games. See [Volume III](VOLUME-THREE-QUALITY-REPORT.md) for games 21–24 and [current CI status](CI-EXPANSION-STATUS.md).

# Portfolio redesign — evidence report

Verified locally on 2026-11-30. All ten visual and gameplay workstreams are implemented. This report replaces the first version's functional-only acceptance claims.

## Visual review

Menus, HUDs, worlds, controls, outcome panels and icons now use distinct directions adapted from inspected official App Store screenshots. [Reference mapping and acceptance criteria](REDESIGN.md) identify the comparison game for each category. All shipped art is original local SVG, canvas or engine geometry.

![All ten redesigned menus](evidence/portfolio-menus.jpg)

[Gameplay comparison](evidence/portfolio-games.jpg) · [Current outcome comparison](evidence/portfolio-results.jpg) · [Application icons](evidence/application-icons.jpg)

## Playtesting for depth and variation

The tests exercise changed mechanics and compare explicitly defined older/simple policies with adapted play. These comparisons are regression probes, not human win-rate estimates or proof that no other universal strategy exists. Later-content browser tests open the relevant unlocked stage and then complete it through interface handlers; model tests provide broader content coverage.

| Game | Content size | Decision/variation evidence |
| --- | --- | --- |
| Tideglass | 60 campaign charts; 6 districts; daily/remix | Pipe-only planning clears 36/60; visible full-rule planning 60/60. 1,200 distinct generated networks have affordable solutions. Valves, deliveries, split supply and paired gears interact. |
| Kilnkeeper | 24 commission designs; 4 finite ten-day markets; 2 exclusive specialties | Repeating completed contracts is rejected. Adaptive resource planning completes 30 seeds with each specialty choice and without one (90 years); recipes, expiring markets and heat change decisions. |
| Rookwake | 30 operations; 3 districts; 3 objectives; 2 loadouts | Generic rescue clears 14/30; objective-aware search 30/30 with both loadouts. Scout finds shorter solutions in 18 operations. Relays and heavy cargo use different rules. |
| Bramble Atlas | 30 cards; 3 starters; 12 encounters; 4 guardians | Generic policy wins 8/60 seeded runs; guardian-aware policy wins 30/60. Guard, weakening, poison immunity and same-turn travel require different responses. Browser completes a full run with each starter. |
| Countercurrent | 18 heats; slalom, fork and rapids; 3 hulls | Adaptive steering qualifies in 18/18 heats; passive center steering in 0/18. Forks distinguish early boosted-lane commitments from wide safe-water gate clears. Browser completes early, middle and late heats. |
| Bellwether | 30 distinct phrases; 6 rhythmic families; 3 rounds each | Duration holds, concurrent chords, rests, syncopation and mutations change required input. Tests reject short holds and separated chord taps and verify full performances. |
| Mothline | 20 gardens; 4 corridors; 5 species; 6 upgrade branches | Old amber policy clears 11/20. Adapted builds clear all 20; none of eight tested fixed builds clears all (best 16/20). Placement, blocking terrain and counters matter. |
| Cairnfall | 24 trials; 5 physical objectives; 4 body shapes | Centered drops clear 4/24; adapted geometry clears 24/24. Small ±2-pixel placement variations clear 43/48 plans; five unfinished plans remain in trials 6, 9 and 21. |
| The Ninth Seal | 12 authored dossiers; 72 records; 36 conclusions | Evidence supports separate conclusions, wrong theories receive contradictions, and answer positions vary. Whole campaign completed in both browsers. Finite story replay revisits known mysteries. |
| Foldgarden | 48 campaign gardens; 6 chapters; daily/remix | Plain-arrow planning clears 26/48; full visible-rule planning 48/48. 960 distinct generated gardens have affordable solutions. Portals, ordered gates, lifts and paired hinges interact. |

Each game's [catalog entry](PORTFOLIO.md) and test report records the exact browser stages and model comparisons. The generated-puzzle planners read exposed board state and rules, not the generator's stored answer. Policy action counts exclude thinking time. We do not convert seed counts into unmeasured hours of entertainment.

## Final checks and download size

**109 model/platform tests, 260 Chromium/WebKit browser checks and 4 affected-path tooling tests passed.** All ten lint/typecheck/production builds passed. Rookwake rapid boot/pause/resume checks also passed three repetitions per engine after fixing a startup/disposal race. Final icon/asset changes received offline/update checks.

| Game | Model/platform tests | Browser checks | Raw KiB | Gzip estimate KiB |
| --- | ---: | ---: | ---: | ---: |
| [Tideglass](games/01-tideglass/README.md) | 10 | 30 | 41.6 | 23.3 |
| [Kilnkeeper](games/02-kilnkeeper/README.md) | 12 | 20 | 96.0 | 44.8 |
| [Rookwake](games/03-rookwake/README.md) | 11 | 32 | 1373.5 | 363.6 |
| [Bramble Atlas](games/04-bramble-atlas/README.md) | 12 | 24 | 271.0 | 101.9 |
| [Countercurrent](games/05-countercurrent/README.md) | 9 | 22 | 577.2 | 161.8 |
| [Bellwether](games/06-bellwether/README.md) | 14 | 22 | 54.6 | 34.9 |
| [Mothline](games/07-mothline/README.md) | 11 | 26 | 574.9 | 187.2 |
| [Cairnfall](games/08-cairnfall/README.md) | 11 | 34 | 122.3 | 46.6 |
| [The Ninth Seal](games/09-the-ninth-seal/README.md) | 9 | 20 | 123.8 | 58.7 |
| [Foldgarden](games/10-foldgarden/README.md) | 10 | 30 | 1689.1 | 417.8 |

Raw size is the entire built distribution, excluding the hosting-only `_headers` file. Gzip is the sum of independently compressed files at level 9, not measured network traffic. Engine packages account for the larger Phaser, Three.js, PixiJS and Babylon.js games; no other game is required to install one game.

[Reproducible measurements and source/build fingerprints](evidence/build-measurements.json). Recompute after a verified build with `node tools/measure.mjs` from this directory. The script rejects failing, skipped or flaky browser evidence. Individual game evidence folders hold complete test JSON and desktop timing samples.

## Preserved behavior and limits

Each game retains independent installation/build/deployment, touch-first controls, settings, validated saves, pause/resume, offline launch and safe worker updates. Incompatible active draft saves are migrated/reset as documented; supported records and preferences are retained. New workers wait rather than interrupting play. Cache repair is tested online without deleting local progress.

The playthroughs and visual review establish functioning content and meaningful rule differences. They cannot establish subjective fun, long-term human retention or touchscreen comfort. No physical iPhone 17 Pro Max, battery/thermal or sustained device-performance study was available. Timing JSON measures desktop RAF callbacks and document parsing only. No hosted Actions run or Cloudflare deployment occurred; the workspace has no configured Git remote or deployment credentials.
