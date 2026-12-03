# Mothline — art direction

Mothline is a Moonlit Botanical Nocturne: a full-bleed nocturnal garden, floating top-left wave/life pill, top-right pause control, and a bottom safe-area tower dock. The garden remains the visual focus; the dock keeps build choices in thumb reach.

The exact colour lookup table is `#141020` background, `#221c35` surface, `#efe8d8` primary ink, `#7ce0c3` accent, and `#f4a236` alert. `#3c345a` is the required border-only moonlit rim exception. Tower cards use 12px organic petal-arch corners, a `1px solid #3c345a` rim, and `0 0 14px rgba(124, 224, 195, 0.18)` ambient glow; there are no hard drop shadows. Display type uses Palatino/Georgia and compact HUD numerals use `ui-sans-serif`.

The artwork, icons and canvas geometry are original local SVG or Canvas2D drawing. The garden renderer is local Canvas2D, with no remote art or rendering service. Motion is restrained and respects reduced-motion settings.

The first play frame has no tutorial dialog. A ghost hand, selected socket, and amber card show the initial move; the cue disappears on the first touch. Tower selection, the flight path, and resonance bloom provide the continuing visual language.
