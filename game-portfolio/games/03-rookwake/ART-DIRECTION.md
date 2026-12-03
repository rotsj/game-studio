# Rookwake — engraved harbour charts

## Identity

Evergreen sea, ivory chart stock, brass lanterns and a vermilion carved rook. The board is a physical coastal survey with coordinate lettering, fine double rules, pale alternating piers and rock formations. The title illustration is an original oblique harbour chart with a rook, lantern, lighthouse and engraved waves.

Original SVG artwork lives in `src/art.ts`; the application mark lives in `public/icon.svg`. No emoji pieces or remote assets are used. Georgia provides the expressive italic display face; Avenir/system sans provides controls; system monospace is reserved for survey marks and compact metrics.

## Touch and motion

A pressed tile lifts three pixels, scales to 1.06, tilts and deepens its shadow. The rook glides for 180 ms following a committed move. A bright ring guides the first pickup and later the open lighthouse. A dashed route and translucent rook preview the held destination. Threatened tiles have contrasting diagonal hatching and an exclamation marker.

The reduced-motion setting and system preference suppress glides, pulses and the moving gesture; static target and route indicators remain. Results use a brass-lined field report with one primary action. Board size accounts for portrait height and safe-area insets, keeping the turn controls visible.

## Sound

A short low wooden tap responds to board presses. Lantern bells use a triangle fundamental and restrained octave overtone: A4 on the first pickup, then one semitone higher for each combo step. Three-pickup chains, protection and score are also communicated visually. Harbour ambience is off by default. Audio is local WebAudio synthesis unlocked by the first pointer press.

## Review evidence

Generated `evidence/title.png`, `onboarding.png`, `preview.png`, `gameplay.png`, `victory.png`, and `gameover.png` are local QA artifacts, excluded from Git. Chromium and WebKit portrait captures are inspected after the final build. Automated emulation does not establish physical-device feel or hardware sound quality.
