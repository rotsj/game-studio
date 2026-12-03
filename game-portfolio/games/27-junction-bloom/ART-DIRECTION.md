# Junction Bloom — Swiss Rail

The game follows the Vignelli Subway Transit Map assignment in the repository's `THEME_MANIFEST.md`.

| Token | Hex |
| --- | --- |
| Background | `#fafaf7` |
| Surface | `#ecece6` |
| Primary ink | `#121212` |
| Express accent | `#0066cc` |
| Signal alert | `#ee352e` |

Helvetica Neue / Arial carries the signage. `ui-monospace` carries beat clocks and timetable data. Station nodes and route controls use `999px` circles/pills; timetable and result rules use square corners. The structural rule is `2px solid #121212`; there are no drop shadows or gradients. SVG strokes, icons, app metadata and storage notices use the same palette. Rasterization adds normal edge antialiasing, not additional authored colors.

The top split-flap timetable pairs required stops with the beat countdown. A full-width SVG transit graph sits above the bottom active-junction switch and Wait / Step controls. Required stations have a blue ring and a stop symbol; freight uses a red cross, so meaning is not carried by color alone. Optional stations display their +30 reward.

The title is an original transit poster: a large wordmark, looping express line, station roundels and a vector train. There are no external images, emoji game assets or downloaded fonts. The first valid destination has an animated dashed rail, a pulsing station ring and an original ghost-hand path. The cue disappears on the first gameplay press. Reduced motion retains the static affordances.

Every button responds on pointerdown. Holding Step previews the arrival and score or hazard, holding the switch previews its route, and moving off a control cancels. Release commits once. Station targets and controls are at least 48 CSS pixels. Safe-area insets protect both the timetable and thumb controls.
