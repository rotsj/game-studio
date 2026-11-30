# Cairnfall — game design

24 authored physics trials; five objective families; four physical stone shapes; finite supplies, varied platforms and wind.

Aim, tilt and drop actual Matter bodies. Build stable stacks, offset columns, bridges over a gap, clear doorways or tilted structures. Stones must settle for two seconds and satisfy the actual geometric objective.

## Progression and decisions

A span must bridge two separated supports; a shelter must leave its doorway clear; an offset tower must stay on its specified side; a leaning structure must actually tilt while stable. Slabs, pillars, wedges and keystones have different collision shapes. Platform layout, shape sequence and wind combine across the twenty-four trials.

## Touch flow

Drag horizontally to aim and vertically to tilt, then release. Aim/level/drop controls provide an alternative. The ghost matches the next body’s actual geometry, and colored guides show the physical objective. Menu, introduction, play, pause, settings, retry and saved continuation remain independently usable.

## Persistence

v4 trials retain valid unlocks and medals from earlier saves, resetting incompatible active geometry. Separate audio preferences are retained. Body position, angle and velocities support restoration. Storage failures keep the in-memory session playable.

## Observed depth

Nominal player-input plans physically complete all 24 trials. The old centered-drop policy completes 4/24. Perturbing every planned x coordinate by −2 or +2 pixels yields 43/48 successful runs, with five unfinished plans concentrated in trials 6, 9 and 21. Touch-browser play completes trials 1, 3, 4, 5, 7, 12, 19 and 24. A real-time bridge run and an off-plinth failure also pass in both browsers. [Full policy data](evidence/depth-physics.json).

These are model comparisons and browser playthroughs. They establish changed decisions and working progression, not a human study of entertainment value or session length.
