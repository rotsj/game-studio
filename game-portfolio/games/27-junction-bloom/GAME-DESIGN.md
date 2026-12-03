# Junction Bloom: route and timetable decisions

The train traverses real directed edges. Four points select outgoing rails; only the points at the occupied junction can change. One-way return rails permit a second visit to collect a different stop. A scenic detour may cost extra time. Arrival at the terminal only wins when every required stop has been visited successfully.

Constraints are real state transitions: freight occupies the crossing on a repeating timetable; RED precedes IVORY on ordered sheets; SEEDS load cargo which DEPOT unloads; BELL opens BRIDGE for five beats; STAMP lies on the return line. The final sheets combine these goals, so a route must plan which stops to collect before the final bridge approach. Waiting can avoid traffic but can also expire a bridge window or the timetable.

48 configurations vary goals, edge selection, scenic lengths, traffic periods and closing budgets. This is one coherent railway network grammar with combined constraints, not 48 unrelated maps. A legal-action breadth-first solver proves reachability; the browser replays its commands through the actual controls. It does not set objective flags or teleport the train.

Career completion earns unique route records and six book stamps. Daily uses four fixed UTC-date sheets, sums their beats, preserves its original day across reloads, and never grants career completion. Endless rotates through the 48 sheets with a persistent longest streak; failure/retry resets the current streak. It is a mastery marathon, not an assertion of infinitely authored maps.

## Connection scoring and touch onboarding

A new service opens directly on the live map. The route from START to junction A pulses and a ghost hand marks the valid destination. A player may touch that destination or use Step. There is no tutorial page or instruction modal. Press previews a move; release within the control commits it, and cancellation spends nothing.

A successful first visit extends the connection chain and awards `10 × chain` points. A free junction switch preserves the chain. Wait advances freight, consumes one beat and resets the chain; returning to an already visited station also resets it and pays no points. Failed arrivals award no points. Optional stations offer a one-time +30 detour reward. Timetable completion pays 25 points per unused beat with a short score-count cascade, so detours and waits have a visible opportunity cost. Retry resets the board score, preventing payout farming.

The six route families and their escalating combinations remain intact. Top stop chips communicate each service's required visits; the bridge counter, next four freight beats and held-move hazard preview expose timing risk. Completion records best beats and score and advances to the next service. The pause sheet includes independent music/SFX controls. Music and SFX are synthesized locally; successful connection tones rise one semitone per chain step.

Older version-2 saves remain readable. Missing scoring fields normalize on the next action, and a completed legacy service can be claimed without discarding campaign progress.
