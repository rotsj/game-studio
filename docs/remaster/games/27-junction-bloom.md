# Junction Bloom

**Registered ID** `27-junction-bloom`. Turn-based route and timetable puzzle seen as a directed transit map.

**Source and entry** `game-portfolio/games/27-junction-bloom/index.html` loads `game-portfolio/games/27-junction-bloom/src/main.ts`. The arcade serves this game at `/games/junction-bloom/`.

## Gameplay baseline from source

Tap the indicated destination or Step to traverse the outgoing rail. Switch the points at the current junction for free, or Wait one beat to let freight pass. A held press previews the path and hazard. Release within the control commits it, leaving/canceling spends nothing. Required stops change by timetable. Red must precede Ivory on ordered routes, Seed loads freight for Depot, Bell opens the bridge for five beats, and the return line carries the stamp. Hitting freight, breaking a rule, missing stops at the terminal or exhausting the budget loses the service. `game-portfolio/games/27-junction-bloom/src/rules.ts`, `game-portfolio/games/27-junction-bloom/src/main.ts`.

First visits build a 10 × chain payout. Revisits and waits break it. Optional stops pay a one-time 30 and an on-time finish pays 25 per unused beat. Forty-eight timetables vary directed edges, freight phases, goals and slack across six families. Career keeps stamps, best beats and scores. The four-service UTC daily records total beats with its original date, while Endless tracks consecutive services. Older v2 boards can acquire missing scoring fields. `game-portfolio/games/27-junction-bloom/src/rules.ts`, `game-portfolio/games/27-junction-bloom/src/session.ts`, `game-portfolio/games/27-junction-bloom/src/sim/kernel.ts`, `game-portfolio/games/27-junction-bloom/src/main.ts`.

## Implementation and presentation from source

TypeScript/Vite, DOM and SVG. The train moves on rule events and freight advances in beats. Edge lookup and node tests determine collision and arrival. Nullbound processes moves and graph logic. The shell maintains the selected service, progress and optional checkpoint in local storage. RAF animates the settlement count. The diagram is regenerated on press previews and after commands. `game-portfolio/games/27-junction-bloom/src/main.ts`, `game-portfolio/games/27-junction-bloom/src/rules.ts`, `game-portfolio/games/27-junction-bloom/src/sim/kernel.ts`, `game-portfolio/games/27-junction-bloom/src/session.ts`.

A fixed 400 × 450 SVG diagram fits a CSS viewport-height layout. Black rail, blue active route, map symbols, next-freight strip, flip-clock slack and held-move preview convey the timetable. Flow dashes, a ghost hand, destination pulse and score cascade provide motion without a moving camera or lit scene. Generated connection tones step upward with the chain. Toggle, wait and loss have distinct tones alongside the music loop. `game-portfolio/games/27-junction-bloom/src/main.ts`, `game-portfolio/games/27-junction-bloom/src/style.css`, `game-portfolio/games/27-junction-bloom/src/platform.ts`.

## Runtime observation

The first dispatch advanced the timetable one beat in both browsers. The HUD reported arrival at A, a ×1 chain and score 10. The map highlighted the track from Start while the separate freight strip showed the upcoming beats. This was the first connection of the service. Chromium and WebKit each reopened the game document from its scoped service worker offline. The opening interaction follows `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment

The map shows almost the entire network even on the first simple service. Tiny station names and overlapping branches demand close reading while the hazard clock and objective strip are elsewhere. Replacing the SVG on press creates an input/focus boundary during the gesture, mitigated by capture on its persistent root. Full-path usability on a small physical screen remains unverified. `game-portfolio/games/27-junction-bloom/src/main.ts`, `game-portfolio/games/27-junction-bloom/src/style.css`.

## Technology decision

**Retain and improve the existing stack · Medium.** SVG is a good match for crisp directed rails, scalable text and press previews. Phaser or a 3D camera would add coordinate and label work without changing timetable clarity. Preserve edge choice, beat phase, keyboard click handling and legacy scores. There is no renderer service or remote content requirement.

**Static footprint.** The built game contains 12 files totaling 290.6 KiB. Its application JavaScript accounts for 43.0 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
