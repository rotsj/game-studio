# Junction Bloom: route and timetable decisions

The train traverses real directed edges. Four points select outgoing rails; only the points at the occupied junction can change. One-way return rails permit a second visit to collect a different stop. A scenic detour may cost extra time. Arrival at the terminal only wins when every required stop has been visited successfully.

Constraints are real state transitions: freight occupies the crossing on a repeating timetable; RED precedes CREAM on ordered sheets; SEEDS load cargo which DEPOT unloads; BELL opens BRIDGE for five beats; STAMP lies on the return line. The final sheets combine these goals, so a route must plan which stops to collect before the final bridge approach. Waiting can avoid traffic but can also expire a bridge window or the timetable.

48 configurations vary goals, edge selection, scenic lengths, traffic periods and closing budgets. This is one coherent railway network grammar with combined constraints, not 48 unrelated maps. A legal-action breadth-first solver proves reachability; the browser replays its commands through the actual controls. It does not set objective flags or teleport the train.

Career completion earns unique route records and six book stamps. Daily uses four fixed UTC-date sheets, sums their beats, preserves its original day across reloads, and never grants career completion. Endless rotates through the 48 sheets with a persistent longest streak; failure/retry resets the current streak. It is a mastery marathon, not an assertion of infinitely authored maps.
