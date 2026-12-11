# Junction Bloom

**Production specification** · `27-junction-bloom` · `/games/junction-bloom/`

[Gameplay assessment](../games/27-junction-bloom.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve all 48 directed timetables, their six families, edge costs, free switch at the occupied junction, Step/destination tap and Wait. Holding previews, releasing inside commits and leaving/canceling spends nothing. Preserve the freight phase, red-before-ivory rule, seed/depot load, bell/bridge window, return-line stamp, optional stop payout (+30 once), chain scoring, slack (+25 per unused beat) and all failure causes. Keep career, four-service Daily with original date, Endless and v2 boards missing scoring fields.

## 2. Target player experience

The player is a signaler holding one service in a knot of freight. The pleasure is seeing a route, predicting the next crossing, then seeing a perfectly legible mechanical confirmation. A hold should answer both “Where will I land?” and “What will be there when I arrive?”

## 3. Artistic direction

Make a screen-printed control diagram mounted above a mechanical signal box. Chalk white enamel (#fafaf7), concrete (#ecece6), carbon ink (#121212), express blue (#0066cc) and signal red (#ee352e) define the whole map. Freight gets a crossed wagon silhouette, the passenger train a round-nosed cab. Arrows differentiate one-way routes, a swing span identifies the bridge and a two-position switch blade shows the selected exit. Author six small destination panoramas as two-colour local rail posters shown on service selection/results. The play diagram uses flat ink with a single contact shadow under the flip clock. Letter like platform signage, with tabular, condensed timetable figures.

## 4. Target technology and justification

Keep SVG for routes, labels, accessible destination targets and animated rolling stock. Maintain persistent keyed groups for nodes, edges, switch blades and traveler. The topology already contains costs, directions and mirrored coordinates. SVG gives exact registration and label control. A scene engine would duplicate hit-testing and selectable stop text. Keep the physical clock and print detail in prerendered strips outside the graph.

## 5. Screen composition and interface

At 390×844, fit the stops, slack and next freight in the first 112 px. Directly below them fit the entire 400:450 graph, with the current junction, proposed edge and destination emphasized. Put the point-setting lever beneath the diagram above two ≥54 px Wait/Step buttons. Reserve a line for held outcome or failure. At 320×640, shorten locality names on the diagram by their unique stop signs, repeat full destination/cost above Step and keep freight phase visible. Desktop gives the timetable a left column and preserves the same map projection. Select and settle services on the poster backs.

## 6. Asset inventory and production

| Delivery | Required variants and integration | Production source and runtime target |
| --- | --- | --- |
| Rail diagram and station kit | All stop kinds, A–D points, scenic stops, direction/branch, optional +30, cargo, red/ivory, stamp, bell/bridge. Selected/required/visited use independent marks. | Generate 32/48-unit SVG symbols and line joins from local route-sign geometry. Connect anchors to actual stage edges/IDs, ensure mirrored tracks carry direction. |
| Signal mechanisms | Passenger nose, crossed freight wagon, two-position blade, bridge open/closed, ticket punch, 0–9 split-flap digits. 3-frame blade pivot and 4 flip leaves per digit. | Draft original keyframes, SVG mechanism sheet and 256 px alpha flip strip. The DOM duplicates all values as live text. |
| Service/settlement art | Six original line panoramas: flower freight, pennant, canal, seeds, one-way gardens and last light. Six stamps with 8 timetable numbers each. | Generate two-colour lino-cut SVG plates. 720×960 WebP plates, 128 px station stamps. Original printed headings or local Helvetica/Arial and mono timetable. |
| Mechanical sound | Lever latch, spindle move, wait brake, crossing warning, freight pass, loading seed, bridge/bell, punch, dispatch, failure and on-time roll. Two restrained station beds. | Synthesize switch, punch and platform-air cues. Mono WAV masters, AAC cue bank and two 24 s local stereo beds. |
| Score | Two related 60–80 s mallet/woodblock cues with a four-note timetable figure. A separate detour accent and resolved final-service cadence. | Generate mallet and woodblock resonators with deterministic sequencing, then export looped local stereo AAC. Schedule arrival accents from committed beats only. |

## 7. Animation and audiovisual feedback

| Trigger | Response and sequence |
| --- | --- |
| Hold/cancel Step, station, Wait or switch | Draw dotted proposed rail and put the projected outcome/danger beside the destination immediately. Keep current route solid. On cancel retract dots within 60 ms without moving train, clock or freight. |
| Flip at occupied junction | Blade seats over 90 ms with a latch. Update the actual exit and destination label at once. No elapsed beat, traffic step or chain award. Off-junction refusals retain current setting. |
| Step / Wait | Show authoritative arrival and freight phase on commit, slide train along the traversed edge over 120 ms with cost displayed. Wait ticks clock and moves freight only as rules dictate, resets chain. Interrupt a slide cleanly for the next command. |
| Special stops and score | Punch Red/Ivory, attach seed before Depot, ring Bell and expose remaining bridge beats, mark the return stamp. First visit notches chain, revisit resets it, optional stop pays once. Keep score legible during settlement count-up. |
| Freight conflict, terminal refusal or overtime | Stop at the state returned by the rules. Show failed condition adjacent to the offending node and a plain-language receipt. Silence the click rhythm. Won service shows beats used, actual slack payout and the stamped service number. |

Reduced motion keeps a static dotted preview and moves the train marker directly to its actual stop. Freight phase, switch blade, elapsed beats and warning text remain distinguishable on a still diagram.

## 8. Technical implementation boundaries

Within `game-portfolio/games/27-junction-bloom/`, stage definitions, phase/cost logic and graph helpers are in `src/rules.ts`. the host lives in `src/sim/kernel.ts` with save validation in `src/session.ts`. Preserve the persistent capture root and click/keyboard semantics in `src/main.ts`. Maintain `junction-bloom-save` and `junction-bloom-kernel-v1`, including migration defaults and claim status. Limit RAF to the visual movement/count-up and keep the result authoritative throughout.

## 9. Performance and offline requirements

First play ≤2.2 MiB, installed scope ≤10 MiB, resident textures ≤22 MiB, ≤84 emitted files. Target 60 Hz with p95 ≤18 ms for preview/point throws. Cache all posters and cues on scoped install. Decode only the active service. Test a mirrored multi-cost route, a Daily spanning midnight and an offline settlement without fetching the new day.

## 10. Acceptance criteria

- Hold/leave/release and keyboard-activate the same point. Count dispatches, moves and freight phase. At the opening, dispatch to A yields one beat, ×1 and 10. Operating a valid switch costs zero beats.
- In the same saved graph test a collision, closed versus open bridge, optional stop twice and an on-time finish. Receipt values, next service and legacy save defaults must match mechanics/determinism fixtures.
- At 320 px demonstrate a held crossing where destination, cost, next freight and warning can be read simultaneously. Check the same case in grayscale/reduced motion and on keyboard. In a late mirrored diagram no edge arrow sits on top of a stop name.

## 11. Known risks and outstanding dependencies

Generate posters, stamps and station marks from editable two-colour SVG linework and seeded print grain, then synthesize lever, punch, bell, rail and mallet/woodblock cues offline. Label collision at scenic detours and near edge targets must be proofed on all 48 vector layouts. Verify freight phase visually at multi-cost arrivals before signing off on the animation.
