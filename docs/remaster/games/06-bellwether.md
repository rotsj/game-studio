# Bellwether

## Identity and baseline

- **Registered ID and entry** `06-bellwether`, `game-portfolio/games/06-bellwether`, `game-portfolio/games/06-bellwether/index.html` → `game-portfolio/games/06-bellwether/src/main.ts`.
- **Genre and perspective** Rhythm-memory game with a kinetic score and three bottom bell pads.
- **Loop and controls** Watch/listen to a phrase then reproduce taps, chords and holds. Independent timestamp judgment grades timing, six misses end normal play, practice removes failure, and latency calibration adjusts input (`game-portfolio/games/06-bellwether/GAME-DESIGN.md`, `game-portfolio/games/06-bellwether/src/sim/rules.ts`). Multi-pointer pad handling supports chords in `game-portfolio/games/06-bellwether/src/main.ts`.
- **Progression and persistence** Thirty deterministic phrase patterns are produced by `phrase(i)` across six rhythm families, with adaptive rounds, accuracy medals, best scores, a daily seeded phrase and unlocks. Practice bypasses the six-mistake terminal failure. Validated v4 state migrates records/preferences and stores local continuation.

## Implementation and presentation

TypeScript 7, Vite 8, DOM/SVG and Canvas 2D are active. `@nullbound/core` actively provides the `EngineHost` around start, advance, press and release transitions in `game-portfolio/games/06-bellwether/src/sim/host.ts`. `requestAnimationFrame` drives scan-line timing and the canvas score. Audio is procedural Web Audio in platform support, with no music files. Production service-worker and PWA assets are present.

The presentation uses animated score cues, three large tactile pads, SVG branding/ghost hand and visual equivalents for musical data. It deliberately offers sound-off learning. Its generated tonal feedback and vector motion are concise, though the lack of authored instrument samples or richer stage visuals limits audiovisual character.

The animation loop bounds elapsed time to 1–100 ms per frame and caps canvas DPR at two. Timing windows determine judgement in place of collision physics. Bell trails and pad rings show when to act from a fixed stage view. A player relying on those visuals needs to distinguish an attack from a sustained hold during the same return phrase. `game-portfolio/games/06-bellwether/src/main.ts`, `game-portfolio/games/06-bellwether/src/sim/rules.ts`.

## Runtime observation

Pressing Low during the count-in produced READY at zero score. The fixed stage showed the three bell pads below the moving score. A separate muted Chromium run used the virtual clock to play three scored return phrases, unlock the next song and lose by missing its notes. Physical device latency remains unmeasured. `game-portfolio/games/06-bellwether/tests/gameplay.spec.ts`. The opening action registered in Chromium and WebKit. Each reopened the game document from its scoped service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Quality assessment and recommendation

**Assessment.** Timing is separated into a deterministic host and multi-touch is deliberately implemented. Latency is inherently device/browser sensitive despite calibration, and rendering/audio coordination needs real-device measurement. The compact Canvas/DOM score is appropriate for the current mechanic.

**Recommendation** Retain and improve the existing TypeScript/Vite Canvas/DOM implementation. Phaser would not improve timestamp correctness or the three-control interface. **Relative complexity** Medium. **Migration risks** calibrated timing, chord/hold judgment and saved records. For a physical check, the critical measurement is time from multi-touch to the visible and audible return cue on an actual device.

**Evidence paths** `game-portfolio/games/06-bellwether/GAME-DESIGN.md`, `game-portfolio/games/06-bellwether/src/main.ts`, `game-portfolio/games/06-bellwether/src/game.ts`, `game-portfolio/games/06-bellwether/src/sim/host.ts`, `game-portfolio/games/06-bellwether/src/sim/rules.ts`, `game-portfolio/games/06-bellwether/src/platform.ts`, `game-portfolio/games/06-bellwether/package.json`.

**Static footprint.** The built game contains 12 files totaling 89.4 KiB. Its application JavaScript accounts for 43.6 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
