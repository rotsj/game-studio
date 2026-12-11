# Redline Descent

**Browser entry** `game-portfolio/games/11-redline-descent/index.html` → `game-portfolio/games/11-redline-descent/src/main.ts`.

## Identity and baseline

`11-redline-descent` is a portrait, vertical drill-shaft action roguelike. `game-portfolio/games/11-redline-descent/src/main.ts` is the entry point and drives a rig down thirty sectors in six strata. The player steers with the left pad and fires with the right, using recoil to brake, kill drones and choose shelf landings. Landing reloads, banks cargo and resets the airborne combo. Hull damage loses both cargo and combo. Campaign, deterministic UTC daily and endless modes share the rules. Safe chambers draft a weapon or perk and offer repair, hull, or weapon services. Three suits, twelve weapons and 24 modules form the progression baseline. Sources include `game-portfolio/games/11-redline-descent/src/main.ts`, `game-portfolio/games/11-redline-descent/GAME-DESIGN.md`.

## Implementation and presentation

TypeScript/Vite supplies hand-built DOM UI plus a DPR-scaled Canvas 2D shaft renderer in `game-portfolio/games/11-redline-descent/src/art.ts`. `game-portfolio/games/11-redline-descent/src/main.ts` runs a `requestAnimationFrame` frame loop and pointer-captured touch controls with keyboard support. Physics, collision and state are bespoke in `game-portfolio/games/11-redline-descent/src/game.ts`. The declared Phaser 4.2.1 dependency is not imported by source. Platform code uses localStorage, generated Web Audio tones and production-only service-worker registration in `game-portfolio/games/11-redline-descent/src/platform.ts`. The visual direction is a five-colour CRT rig system rendered procedurally, with DOM gauges, ghost-hand first-move cue, impact frames and a chain readout. It has no external sprite, music, or texture asset pipeline. Responsive sizing follows the canvas client rectangle and device-pixel ratio. Sources include `game-portfolio/games/11-redline-descent/src/art.ts`, `game-portfolio/games/11-redline-descent/src/game.ts`, `game-portfolio/games/11-redline-descent/src/main.ts`, `game-portfolio/games/11-redline-descent/src/platform.ts`, `game-portfolio/games/11-redline-descent/package.json`.

The simulation advances every 120 ms while a separate animation-frame loop paints the shaft. Firing can immediately dispatch a step. Reaching zero hull loses the run. A guardian left alive blocks the exit, even with sufficient depth. The scroll follows the descending rig. Its triangle-wave backing, muzzle flashes, lift in the rig and chain readout communicate one shot in different ways. Small shelf and enemy markers share a narrow central lane. Timing presentation changes against the wrong clock could make a landing or hit appear early. `game-portfolio/games/11-redline-descent/src/main.ts`, `game-portfolio/games/11-redline-descent/src/art.ts`, `game-portfolio/games/11-redline-descent/src/game.ts`.

## Runtime observation

Firing the opening shot changed the saved kill count from zero to one. The rig was still near the top of the dark shaft. Hull and ammo were visible above its lane and the yellow Fire/Brake control below. This opening action registered in Chromium and WebKit, and both served the game document from its service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Assessment and decision

The continuous custom loop, canvas drawings and tone synthesis provide an immediately readable mobile prototype, though the sparse procedural visuals, single canvas layer and limited animation vocabulary constrain material, lighting, enemy motion and audiovisual identity. Per-frame drawing and hand-maintained collision logic are the main scaling and maintainability risks. Retain and improve the existing TypeScript/Vite/Canvas implementation. Phaser would not be a justified migration because it is unused and the existing one-screen renderer maps directly to the game. Complexity is **Medium** relative to this portfolio. The required work is presentation-focused without changing the recoil, landing, cargo or campaign rules.

**Static footprint.** The built game contains 12 files totaling 73.8 KiB. Its application JavaScript accounts for 46.1 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
