# Brine & Brass

**Registered ID** `22-brine-and-brass`. Vertical fishing and risk-management game with a depth-following side view.

**Source and entry** `game-portfolio/games/22-brine-and-brass/index.html` loads `game-portfolio/games/22-brine-and-brass/src/main.ts`. The arcade serves this game at `/games/brine-and-brass/`.

## Gameplay baseline from source

Drag the hook horizontally through the water column. The opening sea holds still until a completed gesture. During descent, moving specimens must pass within reach and fit the cargo hold. Currents displace the line and coral damages it. Consecutive catches raise value up to 3×. A miss, strike or overheat breaks the chain. Turn early or at maximum depth, hold the winch for faster ascent, and release it to cool. A damaged specimen is worth 45% of its earned value. Losing hull forfeits the unbanked haul. `game-portfolio/games/22-brine-and-brass/src/main.ts`, `game-portfolio/games/22-brine-and-brass/src/sim/rules.ts`.

Bank a landing once or risk the existing cargo on a deeper dive with less hull and greater heat. Cool returns with real cargo earn a safety bonus. Six regions change force or visibility, with 36 species, 48 tag/salvage/rescue/survey warrants and 18 hook, line and lantern sidegrades. Two distinct completed warrants unlock the next region. Survey, a UTC-seeded standard-rig daily and endless are offered. Cancellation during the guided preview spends nothing. Arrow keys steer and Space/Enter operate the winch. `game-portfolio/games/22-brine-and-brass/src/sim/rules.ts`, `game-portfolio/games/22-brine-and-brass/src/sim/kernel.ts`, `game-portfolio/games/22-brine-and-brass/src/main.ts`.

## Implementation and presentation from source

TypeScript/Vite and custom Canvas 2D. RAF accumulates 100 ms rule steps while painting at display frequency. Capture, drift, depth, coral and tension are numerical rules, with no external physics solver. Nullbound handles steer, step, bank and redive. Restore compares a checkpoint with the validated v2 progress and imports the saved fish positions if needed. Blur/background pauses and saves the dive. `game-portfolio/games/22-brine-and-brass/src/sim/kernel.ts`, `game-portfolio/games/22-brine-and-brass/src/main.ts`, `game-portfolio/games/22-brine-and-brass/src/platform.ts`.

A radial blue sonar field holds the hook near mid-frame while depth ticks, rock silhouettes, particles and visible species pass by. A projected radius previews a catch. Six hand-coded specimen shapes share a palette, and the HUD exposes hull, depth, cargo, warrant, chain and winch tension. The canvas follows its CSS bounds with DPR capped at two. A repeating sine phrase and rising catch notes provide audio. Scenery, illumination and the bathysphere are paths and gradients. `game-portfolio/games/22-brine-and-brass/src/art.ts`, `game-portfolio/games/22-brine-and-brass/src/main.ts`, `game-portfolio/games/22-brine-and-brass/src/style.css`, `game-portfolio/games/22-brine-and-brass/src/platform.ts`.

## Runtime observation

Completing the opening drag moved the hook’s normalized horizontal position from 0.50 to 0.62 in both browsers. The ring and specimen silhouettes were visible in the sonar field. The HUD still showed 100% hull and empty cargo, with the winch below the field. This covers steering before the first catch. Chromium and WebKit each reopened the game document from its scoped service worker offline. The opening interaction follows `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment

A gesture can look smooth even when fish and the hook advance on 100 ms steps. The render path rebuilds combo pips and pedal markup while repeatedly painting gradients and geometry. Six silhouettes carry 36 species, making the ledger and labels important for identification. The hook preview is more informative than the sparse depth background about actual collision reach. Frame pacing, heat legibility at maximum cargo and physical winch comfort need longer device play. `game-portfolio/games/22-brine-and-brass/src/main.ts`, `game-portfolio/games/22-brine-and-brass/src/art.ts`.

## Technology decision

**Refactor within the existing stack · High.** The existing sonar projection and capture rules make Canvas a good fit. Separating HUD changes from frame painting would leave room for better motion between samples. Phaser’s sprite tools offer limited leverage over the current depth-relative geometry. Preserve each catch’s stored value, old v2 positions, the once-only bank and the relative-path offline cache.

**Static footprint.** The built game contains 12 files totaling 131.7 KiB. Its application JavaScript accounts for 49.8 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
