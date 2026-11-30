# Redline Descent — production design

Status: playable campaign, seeded daily shaft, and endless descent. The current model evidence covers the advertised weapons and perk modules; the final dual-engine browser run is green.

## Concept

Descend a living drill shaft using recoil, landing reloads and route-risk decisions.

## Core loop

Fall, brake with shots, choose platforms, land to reload, bank gems or keep an airborne chain, then draft a loadout at each safe chamber.

## Content

Thirty full-height rooms are arranged in six biome families, with a guardian at each fifth room. Room grammars include shafts, crosswinds, crumbles, nests, vaults, and guardians. The run offers 12 weapons, 24 perk modules, three starter suits, campaign, a UTC daily shaft, and endless descent. Layouts are seed-built from grammar rather than copied levels.

## Progression

Six depth sectors of five rooms combine weapon/perk drafts, suit choice, hazards, guardian mechanics, and earned ore. At safe chambers, one service may be bought with earned ore: repair costs 6 and restores up to 3 hull, hull costs 10 and adds one maximum hull, and tune costs 12 for one shot power (up to three). The services cannot be taken together in the same chamber.

## Replay decisions

Route geometry, ammo, landing reloads, hazards, guardian pressure, ore detours, and offered drafts combine into each run. The policy controller uses only public movement, fire, landing, chamber, and draft actions; it begins fresh and can lose where unguided descent does not plan landings. Endless play retains a bounded 30-room window while continuing beyond the campaign's thirty rooms.

## Touch

Three large portrait controls: port, brake/fire and starboard. They work via touch or pointer activation; no keyboard dependency.

## Acceptance

Model checks cover all 30 campaign rooms, six biome/guardian combinations, landing/reload, hazards, drafts, earned chamber services, seed variation, a 40-seed policy sweep, module differentials, and a 60-room endless route. The completed browser checks exercise the portrait controls and lifecycle surface; see `TEST-REPORT.md` for the exact evidence boundary.

## Technical reasoning

The visible shaft is a Phaser Canvas scene redrawn from a serializable deterministic rules model. The current renderer intentionally uses graphic primitives (metal platforms, hazard markers and a drill actor) so it remains fully offline and original.
