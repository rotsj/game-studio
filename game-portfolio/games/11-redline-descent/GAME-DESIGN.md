# Redline Descent — game design

Redline Descent is a portrait drill-shaft action roguelike. Recoil from each shot slows the descent; shelves reload the rig; enemies, hazards and route geometry make every landing a decision.

## First descent

Gameplay begins directly in the shaft. Until the first control is touched, the rig waits: a ghost hand, pulsing valid target and projected landing trajectory show the first fire-and-land move without text or a tutorial gate. Cues disappear on the first pointer interaction. Pressing a control gives immediate lift, frame and feedback.

## Core loop

Steer through the shaft, fire to brake and kill targets, then choose whether to land or keep falling. Kills and intentionally bypassed unclaimed shelves grow an airborne combo. Every two feats increase the ore multiplier, up to x5. Multiplier bonus ore is cargo: it is secured only by a landing or sector exit. Taking hull damage vents both cargo and combo, creating the central risk/reward trade-off.

Landing reloads the belt, banks cargo and resets the airborne combo. Clearing a sector also secures cargo and awards a stage bonus for unused ammo plus a clean-room bonus when no hull damage was taken. Chambers expose banked cargo and stage bonus; results expose peak combo so near-misses are legible and instant retry is always available.

## Progression

Thirty sectors descend through six five-room strata: Foundry, Turbine, Fracture, Hive, Deep Vault and Red Core. Every fifth sector has a guardian. Safe chambers offer one weapon or perk draft and, when ore allows, one service: repair, maximum hull or weapon tuning.

The campaign contains three starter suits, twelve recoil weapons and twenty-four modules. Campaign, UTC daily shaft and endless descent share one deterministic rules model. Endless retains a bounded thirty-room history while generating deeper sectors.

## Controls and persistence

The bottom-left pad steers port/starboard; the bottom-right pad fires/brakes. All essential targets are touch-sized and pointer-compatible. Runs, settings and best depth persist in localStorage. The installed PWA precaches its local files for offline launch after the first online visit.
