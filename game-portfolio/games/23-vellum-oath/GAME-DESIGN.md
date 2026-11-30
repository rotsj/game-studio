# Vellum Oath — design

The tactical question is whether a card is more valuable now, over three beats as a school law, or as an emergency broken promise. Two law slots and energy costs make these alternatives compete. Broken laws deal piercing damage and create debt; the Crane house also permanently strengthens every remaining attack after a break.

## Content and decisions

- Four schools: Cinder adds first-strike force; Thicket improves poison and periodically heals; Bastion retains guard; Refrain has more energy and less health.
- Eighteen tactical clause patterns per school: direct force, guard, burn, poison, thorns, draw, healing/cleanse, exposure, weakness, guard-based attacks, energy, affliction-based attacks, same-school combos, armor removal, heavy blows, sanctuary, debt repayment and hybrid finishers. School variants add effects to selected patterns; these are 72 named cards, not 72 unrelated mechanics.
- Eight houses each apply a real rule: unspent-ink tribute, third-clause riposte, first-draw tax, opening poison, recurring armor, law-sensitive Verdicts, break-induced fury, and law erasure.
- Six encounters per house vary cadence: balanced, counter-feint, fortified, guard-shattering Verdict, healing Counter, and an awakened boss. Later health and attack rise alongside a growing deck. The UI announces cadence rules before resolution.
- Victory choices add, refine or remove cards, or restore health. Three next-route choices change enemy health, damage and rewards. Earned seals can buy additional healing.
- Forty-eight campaign duels unlock eight permanent chapter starts. Starting a later chapter provides the documented fixed sideboard; it does not fabricate earlier rewards.
- Daily and seeded expeditions finish after twelve duels. Endless cycles the houses with rising health. Eight ascensions increase challenge after a finished journey. Medals reward health and efficiency rather than raw completion alone.

All randomness is seeded; hand reshuffles and reward offers consume the saved RNG. No energy refill, purchase or online service exists. The rules engine is independent of React; the browser state observer returns a copy and exposes no mutation shortcut.

## Pacing and replay

A full campaign uses hundreds of player decisions. Three seeds across four schools test deck development through every house; the tested tactical policy completes 11 of 12, while an order-only card policy with the same revision logic completes 8. This probes the benefit of decisions; it is not a human retention estimate. Alternative schools, card rewards, route choices, deck refinements and ascensions support repeated sessions without slowing the player artificially.

## Platform

React renders a turn-based writing desk. There is no game simulation loop while waiting for input. Original procedural chamber tones unlock only after a gesture and suspend on pause/background. Versioned saves are bounded and validated; unreadable or incompatible saves reset with a visible notice. A complete service-worker cache is integrity-checked, repairs online, and waits for all game windows to close before activation. A waiting update never reloads an active duel.
