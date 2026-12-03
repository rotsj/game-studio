# Mothline — game design

Mothline is a nocturnal garden tower defense across 20 gardens and four route forms: meadow, switchback, crosswind, and split. Each garden has three to six waves, route-specific blocked pads, five moth types, and a stated family modifier. Amber burns, Moon draws or slows, and Prism cuts a vertical beam. Shade moths ignore amber; armored moths resist it.

## Touch flow

There is no tutorial dialog. On the first build frame, a ghost hand and amber card indicate a valid move. Tap a socket then a tower card, or drag a tower card to an empty socket. Tap an occupied tower to select it; its dock presents two branch upgrades or **Replant** to refund it. A cancelled drag costs nothing.

## Resonance, risk and reserve

Kills beside both Moon and a damage lamp form resonance: ordinary kills add one chain, resonant kills add two. Every four chain steps raises the score multiplier, capped at ×6; a leaked moth resets the active chain while preserving the best chain. A lured wave adds 3 (or more on later waves) moths, doubles kill score, and adds 3 light to the clear reward.

Between waves, the garden pays 4 light plus this clear bonus: base 1, risk +3, +1 per five best-chain, +1 at eight or more lives, plus one per three unspent light capped at 4. This creates a spend-versus-reserve choice while preventing hoarding from dominating upgrades. Later gardens introduce armored broods, shade wings, rapid flutter, and heavy chrysalis flights.

## Progress and persistence

Wins unlock the next garden and award one to three moon petals based on the surviving garden. A loss shows the reached wave and offers immediate retry. The local v3 profile stores the current garden, unlocks, petals, and audio/motion settings; older compatible settings, medals, and unlocks are retained.
