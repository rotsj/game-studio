# Redline Descent — art direction

## Endesga 32 Industrial Hazard / CRT Rig

The visual system uses exactly five colours: Carbon black `#12131a` (background), Gunmetal steel `#1f222e` (surfaces), Chalk white `#f2f5f7` (primary ink), Hazard amber `#feae34` (active and selectable states), and Redline crimson `#e43b44` (damage, threats and limits). Nothing outside this LUT is used for the game UI or shaft artwork; opacity is the only permitted variation.

All panels use zero-radius, 45-degree chamfered `clip-path` corners. An active control has a `2px solid #feae34` frame. There are no soft shadows: hierarchy comes from hard planes, amber brackets, density and motion. Display language is bold condensed uppercase `ui-monospace`; readable secondary copy uses heavy `system-ui`.

The shaft stays uninterrupted through the centre. Vertical Hull/Ammo pips lock to the left edge; Depth/Combo telemetry locks to the right. Bottom controls split into a left-thumb steering pad and right-thumb fire/brake pad, preserving the next landing and danger field.

Shaft art is native Canvas with custom SVG interface marks. The previous Phaser primitive renderer was replaced by this direct canvas path so draw order, CRT scan marks and touch affordances remain deliberate and offline. There are no external images, fonts, audio files or asset CDNs.
