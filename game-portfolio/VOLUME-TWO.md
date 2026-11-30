# Volume II — ten additional premium portrait games

Planning baseline: 2026-11-30. This document records the original design targets; the implemented catalog and measured outcomes are in `catalog.json` and `VOLUME-TWO-QUALITY-REPORT.md`. This is an epic. The first ten games remain intact. New games occupy 11–20 under the same parent and keep independent runtime ownership. The user explicitly selected Castle Doombad as a mechanical feature-parity exception; the other nine are original concepts informed by paid/editorial portrait references. All ten use original names, writing, art and level layouts.

## Production rules

- Complete all ten definitions before game implementation (this document).
- Build and verify each game independently; do not share a game/UI runtime or reskin a template. Reusing validated build/PWA/storage tooling as local copies is allowed.
- Derive visual direction from inspected official screenshots. References were inspected as a comparative board, including native portrait examples; Pocket City 2 also explicitly supports portrait despite a landscape store hero. Castle adapts the reference gameplay to the mandated portrait layout.
- Eight paid references plus the Editors’ Choice premium-unlock word game are selected across distinct genres. They are a category/editorial shortlist, not a claim of being the nine current highest-selling games. Price/rating snapshots are provenance, not promises of future price/rank.
- Depth is an acceptance gate: meaningful mechanics, authored families, counter-strategies, attainable progression, and real input playthroughs. Large counts alone are insufficient.
- Track simulated in-game hours, automated browser wall time and any human/device testing separately. Never infer player enjoyment or retention from a passing test. No artificial waiting or grind to pad duration.
- Preserve portrait touch input, safe areas, independent audio settings, validated/migrated saves, suspension, offline launch, waiting-worker updates, cache repair and deployment preparation.

## Dependency order and ownership

1. Inspect sources/references and define portfolio. 2. Copy only independent infrastructure. 3. Develop models/content, UI/art, input/audio and persistence per game. 4. Run narrow model tests, campaign/policy audits, actual browser play and visual review. 5. Main agent integrates metadata/deployment selection, measures size/performance, challenges weak workstreams and verifies all ten. Game workstreams may proceed independently; global files belong to the main agent.

## 11-redline-descent — Redline Descent

**Vertical action roguelite · Phaser · port 4320**

Reference: [Downwell](https://apps.apple.com/us/app/downwell/id1032708262).

**Concept:** Descend a living drill shaft using recoil, landing reloads and route-risk decisions.

**Core loop:** Fall, brake with shots, choose platforms, land to reload, bank gems or keep an airborne chain, then draft a loadout at each safe chamber.

**Visual identity:** Black and white broken-pixel industrial silhouettes with saturated crimson; full-height animated shaft cover and weapon-belt HUD.

**Touch model:** Two thumb steering zones plus a shoot/brake button; optional drag steering; no keyboard dependency.

**Content scope:** Six biomes, 30 authored encounter/layout grammars, 12 weapon mutations, 24 perks, six biome guardians, three starter suits, campaign descent and seeded endless/daily runs.

**Progression:** Six depth sectors of five rooms, a guardian per sector, weapon/perk drafts and suit mastery; higher difficulty changes enemy behavior and route resources.

**Replay depth:** Procedural combinations of route geometry, ammo economy, enemy movement, breakable platforms and build synergies. Generic center-fall and constant-fire policies must fail where landing/recoil planning succeeds.

**Acceptance:** Every biome and boss reached through legal input; stress many seeds for reachable exits/platform spacing; early/mid/late browser wins and no-input loss; all weapon/perk effects differential-tested.

**Performance/stack reasoning:** Phaser scene lifecycle guarded through asynchronous boot/disposal; bounded pooled actors and 60Hz fixed-step simulation.

## 12-ashen-expedition — Ashen Expedition

**Turn-based dungeon survival RPG · Canvas 2D + TypeScript · port 4321**

Reference: [Shattered Pixel Dungeon](https://apps.apple.com/us/app/shattered-pixel-dungeon/id1563121109).

**Concept:** Recover a buried sun through a dungeon where light, hunger, identification and equipment shape the route.

**Core loop:** Explore fogged rooms, inspect enemy intent, spend turns fighting or repositioning, manage food/light, identify equipment, trade and choose descent or optional treasure routes.

**Visual identity:** Moss-green stone, ember red, rust gold and slate; original pixel-like rooms, clear silhouettes and a tactile inventory strip.

**Touch model:** Tap adjacent tiles or contextual actions; long paths stop at threats. Inventory selection and item use are large touch actions.

**Content scope:** 25-floor runs across five biomes, five bosses, four classes, 20 enemy behaviors, 48 items/equipment effects, 18 talents, traps, secrets, shops and optional side rooms.

**Progression:** Class-specific talent decisions, identified equipment, limited backpack, weapons/armor/consumables, challenge modifiers and seeded daily expeditions.

**Replay depth:** Different room/loot/monster mixtures, build-specific counters and resource scarcity; health/damage scalar changes alone do not count as new floors.

**Acceptance:** Connected maps and reachable stairs for hundreds of seeds; full 25-floor legal campaigns; inventory conservation, starvation, fog, traps and all classes verified; actual early/mid/late UI play.

**Performance/stack reasoning:** Canvas redraws after turns with short bounded feedback animations; no idle loop.

## 13-lucky-factory — Lucky Factory

**Symbol-engine economic roguelite · React + DOM · port 4322**

Reference: [Luck be a Landlord](https://apps.apple.com/us/app/luck-be-a-landlord/id6450724928).

**Concept:** Build a whimsical production machine by drafting symbols whose adjacency, conversions and consumption must meet escalating contracts.

**Core loop:** Spin the factory, inspect triggered interactions, choose one of three new symbols or skip, remove obsolete pieces and buy permanent machinery before each rent/contract.

**Visual identity:** Vivid orange cabinet, black type, white reels, lime and cherry-red symbols; original illustrated industrial fruit/mineral/creature tokens.

**Touch model:** Tap spin and draft cards, inspect any reel symbol, drag/tap removals and choose limited machinery slots.

**Content scope:** 72 mechanically grouped symbols, 40 machinery items, 20 contract tiers, six starting factories, 12 scenario rules, endless/daily seeds and a complete discovery codex.

**Progression:** Escalating payments require a coherent economy; limited removals, rarity offers, permanent discoveries and additional starter factories unlock through achievements.

**Replay depth:** Consume/produce chains, adjacency multipliers, growth, delayed payout and specialization vs dilution; test several build families and bad generic drafting.

**Acceptance:** All effect families execute rather than being labels; deterministic seeded spins, no negative/broken economy, multiple legal tier-20 wins, contrasting policy matrix, actual browser build decisions and endings.

**Performance/stack reasoning:** React renders spin transitions and draft decisions; bounded local symbol resolution with a cycle guard.

## 14-crown-and-consequence — Crown & Consequence

**Swipe narrative dynasty strategy · Svelte · port 4323**

Reference: [Reigns](https://apps.apple.com/us/app/reigns/id1114127463).

**Concept:** Lead a succession of rulers through consequences that arrive years after a decision; factions remember promises and characters return changed.

**Core loop:** Read a character petition, preview which factions move, swipe or choose left/right, resolve delayed consequences, maintain the realm and pursue an era objective.

**Visual identity:** Mustard gold, dark chocolate, ivory, danger red and faction green; original angular character portraits, faction emblems and a full-screen court card.

**Touch model:** Horizontal swipes with explicit large choice buttons as an alternative; preview effects on drag; cancel gestures safely.

**Content scope:** 120 authored event cards in twelve linked arcs, six eras, 16 endings, eight ruler traits, four resource/faction axes, scheduled consequences and a dynasty chronicle.

**Progression:** Unlock eras and ruler traits through distinct story objectives; deaths continue the dynasty while records/arc outcomes persist; endless and seeded historical challenges.

**Replay depth:** Conditions, delayed effects, commitments and mutually exclusive story paths change future cards; always-left/always-right should not sustain a dynasty or solve every objective.

**Acceptance:** Branch coverage and ending reachability, seeded reproducibility, actual delayed consequences, no repeated one-card safe loop, successful multi-era browser play and explicit deaths.

**Performance/stack reasoning:** Event-driven Svelte, compact authored event data, restrained card motion respecting reduced motion.

## 15-corebound — Corebound

**Ricochet excavation physics strategy · Matter.js + Canvas 2D · port 4324**

Reference: [holedown](https://apps.apple.com/us/app/holedown/id1297270249).

**Concept:** Excavate unstable worlds by choosing ricochet angles, support collapses and when to spend a limited volley.

**Core loop:** Aim a ball train, release, break or undercut mineral clusters, collect crystals, avoid advancing pressure, draft a mining tool and reach the core.

**Visual identity:** Charcoal violet strata, bright amber blocks, white ball trains and magenta crystals; full-height geological layers and an aiming arc.

**Touch model:** Drag to aim with a clear trajectory preview and release to fire; recall a stalled volley and pause safely.

**Content scope:** Eight planets, 64 campaign sectors, six block behaviors (armor, anchor, glass, splitter, volatile, gravity), 12 tools, upgrades, core bosses/objectives, endless and daily shafts.

**Progression:** Unlock planets and earn equipment through sector completion; spend earned crystals on magazine/volley/tool options; limited loadouts produce different approaches.

**Replay depth:** Actual ricochets, support connectivity, weak-point choices, ball modifiers and limited shots. Center-only shots should fail advanced arrangements.

**Acceptance:** Real Matter collision and collapse; deterministic generation with affordable solutions checked through physics, early/mid/late actual aim/fire browser completion, offline/lifecycle restoration.

**Performance/stack reasoning:** Bounded physics bodies, sleeping settled balls, fixed-step world, capped DPR and no work while paused.

## 16-tint-tactics — Tint Tactics

**Strategic sliding tile puzzle · SVG + TypeScript · port 4325**

Reference: [Threes!](https://apps.apple.com/us/app/threes/id779157948).

**Concept:** Fuse chromatic tiles while managing anchors, catalysts and a board whose lanes can rotate.

**Core loop:** Preview the next tile, swipe the board, combine complementary seeds or matching higher tiers, plan catalysts and complete contract objectives without filling the board.

**Visual identity:** Bright white, cyan, coral, butter-yellow accents and expressive geometric tile faces; clean board-led cover, no generic card dashboard.

**Touch model:** Four swipe directions plus accessible directional controls; undo in practice only; inspect rule symbols directly.

**Content scope:** 48 contracts across six rule families, multiple board shapes, four special tile types, three difficulty tiers, endless mastery and seeded daily boards.

**Progression:** Contracts introduce anchors, locked lanes, glass, catalysts, rotations and combinations; medal objectives include score, specific fusions and clear-space constraints.

**Replay depth:** Next-tile information, positional pressure and rule interactions create sustained mastery; no duplicate-layout counting or only increased target scores.

**Acceptance:** Conservation and legal merges, fixed-seed validity and model solutions for campaign, naive-vs-planned policies, early/mid/late swipe UI completions and full-board failure.

**Performance/stack reasoning:** SVG updates on moves with brief tile transitions, no idle rendering loop.

## 17-sunward-city — Sunward City

**3D civic simulation and scenarios · Three.js + TypeScript · port 4326**

Reference: [Pocket City 2](https://apps.apple.com/us/app/pocket-city-2/id1533709428).

**Concept:** Build compact cities where road reachability, services, power, pollution and finances compete for limited land.

**Core loop:** Zone and build on an isometric town, connect services, inspect coverage, advance a month, respond to an event and meet a scenario charter.

**Visual identity:** Saturated blue water/sky, emerald parks, sunny yellow build controls and colorful low-poly buildings; a living town occupies the menu and play screen.

**Touch model:** Tap isometric lots, choose construction in a bottom shelf, rotate camera and inspect layered coverage; all essential tasks use touch.

**Content scope:** 36 scenarios across six economic/environmental families, 24 building types, 12 research upgrades, disasters, tourism/industry/residential strategies and persistent sandbox.

**Progression:** Unlock district charters and research; scenarios change land, wind, resource access, services and objectives. Sandbox supports long-term construction without a finite campaign ending.

**Replay depth:** Networked roads and services, adjacency, tax/operating costs, hazard mitigation and spatial growth; a universal same-build script must not clear every family.

**Acceptance:** Connected-service calculations, economy conservation and attainable goals across all scenarios, differing winning plans, actual UI construction through early/mid/late wins and bankrupt loss.

**Performance/stack reasoning:** Static Three scene redraws on actions, instanced repeated geometry, capped resolution, no background simulation while suspended.

## 18-clockwork-house — The Clockwork House

**3D stealth escape puzzle adventure · Babylon.js + TypeScript · port 4327**

Reference: [Very Little Nightmares](https://apps.apple.com/us/app/very-little-nightmares/id1435140819).

**Concept:** Guide a small clockwork courier through a house that steals minutes, using light, noise, movable machinery and timed patrols.

**Core loop:** Inspect a room, move by touch, predict patrol cones, push crates onto plates, use keys/lifts and create distractions to reach the exit and optional time fragments.

**Visual identity:** Deep teal shadows, luminous brass, yellow light shafts and red alarms; original stacked diorama rooms and copper automaton silhouettes.

**Touch model:** Tap adjacent floor/upper-walkway tiles; select contextual push, distract or wait actions; rotate the diorama without requiring precision dragging.

**Content scope:** 60 rooms across six wings, five guard behaviors, crates/plates, gates/keys, light/shadow, noise lures, lifts/bridges, optional relic routes and a seeded challenge workshop.

**Progression:** Each wing introduces and combines a new stealth/clockwork system; checkpointed campaign, relic medals and challenge modifiers support replay.

**Replay depth:** Time-dependent pathing, line-of-sight and multi-step object manipulation create distinct solutions; late rooms must need multiple systems together.

**Acceptance:** Known legal solutions verified through actual rules, independent planner for sampled rooms, naive movement fails advanced mechanics, browser early/mid/late room wins and detection loss.

**Performance/stack reasoning:** Babylon renders after a turn/short motion, lightweight materials, pooled room meshes and lower-resolution option.

## 19-wordweft — Wordweft

**Crossing-word constraint puzzle · Vue + DOM · port 4328**

Reference: [Knotwords](https://apps.apple.com/us/app/knotwords/id1598756238).

**Concept:** Repair letter tapestries using crossing words, region inventories and progressively changing letter constraints.

**Core loop:** Select a cell or word, place from its region letter bank, infer crossing constraints, verify a finished weave and earn a clean-solve seal.

**Visual identity:** Cyan patterned cloth, white cells, ink-black letters and hot-pink bindings; bold typographic puzzle pages rather than muted stationery.

**Touch model:** Touch cells and a custom letter tray; no physical keyboard required. Optional word focus, accessible labels and erase/undo controls.

**Content scope:** 120 campaign puzzles across six constraint families, a shipped common-word lexicon, daily puzzles, seeded remixes, optional timed challenges and a full solved book.

**Progression:** 3×3 through 5×5 crossing grids introduce regional inventories, fixed anchors, word lengths, mirror relations and restricted cells; difficulty depends on deduction, not obscure vocabulary alone.

**Replay depth:** Different crossing topologies and letter partitions; validate multiple accepted dictionary solutions or enforce genuine uniqueness, never reject a valid answer only because it differs from a stored solution.

**Acceptance:** Dictionary-valid crossings and inventory conservation, solver audits/uniqueness where claimed, all campaign puzzles solvable, early/mid/late touch completions, invalid-board feedback and saved partial work.

**Performance/stack reasoning:** Vue DOM updates on input; puzzle solver/generator bounded and outside animation frames.

## 20-dreadkeep — Dreadkeep

**Reverse tower-defense castle strategy · PixiJS + TypeScript · port 4329**

Reference: [Castle Doombad: Free To Slay](https://apps.apple.com/us/app/castle-doombad-free-to-slay/id6511233488).

**Concept:** Defend a multi-floor villainous keep against rescue parties using stacked fixtures, roaming creatures and timed tactical devices.

**Core loop:** Scout hero waves, equip eight tools, place floor/wall/ceiling defenses, grow fear income, combine counters, trigger manual tools and stop a captive escaping.

**Visual identity:** Violet cartoon gothic stone, acid-green machinery, molten orange, moonlit cyan and bone-white impacts; original castle cutaway, creatures, trap silhouettes and animated keeper.

**Touch model:** Select a large arsenal tile, tap a valid castle cell/surface, inspect/upgrade/recycle co-located tools, trigger manual devices on a target floor. Build and manual controls remain usable on a narrow phone.

**Content scope:** 90 original campaign stages in six biomes; 36 distinct tools (20 automatic fixtures, 8 minions, 8 manual devices); four upgrade purchases plus two specialization choices per tool; 16 hero archetypes; six bosses; campaign, endless, daily and expanding-castle roguelite; 30 achievements; 18 equipment/perk rewards.

**Progression:** Earn coins/stars through play, unlock arsenal and upgrade trees, choose limited equipment slots, progress six stage books, draft powers and castle expansions in roguelite mode. No purchases, ads, paid currency, time gates or paid continues.

**Replay depth:** Placement surfaces, trap stacking, armor/flight/engineer/healer counters, fear economy, manual timing, multiple entries and rescue/recovery change winning builds. Endless modifiers and seeded roguelite drafts add long-run decisions.

**Acceptance:** Feature matrix against official original/remaster sources; every trap effect and upgrade operative, all90campaign economically reachable with legal strategy, multiple build policies, hours of simulated progression labeled separately from real browser wall time, representative long UI sessions, no universally winning one-trap setup.

**Performance/stack reasoning:** Fixed-step deterministic simulation, Pixi pooled/bounded actors and effects, content-driven geometry, offline saves, repeated-run disposal and performance measurement.

