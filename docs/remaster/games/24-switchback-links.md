# Switchback Links

**Registered ID** `24-switchback-links`. Precision miniature golf viewed from directly above a single portrait hole.

**Source and entry** `game-portfolio/games/24-switchback-links/index.html` loads `game-portfolio/games/24-switchback-links/src/main.ts`. The arcade serves this game at `/games/switchback-links/`.

## Gameplay baseline from source

Select a club. Start within 40 logical units of the ball, drag to aim, then release to shoot opposite the pull. Drags shorter than eight units cancel. A preview runs the same tick rules as the shot. Each stroke starts from the actual resting lie. Friction, side banks, moving bars and wind alter velocity. Water loses a ball unless Skip covers that continuous crossing. The cup captures within 11 units at speed ≤2.1. Water or reaching par + 4 without holing requires a retry. `game-portfolio/games/24-switchback-links/src/main.ts`, `game-portfolio/games/24-switchback-links/src/rules.ts`, `game-portfolio/games/24-switchback-links/src/sim/kernel.ts`.

Career has 48 holes in six terrain families, with alternate tees and separate records. Draw, Punch and Bank start unlocked. Skip, Brake and Windcut trade power, drag or wind response, are bought with medal tokens, and occupy a bag of three different clubs. Only improvements pay the medal difference. The UTC daily totals six standard-tee holes with the starter bag. `game-portfolio/games/24-switchback-links/src/rules.ts`, `game-portfolio/games/24-switchback-links/src/session.ts`, `game-portfolio/games/24-switchback-links/src/sim/kernel.ts`, `game-portfolio/games/24-switchback-links/src/main.ts`.

## Implementation and presentation from source

TypeScript/Vite, custom collision arithmetic and a 60 Hz fixed step under RAF. An idle RAF handles the display separately from ball motion. The logical course is 320 × 430 with a fixed 2× backing store. Pointer coordinates map from its CSS bounds. The kernel handles shots and step events, while the validated local session holds lie, velocities, timing, tee, locked-in bag and scores. `game-portfolio/games/24-switchback-links/src/main.ts`, `game-portfolio/games/24-switchback-links/src/rules.ts`, `game-portfolio/games/24-switchback-links/src/session.ts`, `game-portfolio/games/24-switchback-links/src/sim/kernel.ts`.

The cream scorecard frames a static overhead green. Canvas paths draw striped turf, the flag, hazard zones, trail, prediction and the raised ball. An SVG clubhouse illustration and system text accompany the hole/stroke/lie/wind indicators. There are no external course models, textures or dynamic lights. Synthesized strike, bounce, splash and cup sounds distinguish outcomes, alongside switchable music. CSS maintains the course aspect ratio. `game-portfolio/games/24-switchback-links/src/main.ts`, `game-portfolio/games/24-switchback-links/src/style.css`, `game-portfolio/games/24-switchback-links/src/platform.ts`.

## Runtime observation

The opening drag registered one stroke in both browsers. The HUD changed to Rolling and showed 1/6 strokes on a par-two hole. Striped turf covered most of the view, with a small ball and flag above the club selector. The capture covers launch and travel before the ball settled. Chromium and WebKit each reopened the game document from its scoped service worker offline. The opening interaction follows `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment

The same flat rectangle represents the physical course across terrain families. A rail or hazard must read from its drawn boundary because that determines the shot. A nearly horizontal drag near a screen edge has less available travel. The idle animation still repaints the course even when the ball rests. These are more relevant to feel and battery cost than adding a scene graph. `game-portfolio/games/24-switchback-links/src/main.ts`, `game-portfolio/games/24-switchback-links/src/rules.ts`.

## Technology decision

**Retain and improve the existing stack · Medium.** The planner, preview and live ball share friction and capture rules. Canvas can improve surface edges and lie feedback without changing those trajectories. A Phaser physics migration would invalidate shot plans and alter medal difficulty. Preserve normalized touch distances, saved in-flight motion and the small static deployment.

**Static footprint.** The built game contains 12 files totaling 80.1 KiB. Its application JavaScript accounts for 45.8 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
