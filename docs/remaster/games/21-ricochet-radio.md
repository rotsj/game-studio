# Ricochet Radio

**Registered ID** `21-ricochet-radio`. Action pinball seen straight onto a portrait radio cabinet.

**Source and entry** `game-portfolio/games/21-ricochet-radio/index.html` loads `game-portfolio/games/21-ricochet-radio/src/main.ts`. The arcade serves this game at `/games/ricochet-radio/`.

## Gameplay baseline from source

Aim by dragging the middle of the table and releasing, or press Launch. The field’s left and right sides and two dedicated buttons fire flipper impulses. A ball below the drain costs one of three lives, clears the live streak and returns to a launch position. Tuning a station requires its numbered relay phrase, a score threshold and its family condition. Correct hits in sequence build a clean-chain bonus. Sensor contact has a 30-tick per-carrier cooldown. `game-portfolio/games/21-ricochet-radio/src/main.ts`, `game-portfolio/games/21-ricochet-radio/src/rules.ts`, `game-portfolio/games/21-ricochet-radio/src/sim/rules.ts`.

The 42 campaign stations form six groups of seven on four physical layouts. Later families add two gate keys, a moving storm lens, a decaying echo, an amber/teal scoring fork and a two-ball contribution requirement. Campaign wins unlock the next station. Every fourth successful broadcast can award a circuit affecting flip, launch, echo or storm. Daily selects a UTC-seeded station with circuits disabled. Open Channel continues successive stations and records the longest chain. `game-portfolio/games/21-ricochet-radio/src/sim/rules.ts`, `game-portfolio/games/21-ricochet-radio/src/sim/kernel.ts`.

## Implementation and presentation from source

TypeScript/Vite, Canvas 2D and Matter.js 0.20.0. Walls are rigid bodies, numbered relays use distance tests after integration, and the flippers apply velocity to eligible balls. RAF accumulates 60 Hz ticks with three Matter substeps per tick. The Nullbound host consumes observations including a body snapshot, scores them and sends the gate state back to the table. The regular local save, kernel checkpoint, velocities, angular state and cooldowns matter to resume. `game-portfolio/games/21-ricochet-radio/package.json`, `game-portfolio/games/21-ricochet-radio/src/main.ts`, `game-portfolio/games/21-ricochet-radio/src/rules.ts`, `game-portfolio/games/21-ricochet-radio/src/sim/kernel.ts`.

A fixed 360 × 570 table is drawn into a 720 × 1140 backing store and fitted by CSS. Speaker holes, tuning arcs, a pulsing numbered target, flipper motion and rising score labels are drawn in code. The dial, target sequence, remaining lives and launch power surround the field. There is no moving camera or model loader. A small triangle-wave music phrase and synthesized flip/relay cues run after a gesture. `game-portfolio/games/21-ricochet-radio/src/main.ts`, `game-portfolio/games/21-ricochet-radio/src/style.css`, `game-portfolio/games/21-ricochet-radio/src/platform.ts`.

## Runtime observation

The Launch control sent the ball upward on the first Cinder station in both browsers. The cabinet kept the numbered 1–3–5 relay sequence and 1,050-point target visible above the large flipper controls. The capture ended before a relay was scored. Chromium and WebKit each reopened the game document from its scoped service worker offline. The opening interaction follows `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment

The flippers look hinged but the physics applies impulses within a region. Their visible tips are therefore an imperfect guide to contact. The button path handles both pointer-down and click, each capable of invoking a flip. The frame loop takes snapshots at simulation frequency and updates several DOM indicators at render frequency. These are candidate sources of inconsistent feel or frame cost. Sustained multiball frame time was not measured. `game-portfolio/games/21-ricochet-radio/src/rules.ts`, `game-portfolio/games/21-ricochet-radio/src/main.ts`.

## Technology decision

**Refactor within the existing stack · High.** Keep Matter contacts, Canvas and the observation-to-score contract. Isolate cabinet rendering and the flipper event path before polishing impact timing. Phaser could organize a scene, but translating collision shapes, velocity boosts, restoration and scoring introduces more parity work than the cabinet art requires. The current static bundle and logical-coordinate touch mapping fit the scoped PWA.

**Static footprint.** The built game contains 12 files totaling 165.4 KiB. Its application JavaScript accounts for 126.0 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
