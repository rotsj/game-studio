# The living haul

The descent is spatial: visible fish move through the hook depth, with a limited capture radius, approach speed and cargo capacity. Currents push the line even after a drag. Coral strikes occur along the descent. The ascent is a pressure decision: reeling is faster but adds heat, cargo raises tension, releasing the winch cools it, and overheat damages both rig and specimens.

## Variation and progression

Six water profiles change the actual horizontal force over time/depth: rolling sine tide, thermal pulses, alternating mirror layers, dual-frequency choir pulses, depth-sensitive silt currents and fast predator rifts. Silt restricts the visible sonar window. Thirty-six species share six readable silhouettes with different consequences: dart motion, ray pull, bell cooling, eel heat, crab repair and three-slot crown weight. Seeded positions and species order change each voyage.

Each region has eight warrants across four functional goals. Tag requires different local species; salvage counts bankable value; rescue counts actual living releases; survey requires depth and at least two landed specimens. Rewards are paid only after a successful bank. Completing two distinct warrants unlocks the next region. All 48 have legally landed routes without gifted equipment, and all permits can be earned sequentially.

The eighteen rigs are six alternatives for each of three slots. Broader hooks sacrifice capacity; cargo forks accelerate descent; fine barbs improve value but narrow capture; line choices trade strength, heat, reel speed and drift; lantern choices trade sonar range, pressure and reward. Purchased equipment remains available for refitting. No item is bought twice and slots cannot equip two of the same kind.

Banking commits notes, research and records exactly once. Rediving carries the actual haul and remaining rig integrity, increases the haul multiplier and raises heat pressure; failure loses the entire unbanked haul. Daily voyages have date-stable seeds and a standard rig, independent of purchased equipment. Endless permits repeated descents until the player banks or loses.

## Engineering

Canvas 2D owns rendering; a typed deterministic rules module owns simulation. A fixed 100 ms simulation step is independent of render rate. DOM telemetry updates without replacing the active reel or canvas, and phase changes expose bank/failure controls immediately. Canvas resolution changes only with its actual dimensions. Pause/background cancels RAF, suspends procedural audio and saves state. Read-only diagnostics support tests without mutating gameplay.

Version 2 saves validate collections, run state, equipment, settings and bounds. Invalid version 1 drafts are rejected with a notice. Each game owns its platform helpers and complete, integrity-checked service-worker cache; there is no shared portfolio runtime.

## Overhaul: catch chains and safe returns

Consecutive spatial catches add 0.25 to the catch multiplier, starting at 1× and capping at 3× on the ninth catch. A missed fish, coral strike or overheated winch breaks the live chain. Each specimen stores its earned value when caught, so later mistakes do not rewrite previous rewards. Releasing a specimen removes its actual value and frees capacity for a new catch; a damaged specimen retains only 45% of that value.

A cool landing (tension ≤28) with a real catch pays a safe-return bonus: two brass per ten remaining hull, plus eight per best-chain step beyond the first. Empty immediate returns earn nothing. All rewards are committed exactly once on banking. Redive adds 0.15 to the haul multiplier, costs 12 hull and raises the heat factor by 0.2. It requires sufficient hull and a fresh catch from the current dive, so immediately turning around cannot farm redive rewards.

Warrants remain the stage goals; the HUD shows their capped progress and the active regional modifier. After banking, the next unfinished warrant in the furthest unlocked region is selected automatically. Two distinct completed warrants earn the next permit. The original six regions, 36 species, 48 warrants, 18 sidegrades, daily mode and endless mode remain available.

The first run uses a deterministic opening sea. Input pauses that sea until the first gesture releases. The pressed hook and projected capture radius provide immediate feedback without advancing the simulation; a cancelled gesture does not start the dive. Subsequent steering is continuous. Canvas arrow keys and a Space/Enter winch provide keyboard equivalents. The loss screen reports distance from safety, lost cargo and best chain, with an immediate retry on the same seed.

Existing version 2 saves without the new combo fields remain playable. Missing counters initialize safely; old catches retain the prior base-value calculation. New catches store their earned values.
