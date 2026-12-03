# Kilnkeeper — game design

## Commission loop

The campaign contains twelve authored pottery commissions across apprentice, artisan, and kilnkeeper chapters. A commission is a finite shelf of vessels plus a tight move budget, renown target, initial heat, stoke amount, and post-firing cooling rule. Stoke and vent spend actions; firing a selected batch spends one action and cools the kiln by that commission's modifier.

Select one to three vessels before firing. Exact heat earns 3 renown per vessel, one heat away earns 2, and a larger miss cracks the vessel. A batch only receives glaze synergy when every selected piece survives: matching pairs add 3 and matching trios add 9. Consecutive perfect firings add a chain bonus of +1 per prior chain step, capped at +4. A near firing resets the chain. This makes batch size, heat order, and the cost of a corrective action meaningful on every board.

Score the target before moves or viable pieces run out. Remaining actions award a 2-per-action finishing bonus after the win, without changing whether the target was met. Seals reward three quality signals: clear the commission, leave no cracks, and finish with a qualifying perfect combo.

## First move and touch flow

The title goes straight to the kiln. On the first commission, the valid first pair has a subtle glow and a non-blocking ghost tap gesture. Both disappear with the first pointer interaction. Holding a vessel lifts, tilts toward the touch, deepens its shadow, and previews the selected batch in the kiln; holding a heat control previews the new temperature. The fire control exposes the expected renown and crack risk before it is committed.

Native modal dialogs contain pause, results, retry, and continuation actions. A loss can be retried directly from its result dialog. Every commission remains replayable from the collection after it is unlocked.

## Save boundary

The rules module is pure and validates every persisted v5 state before it is rendered. The profile stores state, unlocks, seals, and audio/motion preferences. A v4 profile preserves valid preferences but begins a fresh v5 state. Denied or corrupt storage does not block a session.
