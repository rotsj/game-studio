# Bramble Atlas — game design

30 distinct cards, three asymmetric starter decks, twelve encounters per run, four biomes and four guardian rule sets.

Spend light on attacks, guard, travel, weakening, poison, thorns and healing. Build through card rewards and route choices. Ordinary encounters can be defeated or bypassed with travel; four mandatory guardians require distinct counters.

## Progression and decisions

The Root Tyrant resists attacks until you build guard; the Glass Stag reflects attacks until weakened; the Thorn Choir is poison-immune; the Night Heron evades attacks until you travel during that turn. Every full run encounters all four. Keeper, Wayfarer and Herbalist start with different decks; all are available from the beginning. Seeded runs change draws, rewards and enemy order.

## Touch flow

Tap an affordable card, inspect visible enemy intent and the guardian rule, end a turn, choose a reward and choose a route. The hand scrolls within its own area. Health, light, travel and encounter progress remain visible. Menu, introduction, play, pause, settings, retry and saved continuation remain independently usable.

## Persistence

v4 profile preserves prior settings and records while resetting incompatible active expeditions. Saved card identities and phases are validated. Storage failures keep the in-memory session playable.

## Observed depth

Across 60 seeded runs (20 per starter), the former generic card policy wins 8; a guardian-aware policy wins 30. Aware results are 7/20 Keeper, 14/20 Wayfarer and 9/20 Herbalist. These are fixed policy comparisons, not player win-rate estimates. Each starter completes a full twelve-encounter run through actual browser input. Direct tests isolate armor, reflection, poison immunity and travel evasion. [Full policy data](evidence/depth-policy.json).

These are model comparisons and browser playthroughs. They establish changed decisions and working progression, not a human study of entertainment value or session length.
