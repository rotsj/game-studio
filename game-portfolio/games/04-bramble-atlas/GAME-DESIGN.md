# Bramble Atlas — game design

Bramble Atlas is a portrait deck-builder about pressing a living field journal through twelve woodland trails. A volume has 30 distinct cards, three asymmetric starter folios, four biomes and four guardian rule sets. The player builds a deck through one-card rewards and picks either a restorative canopy route or a riskier ridge route after every trail.

## The Bloom weave

Cards belong to Trail, Thorn or Seed families. Play three different families in the same turn to make a Bloom: it deals 4 bonus damage, grants 3 guard and returns 1 light. Repeating a family resets the weave to that family, so card order matters. The board shows the three sockets, lights the next compatible family and forecasts the held card's result before release.

Each encounter also has a dusk budget: four turns on the opening trail, five on ordinary trails and six on guardian trails. Enemy pressure rises after turn three. Clearing with light and turns remaining gives a score bonus, creating a reason to take the decisive line instead of merely surviving.

## Guardians and progression

The Root Tyrant halves direct strikes until 4 guard is built. The Glass Stag reflects strikes until weakened. The Thorn Choir ignores poison. The Night Heron cannot be struck until 3 travel is gained that turn. Every full volume meets all four, while seeded draws, rewards and enemy order vary between volumes.

Loss immediately offers the same trail again. A retry restores 32 spirit and recreates the exact entry hand and deck while retaining the current folio and route. Score and Bloom totals return to their saved encounter checkpoint, so retries cannot farm progress.

## First interaction and controls

Opening a volume goes directly to the playable board. The first hand contains one card from each family, the first compatible card pulses, and a ghost gesture points to it; both cues disappear on the first touch. There is no text tutorial or instruction modal.

Pressing a card lifts and tilts it, shows projected health, guard, travel, light and Bloom state, and lets the player release to play. Sliding off the card before release cancels. Buttons retain keyboard focus and can be activated by keyboard. Reduced-motion can follow the system preference or be selected in Field settings.

## Persistence

The v5 profile saves active runs, settings, records and best score locally. Profiles from versions 1–4 preserve valid records and settings but retire their incompatible active run. Runs validate card identities, phase, combat bounds, checkpoint state and unique partial weaves. If storage is unavailable, the current in-memory session still plays.

## Measured depth

Across 60 seeded policy runs (20 per starter), the guardian- and Bloom-aware policy won 35 volumes and collected 649 specimens. The unaware policy won 7 volumes and collected 457 specimens. These are deterministic policy comparisons, not player win-rate estimates. The raw local data is written to `evidence/depth-policy.json` during the depth test.
