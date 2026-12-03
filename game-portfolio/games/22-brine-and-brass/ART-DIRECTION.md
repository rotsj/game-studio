# Abyssal Bathysphere & Copper Pressure Gauge

The source of truth is the game 22 entry in the root `THEME_MANIFEST.md`. The entire interface, Canvas sea, SVG bathysphere and installed icons use exactly these five source pigments:

| Role | Hex |
| --- | --- |
| Background | `#071622` |
| Hull surface | `#0f273a` |
| Seafoam ink | `#e2eef4` |
| Naval brass | `#e09f3e` |
| Thermal alert | `#ff4d4d` |

Alpha blends and radial sonar light derive from those pigments. There are no region-specific color swaps. Region identity comes from current motion, sonar visibility and specimen silhouettes. Hull cards have 8px corners; instrument pills, bezels and portholes use 999px corners. The standard bezel is `2px solid rgba(224, 159, 62, 0.35)`, with subtle radial illumination and no hard drop shadow. Titles and controls use bold `system-ui`; depth, heat, cargo and gauge graduations use `ui-monospace`.

The title is an original bathysphere illustration inside a riveted porthole. Gameplay places depth/hull/cargo instruments above one tall abyss column, followed by a horizontal heat gauge and a full-width 76px hold pedal. The combo instrument sits above the descending fish path. A red shear silhouette and striped hot zone communicate danger by shape as well as color.

On the first gameplay frame, the sea waits for input. A dashed sonar target, dotted hook trajectory and animated ghost hand mark the first visible specimen. The hand disappears on press; the hook enlarges and a projected capture radius follows the finger. Release begins the dive; cancellation restores the guide. No tutorial pages or instruction modals intervene.

Every catch plays a synthesized sonar note, raised one semitone per combo step. Music and SFX have independent saved toggles. Reduced motion suppresses decorative pulses and catch scaling. Artwork is code-native and local; no remote fonts or raster references are loaded.

Required final captures are in the ignored `screenshots/` directory, with 440×956 touch emulation and a 2× raster scale. See `TEST-REPORT.md` for the verification boundary.
