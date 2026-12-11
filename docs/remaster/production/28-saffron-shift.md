# Saffron Shift

**Production specification** · `28-saffron-shift` · `/games/saffron-shift/`

[Gameplay assessment](../games/28-saffron-shift.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve the isolated First Service training host, Career’s 48 shifts/six families, 12 recipes, three appliances, queued tickets, actual time to cook/burn/deadline and three failures. Starting an eligible job, serving, cleaning idle dirty stations or waiting advances one beat. Choosing a ticket is free. Preserve VIP priority, allergy clearance, blackout and backup, quota/closing, combo, parallel and timing bonuses. Keep four equipment unlocks at 8/16/24/32 clears with two slots, three-shift standard-kit Daily, Endless order generation, career recipe counts and records.

## 2. Target player experience

Let a player feel the satisfaction of keeping three different dishes alive on a small counter. A plated pistachio pie should be recognizable from its ticket before its name is read. Every action must make the next kitchen decision easier to see, particularly when one plate is ready and a second is close to burning.

## 3. Artistic direction

Portrait view from the pass into a narrow evening bistro. Warm paper tickets (#faf6ef) hang above black cast iron (#1c1917) and seasoned steel (#2c2724). Saffron copper (#f59e0b) marks the selected pan, red (#ef4444) a deadline. Paint the grill as open parallel bars, oven as a window with a tray lip, pot as a deep ellipse with two lugs. Let one warm strip light rake across the food. Keep grease sheen away from figures. Give dishes distinct plating silhouettes: folded zaatar parcels, a wedge of pistachio pie, skewers across grill bars and rice in a copper bowl. Bold kitchen-call sans with tabular ticket digits.

## 4. Target technology and justification

Use keyed DOM station and ticket views, native buttons, generated layered food sprites and short layered appliance animations. Tickets contain selectable text, exact beats, and selection independent of the station. A scene engine has little leverage over these bounded, discrete transitions. Preserve focus and ticket scroll while updating only the dirty/occupied state, new arrivals and departed tickets.

## 5. Screen composition and interface

At 390×844, reserve 62 px for beat, quota, score and three passes. Below, a 128 px ticket rail shows the selected ticket and neighboring deadlines. Give the three station columns about 370 px with food in the upper half, name and cook/burn counter immediately below, and the station action at thumb height. Keep Serve/Clean/Wait under the bench. At 320×640, compress counter depth and station labels before shrinking 44 px controls. A ready VIP outside the visible rail also appears as a named priority marker at its own station. Desktop widens the rail and stations together. At close the service sheet aligns failed and served plates by their real order IDs.

## 6. Asset inventory and production

| Delivery | Required variants and integration | Production source and runtime target |
| --- | --- | --- |
| Recipe book | All 12 recipes in the live content table. Draw waiting-ticket silhouette, cooking in its assigned appliance, ready plate and scorched version. Consistent rim crop identifies the same dish in all views. | Generate 384 px plated masters, 96 px ticket thumbnails and 160 px working states from reusable original food layers. Local WebP atlases by grill/oven/pot keyed to recipe ID. |
| Kitchen | Cutaway grill, oven and pot with clean/dirty, working/idle and blackout layers. Six service-family accents outside the work area, market awning and evening pass cover. | Paint or offline-render original appliances, 512×768 layered plates, ≤1024² alpha sheets for shutters, steam and reflected light, 900×1100 cover. |
| Rail, equipment and effects | Ticket clip and paper tails, VIP crown and allergy mark, 4 equipment icons, stamped closed receipt, 4-frame steam/serve/scrub. Text remains live. | Draw 32/48-unit SVG symbols and 128 px effects. System kitchen-call sans + mono, original painted shop title. Map equipment icons to the two real slots. |
| Foley and room | Grill sizzle, oven latch, pot hiss, ticket tear, ready bell, scrub, serve, burnt/missed, blackout and pass loss. Three short station loops, two room beds for quiet/rush. | Synthesize nonverbal kitchen Foley from local noise, resonator and envelope recipes. Mono 48 kHz sources, local AAC cue bank/loops. Coalesce simultaneous readiness and identify affected appliances visually. |
| Service music | Three 60–80 s instrumental loops, quieter market, nimble rush and sparse blackout, plus open/close phrases. Use hand percussion and plucked strings, leave space around the service bell. | Synthesize score stems locally. Stereo AAC 128–160 kb/s with loop metadata. Rhythmic animation never advances a beat. |

## 7. Animation and audiovisual feedback

| Trigger | Response and sequence |
| --- | --- |
| Choose ticket / start | Lift clip and outline the matching appliance immediately. On accepted Start, ticket number appears on its pan over 100 ms and all active clocks show their actual new beat. A blocked start shows dirty/allergy, busy or blackout reason without advancing. |
| Several jobs progress, ready, burn or expire | Change ingredients only on integer beat changes. Ready gets a raised plate rim, READY label and a short bell. A dark hatch plus remaining burn window communicates last chance. Remove the correct failed order, mark its cause and decrement passes only on actual failure. |
| Serve / VIP / parallel chain | Serve flashes table number on its ticket and exposes the dirty surface. Show real bonus contributions in a single narrow receipt for 200 ms. If an earlier-deadline ready VIP blocks another serve, point to that ticket/station and keep both jobs live. |
| Clean, wait, blackout or backup | Wipe the selected idle station over 140 ms, complete the clean mark immediately. Wait advances one beat and clears the chain. Cross out an unavailable start, display backup consumption on its actual trigger. |
| Close, lose, equip, training handoff | File the result with plates served, quota, best score and recipe recovery. Failures cite deadline/burn/closing as appropriate. Equipment goes into the snapshotted loadout before play. First Service hands back control without writing its tickets into Career. |

With reduced motion, use still cookware and instant state cuts. Keep the ticket number, appliance name, striped burn warning and remaining beats together, and retain focus or rail scroll when another order arrives.

## 8. Technical implementation boundaries

In `game-portfolio/games/28-saffron-shift/`, read `src/rules.ts` for RECIPES, legal actions and advance order, `src/session.ts` and `src/sim/kernel.ts` for training, career and dated sessions. Replace the whole-shell repaints in `src/main.ts` and map the dish cuts in `src/art.ts`. Preserve `saffron-shift-save` and `saffron-shift-kernel-v1`, active job times, backup usage, queue ordering and mode/date. Key DOM nodes to order ID so duplicate recipes never share the wrong ticket.

## 9. Performance and offline requirements

First play ≤3 MiB, installed scope ≤18 MiB, resident textures ≤38 MiB, ≤126 emitted files. Target 60 Hz with p95 ≤18 ms during a full 12-ticket rush with all three stations working. Decode current kitchen and food atlas, keep recipe-book enlargements out of the hot scene. After scoped install visit late VIP service and book offline, then resume after backgrounding.

## 10. Acceptance criteria

- Run First Service’s indicated oven start. Confirm one beat elapsed, grill and oven both advanced, and training did not write career progress. Select a ticket and idle the browser. Job clocks do not move.
- Exercise matching recipes on different tickets, dirt/allergy, one consumed backup, two ready dishes with different VIP deadlines and a third failure. Compare legal actions, totals, order IDs and restored job clocks against existing rules/session/determinism cases.
- Complete an offline Daily, resume it after midnight and confirm one credit per earned result. At 320 px retain scroll and keyboard focus when a new ticket arrives. A muted player can identify ready versus at-risk plates without seeing steam animation.

## 11. Known risks and outstanding dependencies

Generate all recipe states from original layered food-shape, sauce, char and rim-crop recipes keyed to the live table, paint appliances with editable SVG/raster layers, and synthesize kitchen and instrumental stems offline. Prove that the two most similar oven dishes read at ticket scale before expanding the 48 states. Test deadline labels and burn warnings with three concurrent jobs on a physical phone.
