# Countercurrent — art direction

Countercurrent is an original river-racing print: deep verdigris water cut through charcoal stone, chalk foam, and a single vermilion hydrofoil. The cover, installation icon, race scene and interface all use that limited ink palette: `#123b36`, `#f06442`, and `#f2efdb`.

The primary race view is a custom Canvas illustration, not a generic dashboard or borrowed racing scene. Its receding rock walls, moving water seams, distinct fast and safe fork gates, shadowed foil and chalk wake make the course readable before a player reads a label. The next gate pulses; a held rudder draws the intended projected line and lifts the foil. SVG cover art carries the same shapes to the title screen and app icon.

The pace comes from quiet physical feedback: gate and hull signals, a rising combo tone, brief motion, and an optional reduced-motion setting. The helm lifts immediately on contact and tilts toward the finger; the steering trace follows actual momentum. Compact combo callouts sit above the approaching gates. Shape, position and labels support color cues. Safe-area insets preserve the helm and race status on an installed iPhone PWA.

Rendering remains local and self-contained. Canvas is the primary renderer, uses a capped device pixel ratio, and requires no WebGL or runtime rendering dependency. Physics, rendering and audio suspend while paused or hidden.
