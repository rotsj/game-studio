# Tideglass — art direction

Tideglass is a small coastal water authority rendered as a tactile instrument. The palette is dark petrol green, aged brass, warm ivory ceramic, and luminous sea-glass water. It is deliberately a physical waterworks board, not a generic dashboard or a map UI.

## Figure and ground

The background is petrol-green depth. Ivory ceramic tiles sit above it on deep shadows; brass rims separate structure from the channels; sea-glass water is the active, high-contrast signal. Lighthouses and pump plates use silhouettes as well as color, and valves, islands, and linked gears have distinct drawn forms.

The board carries quiet cartographic etching, an authority caption, and lighthouse marks, while peripheral UI is kept compact so the routing field remains the dominant surface.

## Type and layout

Display type uses a restrained serif for the coast's quiet, collected character. Compact sans-serif labels provide stable numeric and state information. The portrait layout respects iPhone safe-area insets and keeps core controls within large touch targets.

## Touch and motion

On `pointerdown`, a valid ceramic tile scales to 1.06×, tilts slightly, brightens, and gains a deeper shadow. Its complete post-turn board appears as a translucent preview; pulling away cancels it. The first chart uses a restrained pulsing rotary outline and ghost hand gesture that disappear after the first touch.

Water arrivals animate into sea-glass channels. Reduced-motion settings and the system preference stop decorative animations while leaving the board state legible. The motion exists to reveal cause and effect, not to decorate empty time.

## Sound and iconography

The first user touch unlocks WebAudio. Rotations use short synthesized sine-and-triangle glass-and-brass transients; the primary tone rises by one semitone per Surge step. Music and effects are separately switchable.

All artwork is original local SVG: coastal illustrations, pipe geometry, lighthouse symbols, and the install icon. The app uses no external imagery, fonts, runtime CDNs, or reference artwork.
