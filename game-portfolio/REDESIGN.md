# Portfolio redesign — 2026-11-30

The user rejected version one's shared muted editorial UI and shallow/repeated challenges. The old passing tests establish functionality only; they do not establish depth or replay value. This is an epic with ten bounded game workstreams and a final comparative playtest.

## Acceptance contract

- Derive each visual direction from inspected screenshots of an App Store game in the same category. Redesign menu composition, HUD, world art, typography and feedback; changing hex values alone is insufficient.
- Increase content through interacting mechanics, distinct objectives, encounter/map/pattern families and consequential choices. Repeated seeds or higher health do not count as new challenge families.
- Try the prior dominant strategy against new content. Record its failures and explain which decisions an adapted strategy must make. Do not tune arbitrary win percentages simply to satisfy a test.
- Play early, middle and late content through the actual interface; inspect screenshots. Use simulations for broader seed/strategy coverage, label them accurately, and report limits on subjective fun.
- Preserve independent builds, PWA/offline behavior, settings, usable saves, pause/resume and touch input. Update existing browser tests to validate changed behaviors, never merely remove failed assertions.
- Measure content size separately from shipped download size. Report actual counts and variation, not inflated level totals or unmeasured hours of entertainment.

## Reference directions

Palettes are working adaptations of colors observed in the official App Store screenshots, adjusted for legibility. No reference artwork is copied into the games. Temporary inspection files live outside the repository.

| Game | Inspected App Store reference | New direction |
| --- | --- | --- |
| Tideglass | [Mini Metro](https://apps.apple.com/us/app/mini-metro/id837860959) | Clean white/ice-blue cartography; saturated route red, cobalt, green and yellow; playable map-led menu |
| Kilnkeeper | [Stardew Valley](https://apps.apple.com/us/app/stardew-valley/id1406710800) | Vivid sky cobalt, golden wood, grass green and crimson; illustrated workshop storefront |
| Rookwake | [Warbits Plus](https://apps.apple.com/us/app/warbits-plus/id1477425198) | Navy/cobalt command map, electric orange/red and white/gold; terrain-based mission briefing |
| Bramble Atlas | [Dicey Dungeons](https://apps.apple.com/us/app/dicey-dungeons/id1368013995) | Ice cyan, white, raspberry, navy outlines and yellow energy; tactile cards and distinct visible enemies |
| Countercurrent | [Riptide GP: Renegade](https://apps.apple.com/us/app/riptide-gp-renegade/id1090577736) | Water blue, asphalt steel, white spray and hot orange; full-scene race presentation |
| Bellwether | [Cytus II](https://apps.apple.com/us/app/cytus-ii/id1290687550) | Black/white stage, cyan, fuchsia and signal red; track artwork and kinetic music interface |
| Mothline | [Bloons TD 6](https://apps.apple.com/us/app/bloons-td-6/id1118115766) | Bright grass, blue water, gold, magenta and warm wood; readable route-based defense world |
| Cairnfall | [Bridge Constructor Portal](https://apps.apple.com/us/app/bridge-constructor-portal/id1311353234) | Concrete graphite/white, safety orange and ice cyan; physical challenge diagrams and strong silhouettes |
| The Ninth Seal | [The Case of the Golden Idol](https://apps.apple.com/us/app/the-case-of-the-golden-idol/id6443831605) | Midnight ink, teal evidence, ochre highlights and vermilion; illustrated investigation board |
| Foldgarden | [Monument Valley 2](https://apps.apple.com/us/app/monument-valley-2/id1187265767) | Saturated violet/coral/sunlit pink with chapter-specific worlds; floating spatial stage selection |

## Workstreams

| Game | Depth change | Status |
| --- | --- | --- |
| Tideglass | Variable topology, mandatory beacons, directed valves, split supply, coupled rotations and combinations | Implemented and locally verified |
| Kilnkeeper | Seeded finite market demand, recipes, specializations and varied commissions | Implemented and locally verified |
| Rookwake | Distinct districts, terrain interactions, objectives and rescue plans | Implemented and locally verified |
| Bramble Atlas | Asymmetric decks, encounter/guardian behavior, routes/events and build choices | Implemented and locally verified |
| Countercurrent | Course grammars, moving hazards, route/time trade-offs and hull choices | Implemented and locally verified |
| Bellwether | Rhythmic families, syncopation, chords/holds and round variations | Implemented and locally verified |
| Mothline | Different route boards, enemy counters, upgrade branches and competing builds | Implemented and locally verified |
| Cairnfall | Stone geometry, offset/span/gust objectives and distinct physical techniques | Implemented and locally verified |
| The Ninth Seal | Evidence relationships, multi-part deductions, distinct investigation formats and replay casebook | Implemented and locally verified |
| Foldgarden | Portals, keys/gates, adjustable heights, linked hinges and mixed spatial challenges | Implemented and locally verified |

## Verification plan

1. Establish App Store references and audit current repeated winning strategies (complete).
2. Implement isolated game workstreams in parallel. Main agent owns integration and comparative review.
3. Run meaningful model/content tests, then browser playthroughs and mobile visual reviews per game.
4. Compare policy behavior, content fingerprints, challenge families and save/PWA regressions across the portfolio.
5. Replace the version-one quality/catalog claims with actual redesign results. Physical iPhone and live deployment remain separate verification categories.

## Completed evidence

All ten workstreams are locally implemented. [QUALITY-REPORT.md](QUALITY-REPORT.md) records the final tests, content/depth comparisons, asset sizes and limits. [PORTFOLIO.md](PORTFOLIO.md) is the current catalog; the original planning baseline remains historical.
