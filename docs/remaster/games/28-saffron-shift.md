# Saffron Shift

**Registered ID** `28-saffron-shift`. Turn-based kitchen scheduling game viewed as an order rail above three workstations.

**Source and entry** `game-portfolio/games/28-saffron-shift/index.html` loads `game-portfolio/games/28-saffron-shift/src/main.ts`. The arcade serves this game at `/games/saffron-shift/`.

## Gameplay baseline from source

Select a waiting ticket, cook on its designated grill/oven/pot, serve a ready plate, clean a dirty idle station or wait. Each legal action advances a beat, including jobs already in progress. Ready dishes can burn or miss a deadline. An allergy order needs a clean station, a blackout restricts starts and a more urgent ready VIP can block an ordinary serve. Serve the quota before closing. Three failures exhaust the shift. A serve chain, parallel cooking, a well-timed serve and VIP status modify the score. Waiting or a miss breaks the chain. `game-portfolio/games/28-saffron-shift/src/rules.ts`, `game-portfolio/games/28-saffron-shift/src/main.ts`.

The first service runs as a separate training host. Career has 48 shifts in six families and twelve recipes, with later queues of up to twelve tickets. Four equipment pieces unlock after 8/16/24/32 distinct clears. Two slots can extend the burn window or patience, shorten cooking or bypass one blackout. Daily totals three seeded standard-kit shifts. Endless changes the order stream and tracks the longest streak. Career retains recipe counts and best scores. `game-portfolio/games/28-saffron-shift/src/session.ts`, `game-portfolio/games/28-saffron-shift/src/main.ts`, `game-portfolio/games/28-saffron-shift/src/sim/kernel.ts`.

## Implementation and presentation from source

TypeScript/Vite with action-driven DOM rendering. Each ticket and job is explicit state. The rules compare integer beats and station occupancy, so rendering speed does not advance a dish. The app directs clicks to the practice or career host, persists the versioned active career and optional checkpoint, and replaces the rendered shell after actions. Native station buttons and a scrollable ticket rail supply input. `game-portfolio/games/28-saffron-shift/src/rules.ts`, `game-portfolio/games/28-saffron-shift/src/session.ts`, `game-portfolio/games/28-saffron-shift/src/sim/kernel.ts`, `game-portfolio/games/28-saffron-shift/src/main.ts`.

Compact illustrated tickets sit above tall grill, oven and pot columns. Twelve food glyphs and three appliances are inline SVG functions. CSS changes rims, pulses a suggested action and animates a hand and score bonus. Deadline, remaining cook time, dirty state and ready status are visual HUD states in a fixed counter view. Dark enamel, amber and red carry most lighting cues. Triangle-wave backing and separate start, wait, clean, serve-chain and failure cues are generated locally. `game-portfolio/games/28-saffron-shift/src/art.ts`, `game-portfolio/games/28-saffron-shift/src/style.css`, `game-portfolio/games/28-saffron-shift/src/main.ts`, `game-portfolio/games/28-saffron-shift/src/platform.ts`.

## Runtime observation

Starting the indicated oven job advanced the training host from beat zero to one in both browsers. Chromium reported “Fired zaatar parcels.” The grill and oven each displayed a dish with two beats of cooking and the pot remained idle. The opening covered two simultaneous jobs in the training shift. Chromium and WebKit each reopened the game document from its scoped service worker offline. The opening interaction follows `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment

Ticket urgency, appliance timing and the global Serve control occupy different parts of the screen. The compact food art is shared by the ticket and its station but can be much smaller than the unused station space. The shell rebuild can lose the ticket rail’s scroll or focus as a new order arrives. The number of tickets is bounded, so animation continuity and selection clarity are greater concerns than raw draw throughput. `game-portfolio/games/28-saffron-shift/src/main.ts`, `game-portfolio/games/28-saffron-shift/src/style.css`.

## Technology decision

**Refactor within the existing stack · Medium.** Keep the turn scheduler, practice isolation and loadout snapshots. Preserve order and station elements across beats so the eye can follow a dish to service. React is a plausible UI profile, but reconciliation can also be localized within this small static interface. Rewriting handlers and revalidating daily credit would cost more than the immediate benefit. No server clock or background simulation is required.

**Static footprint.** The built game contains 12 files totaling 84.1 KiB. Its application JavaScript accounts for 45.3 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
