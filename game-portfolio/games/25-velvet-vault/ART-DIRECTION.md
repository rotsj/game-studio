# Velvet Vault — Noir Casino Felt & Emerald Velvet

The source of truth is entry 25 in the repository `THEME_MANIFEST.md`. The game uses exactly five authored colors: baize `#0d241c`, felt `#16382c`, ivory `#f6eedc`, gold `#e6b84c`, and alarm red `#e63946`. Transparency only shades these colors; the manifest's black inset shadow is the explicit exception. Antialiasing and the required translucent gold trim naturally produce blended screenshot pixels.

Casino trays and controls use 12px corners, `1.5px solid rgba(230, 184, 76, 0.4)` gold trim, and the dice tray uses `inset 0 2px 8px rgba(0, 0, 0, 0.45)`. Display type is Georgia / Didot; counters and interface labels are ui-monospace. Original SVG engraving, family seals, ivory pip dice, and the ghost hand use the same palette. The install icons are rendered from the vault SVG and quantized to the five-color LUT by `scripts/icons.mjs`.

The HUD follows the assigned pattern: ten laser-heat pips at the top; vault progress and three selectable contracts above the five-dice felt tray; two crew slots and a Roll / Cash in split action bar at the bottom. Gold signals a valid cash-in, while red risk is also expressed with a lock and a numeric heat cost.

Frame one presents a guaranteed valid pair with a pulsing die outline and a ghost hand. Pressing a die lifts it and previews its lock before release. Pressing Cash in previews the exact payout or heat inside the contract. The ghost disappears on the first playfield touch. No instruction modal gates the first move.

Muted triangle tones accompany locking and rolling; each clean combo steps the cash-in cue up one semitone. Music, effects, and reduced motion are independent. Reduced motion keeps the static first-move outline. All assets and fonts are local, with no external image, music, or font requests.
