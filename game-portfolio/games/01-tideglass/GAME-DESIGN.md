# Tideglass — game design

Tideglass is a staged mobile pipe-routing puzzle. The player rotates local waterworks until the pump reaches every lighthouse and required island through a sealed network.

## Core turn

Each rotation costs one turn. Water traces immediately from the pump through matching pipe ports and correctly oriented valves.

- A sealed network resolves immediately as a win, including on the final available turn.
- Reaching the turn budget with an unsealed network resolves immediately as a loss.
- Source and lighthouse plates are fixed. Linked brass rotaries move together and cost one turn as a group.
- A turn can be previewed before release. Leaving its tile cancels it.

There is no separate “run water” action and no three-tide failure loop.

## Surge, risk, and score

Only a tile that becomes wet for the first time can award points. A newly wetted group adds 100 points per tile multiplied by the current Surge; each consecutive water-extending turn raises Surge by one, to a maximum of 5×. A turn that does not extend water resets Surge to zero.

This creates the central tension: turn a nearby wet connection for a reliable immediate score, or spend a dry turn preparing a downstream tile to release a larger cascade later. Reconnecting previously rewarded water cannot farm score. A win adds a 75-point bonus for each spare turn.

Stars reward both efficient routes and sustained flow: spare turns and a multi-step Surge improve the result.

## Campaign progression

The campaign has 60 charts in six districts of ten.

1. Harbour lines establish sealed routes.
2. Island deliveries add required intermediate destinations.
3. One-way water introduces valves.
4. Split supply demands complete branching routes.
5. Linked machinery introduces coupled rotaries.
6. The whole network combines the systems.

The first three default campaign charts are composed rather than generated. On chart one, a highlighted rotary and short ghost gesture direct the first touch; water visibly extends from that move. Charts two and three introduce the value of dry preparation. The ghost and highlight disappear as soon as the player touches the screen. This is onboarding through action, with no text tutorial or modal.

Daily tides and remixes retain deterministic seeds while keeping their generated variety. Progression unlocks the next campaign chart, and completed charts remain available for replay.

## Persistence and boundaries

The v4 profile stores unlocked progress, medals, chart records, audio and motion settings, and a valid active chart in local storage. v1–v3 profiles preserve medals and settings while retiring an incompatible active chart. Invalid or unavailable storage falls back to an in-memory session.

Rules and state live in `src/game.ts`; SVG rendering and input live in `src/main.ts`; platform concerns live in `src/platform.ts`. The client has no account, analytics, or cloud-save dependency.
