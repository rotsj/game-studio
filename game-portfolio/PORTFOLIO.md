> This document covers Volume I (games 01–10). See [Volume II quality and live games](VOLUME-TWO-QUALITY-REPORT.md) for the ten additional games. See [Volume III](VOLUME-THREE-QUALITY-REPORT.md) for games 21–24 and [current CI status](CI-EXPANSION-STATUS.md).

# Ten Small Worlds — redesigned catalog

2026-11-30. Independent local games with original art, sound and saves. Colors adapt observed App Store references; no reference artwork ships.

![Redesigned game menus](evidence/portfolio-menus.jpg)

## Tideglass

**Spatial channel puzzle · SVG + TypeScript**

60 charts in six mechanical districts, plus daily networks and seeded district remixes.

Rotate pipes into a sealed water network. Supply every harbour and numbered island, orient one-way valves and coordinate paired gears within a turn budget and three test tides.

Ten charts introduce each district: harbour routing, island deliveries, directed valves, split supply, linked machinery, and their combination. Boards grow from 5×5 to 6×6; endpoints, topology and path length vary. Earn up to three stars, unlock charts and remix unlocked content.

**Visual direction:** White and ice-blue cartography with cobalt pumps, red harbours, yellow islands, green arrows and violet link labels. A district map replaces the old nautical folio. Reference: [Mini Metro](https://apps.apple.com/us/app/mini-metro/id837860959).

**Verified:** 1,200 distinct generated networks have affordable sealed solutions. A solver that reads visible ports, arrows and link labels clears all 60 campaign charts without reading stored answers. A pipe-only policy clears 36/60; full-rule planning clears 60/60. Touch UI playthroughs complete charts 1, 13, 26, 37, 46 and 58, including reload mid-solution.

[Run and controls](games/01-tideglass/README.md) · [Design](games/01-tideglass/GAME-DESIGN.md) · [Test report](games/01-tideglass/TEST-REPORT.md)

## Kilnkeeper

**Seasonal workshop management · Svelte 5 + DOM/CSS**

24 authored commissions in four craft families; four ten-day markets offer four finite contracts each; two mutually exclusive workshop specialties.

Choose finite market contracts, manage clay, fuel, glaze and heat, and fire before the market closes. Smoke recipes save glaze; bright recipes earn more. Cracked or finished contracts cannot be repeated.

Earn at least 34 renown, deliver eight successful commissions and work in three families during a forty-day year. Choose a Goldwood flue for stronger stoking or a Clay press for richer clay gathering. New years change the seeded contract order; timing and resource decisions must account for expiring markets and weather.

**Visual direction:** Cobalt sky, golden wood, grass green, crimson roof and bright pottery. An original illustrated shopfront replaces the muted pot cover; the kiln, order sheet, resources and actions form a compact workshop. Reference: [Stardew Valley](https://apps.apple.com/us/app/stardew-valley/id1406710800).

**Verified:** A legal adaptive policy completes thirty market seeds with each of no specialty, flue and press (90 successful years). Tests verify finite contracts, recipe costs, exclusive upgrades, weather and failure. Browser play completes a forty-day year through all four markets, selects recipes and a specialty, and verifies idle-year failure. A completed contract cannot fund repeated firings.

[Run and controls](games/02-kilnkeeper/README.md) · [Design](games/02-kilnkeeper/GAME-DESIGN.md) · [Test report](games/02-kilnkeeper/TEST-REPORT.md)

## Rookwake

**Turn-based tactical rescue · Phaser + TypeScript**

30 operations across three districts, six terrain templates and three distinct objective families; two playable loadouts.

Rescue lanterns one at a time, activate numbered relays in order and reach a specified exit, or open a lock and carry heavy cargo at one square per move. Every action advances visible storm threats.

Cobalt Quay teaches targeted strikes; Signal Heights adds sweeping rows; Redwater Works adds pulsing floods. Thirty unique combinations of terrain, objectives, routes and exit placement are verified. Guard carries two shields with two-square movement; Scout trades a shield for three-square reach. Replay for fewer actions, better survival and three-star citations.

**Visual direction:** Navy command panels, cobalt terrain, orange rescue rook, gold signals and purple numbered relays. The menu contains a mission map, objective briefing and loadout selection. Reference: [Warbits Plus](https://apps.apple.com/us/app/warbits-plus/id1477425198).

**Verified:** Legal tactical search completes all 30 operations with both loadouts. A generic nearest-lantern escort policy clears 14/30; objective-aware planning clears 30/30. Scout finds shorter solutions in 18/30 operations. Touch play completes operations 1, 2, 3, 15, 23 and 30, covering every objective and district; the final operation and next-operation buttons are checked.

[Run and controls](games/03-rookwake/README.md) · [Design](games/03-rookwake/GAME-DESIGN.md) · [Test report](games/03-rookwake/TEST-REPORT.md)

## Bramble Atlas

**Botanical expedition deck builder · React + TypeScript**

30 distinct cards, three asymmetric starter decks, twelve encounters per run, four biomes and four guardian rule sets.

Spend light on attacks, guard, travel, weakening, poison, thorns and healing. Build through card rewards and route choices. Ordinary encounters can be defeated or bypassed with travel; four mandatory guardians require distinct counters.

The Root Tyrant resists attacks until you build guard; the Glass Stag reflects attacks until weakened; the Thorn Choir is poison-immune; the Night Heron evades attacks until you travel during that turn. Every full run encounters all four. Keeper, Wayfarer and Herbalist start with different decks; all are available from the beginning. Seeded runs change draws, rewards and enemy order.

**Visual direction:** Ice-cyan stage, navy outlines, raspberry controls, yellow energy and white cards. Original bold leaf-creature illustrations and colored card functions replace the faded botanical journal. Reference: [Dicey Dungeons](https://apps.apple.com/us/app/dicey-dungeons/id1368013995).

**Verified:** Across 60 seeded runs (20 per starter), the former generic card policy wins 8; a guardian-aware policy wins 30. Aware results are 7/20 Keeper, 14/20 Wayfarer and 9/20 Herbalist. These are fixed policy comparisons, not player win-rate estimates. Each starter completes a full twelve-encounter run through actual browser input. Direct tests isolate armor, reflection, poison immunity and travel evasion.

[Run and controls](games/04-bramble-atlas/README.md) · [Design](games/04-bramble-atlas/GAME-DESIGN.md) · [Test report](games/04-bramble-atlas/TEST-REPORT.md)

## Countercurrent

**3D precision river racing · Three.js + TypeScript**

18 heats across slalom, fork and rapids course families; 8–16 gates per heat, moving obstacles, three hulls and seeded daily remixes.

Steer a hydrofoil through gates and moving hazards while using the current seam for speed. Forks offer narrow wake-boost lanes requiring advance commitment or wide recovery water; rapids emphasize preserving hull integrity.

Qualify through 70% of slalom/fork gates or 55% of rapids gates. Forks also require committed boosted lanes at half the gates, leaving room to choose safe water elsewhere. Rapids require at least two hull bars. Dart, Bulwark and Drifter trade handling, armor and seam acceleration. Medals reward clean fast runs; daily seeds remix the route.

**Visual direction:** Water blue, steel cliffs, white spray and hot orange foil/gates. An original river-course cover, blue 3D racing scene and navy result panels replace the muted canyon palette. Reference: [Riptide GP: Renegade](https://apps.apple.com/us/app/riptide-gp-renegade/id1090577736).

**Verified:** An adaptive gate-reading policy qualifies in all eighteen heats; passive center steering qualifies in none. Fork tests separate cleared gates from early lane commitments and compare boosted versus safe-water consequences. Actual pointer-rudder browser play completes heat 1 (slalom), heat 8 (fork) and heat 18 (rapids), with persisted win-state assertions, plus bank-strike and no-input losses.

[Run and controls](games/05-countercurrent/README.md) · [Design](games/05-countercurrent/GAME-DESIGN.md) · [Test report](games/05-countercurrent/TEST-REPORT.md)

## Bellwether

**Rhythm and memory · Canvas 2D + Web Audio + TypeScript**

30 distinct phrases across six rhythm families, three rounds per phrase, practice mode and seeded daily variations.

Listen to a phrase, then return it on three pads. Short notes judge attack time; held notes require the authored duration; chord pads must overlap and arrive within 120 milliseconds. Six misses end a normal performance.

Pulse, offbeat, chord, hold, call-and-response and mutation sets each have five different rhythm/rest/accent patterns. Each phrase changes pad assignments across three rounds; mutation changes the final response. Earn accuracy medals and best scores, replay for full combos, or slow the tempo in practice.

**Visual direction:** Black stage, white scan lines, electric cyan holds, fuchsia chord diamonds and yellow bell identity. Angular track selection and large illuminated pads replace the quiet brass-score presentation. Reference: [Cytus II](https://apps.apple.com/us/app/cytus-ii/id1290687550).

**Verified:** All thirty distinct phrases complete across three rounds with legal press/release timing. Tests reject early and overlong releases, staggered chord attacks and releasing the first chord pad before its partner. Browser play completes pulse, chord, hold and mutation phrases through pad handlers, and verifies failure and cancellation paths. Daily remixes preserve distinct chord pads; 99 seeds are checked for chord integrity and 30 daily performances complete with perfect legal timing. Browser completion asserts a win, zero misses and the full three-round hit count.

[Run and controls](games/06-bellwether/README.md) · [Design](games/06-bellwether/GAME-DESIGN.md) · [Test report](games/06-bellwether/TEST-REPORT.md)

## Mothline

**Light-routing defense · PixiJS + TypeScript**

20 gardens, four flight corridors and terrain layouts, five moth species, three towers with six selectable upgrade branches, and three to six waves per garden.

Choose tower locations around water obstacles, read the incoming moth preview, and combine amber burn, moon attraction/slowing and prism beams. Shades ignore amber; armored moths resist its damage. Buy, specialize or reclaim towers between waves.

Routes include meadows, switchbacks, crosswinds and split approaches. Later gardens introduce armored convoys, shade flights, fast swarms and mixed sieges. Terrain and enemy composition change the best layout; three-star clears reward intact defenses.

**Visual direction:** Cyan sky, warm timber panels, bright green gardens, gold paths and magenta moths. Original tower silhouettes, colored wings, visible flight corridors and blue water obstacles replace the muted conservatory. Reference: [Bloons TD 6](https://apps.apple.com/us/app/bloons-td-6/id1118115766).

**Verified:** All 20 gardens clear with adapted builds. The previous amber policy wins 11/20; none of eight fixed candidate builds clears every garden (best fixed build: 16/20). The complete policy matrix records health and outcomes. Touch play completes gardens 1, 6, 11, 18 and 20, including visible branch purchases and save/reload between waves.

[Run and controls](games/07-mothline/README.md) · [Design](games/07-mothline/GAME-DESIGN.md) · [Test report](games/07-mothline/TEST-REPORT.md)

## Cairnfall

**Physical balance puzzle · Matter.js + Canvas 2D + TypeScript**

24 authored physics trials; five objective families; four physical stone shapes; finite supplies, varied platforms and wind.

Aim, tilt and drop actual Matter bodies. Build stable stacks, offset columns, bridges over a gap, clear doorways or tilted structures. Stones must settle for two seconds and satisfy the actual geometric objective.

A span must bridge two separated supports; a shelter must leave its doorway clear; an offset tower must stay on its specified side; a leaning structure must actually tilt while stable. Slabs, pillars, wedges and keystones have different collision shapes. Platform layout, shape sequence and wind combine across the twenty-four trials.

**Visual direction:** Concrete graph paper, graphite machinery, cyan construction guides and safety-orange stones. An original bridge drawing introduces a bright engineering workspace with visible support gaps and distinct stone silhouettes. Reference: [Bridge Constructor Portal](https://apps.apple.com/us/app/bridge-constructor-portal/id1311353234).

**Verified:** Nominal player-input plans physically complete all 24 trials. The old centered-drop policy completes 4/24. Perturbing every planned x coordinate by −2 or +2 pixels yields 43/48 successful runs, with five unfinished plans concentrated in trials 6, 9 and 21. Touch-browser play completes trials 1, 3, 4, 5, 7, 12, 19 and 24. A real-time bridge run and an off-plinth failure also pass in both browsers.

[Run and controls](games/08-cairnfall/README.md) · [Design](games/08-cairnfall/GAME-DESIGN.md) · [Test report](games/08-cairnfall/TEST-REPORT.md)

## The Ninth Seal

**Archive deduction adventure · Vue 3 + TypeScript**

12 finite authored dossiers, 72 evidence records and 36 separate conclusions, with authored relationships and contradictions.

Inspect records, compare pairs and resolve three independent conclusions per dossier. Incorrect conclusions explain the conflicting evidence and cost distinction; correct partial work persists across mistakes and reloads.

Cases ask about authorship, motive, access, routes, altered objects, mechanisms, chronology and exclusion of alternative explanations. Correct-choice positions vary. Resolve all twelve dossiers, revisit unlocked files and improve distinction. This is a finite mystery campaign: replay revisits known stories and does not invent new mysteries.

**Visual direction:** Midnight ink, teal evidence, ochre lettering and vermilion seals. An original archive-cabinet illustration, desk lamp and dossiers replace the old oxblood envelope cover. The investigation separates evidence, paired records, notebook and individual conclusions. Reference: [The Case of the Golden Idol](https://apps.apple.com/us/app/the-case-of-the-golden-idol/id6443831605).

**Verified:** All twelve dossiers complete through three evidence-backed conclusions each in Chromium and WebKit. Tests reject unsupported claims, verify authored contradictions and varied answer positions, and preserve partial conclusions through reload. Earlier records migrate. Story replay is finite; no procedural-mystery or unlimited-replay claim is made.

[Run and controls](games/09-the-ninth-seal/README.md) · [Design](games/09-the-ninth-seal/GAME-DESIGN.md) · [Test report](games/09-the-ninth-seal/TEST-REPORT.md)

## Foldgarden

**3D terrace-route puzzle · Babylon.js + TypeScript**

48 gardens across six spatial chapters; three to five trees per garden, daily constellations and seeded chapter remixes.

Turn directional bridges, route through portal arches, collect runes before numbered gates, raise marked terraces, and coordinate linked hinges. A seed can climb one height step and must awaken every tree before reaching home.

Eight gardens introduce each chapter: plain routes, portal travel, ordered gates, adjustable heights, twin hinges, and the full combination. Worlds grow from 4×4 to 5×5 and change palette. Complete gardens for up to three seals, revisit for fewer moves, and generate new arrangements through remix.

**Visual direction:** Coral-pink skies and saturated violet architecture, with cyan, orange, indigo and mint chapter variants. White sunlit roofs, yellow seeds and turquoise foliage sit in an original floating world. Reference: [Monument Valley 2](https://apps.apple.com/us/app/monument-valley-2/id1187265767).

**Verified:** 960 distinct generated gardens have affordable valid solutions. A planner using only visible geometry and rules clears all 48 campaign gardens without consulting stored solutions. Plain-arrow planning clears 26/48; full spatial planning clears 48/48. Touch play completes gardens 1, 11, 20, 28, 36 and 47, including mid-arrangement save/reload, portal/gate chapters and lift controls.

[Run and controls](games/10-foldgarden/README.md) · [Design](games/10-foldgarden/GAME-DESIGN.md) · [Test report](games/10-foldgarden/TEST-REPORT.md)
