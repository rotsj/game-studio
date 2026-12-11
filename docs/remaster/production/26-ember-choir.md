# Ember Choir

**Production specification** · `26-ember-choir` · `/games/ember-choir/`

[Gameplay assessment](../games/26-ember-choir.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve the 6×7 indices, holes, orthogonal single-hue chains through wilds, no repeated cell, selection/backtrack/undo and explicit Commit. A two-cell chain is legal, while armor, rescue and boss require at least three for damage or release. Keep all seeded refills, layers/HP, pressure 12, turn limits and resonance surge at three. Keep 72 verses/six objective families, crowns, four relics/three slots, four-verse UTC Daily Refrain and Endless Vigil.

## 2. Target player experience

Tracing should feel like bringing voices into tune one at a time. At the end of a phrase the player should recognize which glass panels broke, which lost a layer and which simply refilled, without having to reconstruct the board from memory.

## 3. Artistic direction

A window at the eastern end of a cinder-dark nave. Lead came separates pieces and silhouettes survive the passage from dark to transmitted light. Keep the actual pink, lime and gold voice identities. Give pink a flame tongue, lime a split leaf, gold a bell roof and wild a four-point star. Specialist attributes live on a distinct outer mount. Light a rescued figure from behind, notch armor per layer and put a crown aperture on the boss. Dull stone margins (#171219), blackened lead (#261e29) and chalk lettering (#f7f0e6) make the changing voices prominent. Use a humanist book serif for verse titles and plain bold digits on the glass.

## 4. Target technology and justification

Retain semantic DOM buttons for all cells, SVG for path/status and a small shared atlas for character glasswork. Replace full-grid transitions with persistent cells keyed by index and a temporary, noninteractive layer for outgoing art. The puzzle has 42 named locations and a single path. Pixi or Phaser would add a second hit-test and focus model without improving the transmitted-light effect, which can be painted.

## 5. Screen composition and interface

At 390×844, an objective crest, turn balance, pressure and resonance sit above the lit window, with three relic positions on one row. Give the 6×7 window about 360×420 px and reserve a 64 px action dock for Backtrack/Commit. Place chain length at the last exposed cell and repeat it in the dock. At 320×640, use a 288×336 board (48 px pitch) and a single-line relic strip. Desktop keeps the window centered, with relic descriptions at its side. Frame selection as turning to a new window, and results as a verse inscription.

## 6. Asset inventory and production

| Delivery | Required variants and integration | Production source and runtime target |
| --- | --- | --- |
| Voices | Four hue silhouettes with flat/resting, selected and 4-frame sung states. At 24 px, each has a different outer contour and internal cut. | Generate full-size SVG cartoons with separated opacity and lead layers into 96/144 px transparent cells, ≤1024² WebP atlas and JSON index. |
| Objective mounts | Seal, armor, rescue cage, ember, changing boss and switch, layered overlays and numeral cradle. Preserve hue beneath every objective. Empty/blocked cells have an unlit recess. | Author original vector leading with 4-layer damage marks and any extra HP drawn as live digits. Deliver SVG at 48 units and a 512 px glass-grain sheet. |
| Nave and relics | Six window tracery borders and distant choir-loft panels, 4 carved relics, 3 resonance pips, crown/pressure/turn symbols, title rose window. | Paint charcoal and glass planes in 768×1024 WebP, ornaments on an alpha atlas, original 24/48-unit SVG symbols. Typeset live in Georgia and system sans. |
| Light and breaks | Five-frame transmitted-light sweep, glaze opening and chipped came for damage. Two 64 px flecks per removed cell maximum. | Hand-animate an alpha sheet ≤512², composite inside each tile. Derive chain geometry directly from path indices. |
| Voices and air | Four short synthesized vowel timbres with ascending pitch sets, two backtrack clicks, armor knock, cage release, glass ring, surge, muted failure. Short chapel room loop. | Use local formant synthesis. Render dry 48 kHz mono masters and local AAC playback banks. |
| Music | Original 60–80 s quiet organ ostinato with choir-like formant responses for six verse families, a separate surge chord and final cadence. | Generate looped stereo 128 kb/s AAC offline from local additive-organ and formant-synthesis recipes. Keep the motif beneath selections, allow music and effects to be silenced independently. |

## 7. Animation and audiovisual feedback

| Trigger | Response and sequence |
| --- | --- |
| Trace / tap / rejected neighbor | Light the cut face within a frame of selection and connect accepted centers with a pale lead strip. On invalid color, non-neighbor or blocked cell, retain the previous path. One voice per accepted extension. |
| Backtrack / undo / lift | Remove the affected segment immediately, lower its tone and refresh Commit count. Releasing a drag ends tracking. Commit is a separate action. A one-cell path spends no turn. |
| Commit / damage / refill | Commit snapshots the path and updates counters at once. Ripple the selected glass for 80 ms, show a retained damaged layer or released figure, then fade in exactly the returned value at each changed index over 120 ms. Show surviving pieces settling down the valid positions of their original column. Keep authored holes fixed. |
| Boss, switch, pressure, surge | Change boss hue when actual HP changes. Mark switch or glowing ember removal only on gain. Add or subtract pressure and turn credit from results. At three resonance show a labeled +1 turn and play one chord. |
| Win, loss, pause, relics | At terminal state display crowns/best or the specific exhausted resource. A failed Vigil clears its streak. Equip a relic with a 90 ms lead clasp and immediately show occupied slots. Reduce motion to still path, numeric changes and a high-contrast frame. |

Reduced motion uses a still endpoint marker and numbered path length. On commit show the resulting board immediately with a short outline at changed indices. Keep a focused cell addressable after refill.

## 8. Technical implementation boundaries

Work in `game-portfolio/games/26-ember-choir/`. `src/rules.ts` owns validChain/resolve/topology, `src/session.ts` owns mode-specific state and `src/sim/kernel.ts` dispatches selection and commit. Adapt `src/main.ts` view updates, respecting the different tap and trace paths. Persist the pending path, date, snapshot and RNG state under `ember-choir-save` and `ember-choir-kernel-v1`. coalesced writes must flush before pause/background. The resolver compacts each column bottom-up through its original non-hole positions and then refills it. Animate that mapping. Interpolate no cross-column motion.

## 9. Performance and offline requirements

First play ≤3 MiB, installed scope ≤16 MiB, resident textures ≤34 MiB, ≤108 emitted files. Target 60 Hz with p95 ≤18 ms during a rapid trace and full refill. Rasterize the active window once and load only the visible border/voice banks into memory. After the complete scoped install, open a boss verse and resume a partially traced Daily offline.

## 10. Acceptance criteria

- Commit a two-cell path over armor, then a qualifying three-cell path over equivalent armor. Compare layer count, turns and refill with rules and determinism fixtures. Exercise wild bridging, undo, boss hue change and a three-resonance surge.
- From the same saved pending path and seed, compare all 42 returned cells, objective totals and next unlocked verse. Reopen after a date rollover and retain the saved Daily identity.
- On a muted 320 px screen in grayscale, identify hue, mount, selected path and remaining HP on the same tile. With reduced motion all four remain visible. Inspect all six families and validate the existing policy/play cases.

## 11. Known risks and outstanding dependencies

Generate window cartoons from layered SVG lead, glass, opacity and damage-mask primitives, and synthesize the four vowel timbres, organ responses and room bed with local additive/formant synthesis. Animated glass can look like a second selection. Approve still and moving samples beside a live path before authoring all mounts.
