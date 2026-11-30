# Carry the signal

Ricochet Radio is a precision arcade game built around physical launch planning and recovery. The carrier moves in a Matter.js world; aim/power inputs change its velocity and flipper impulses affect the lower field. Three substeps and bounded velocity preserve collision stability. Relay contact uses the visible sensor/ball radii. Hitting a relay never teleports a carrier to an artificial return lane.

## Six mission families

- Relay: numbered contacts must occur in the displayed order.
- Gates: strike both distinct brass keys to open their corresponding physical blockers before relays count.
- Storm: strike a moving lens, then exploit its short double-score window. At least one real lens contact is required to finish.
- Echo: each successful relay keeps a 15-second phrase alive; expiry removes a step. An earned valve extends the window to 20 seconds.
- Choice: contact an amber or teal fork. Teal pays more; physical angled rails change the route.
- Multiball: two simultaneous physical carriers must both contribute. Completing a phrase with only one carrier cannot win.

Four collision layouts add diverters, kick rails and a central deflector. Forty-two authored station configurations vary target phrase length, target score, family and layout. The score target is attainable through precision routing; it does not demand long repeated score farming after the mission.

Four earned circuits materially alter physics or timing: Vector Coil (+32% flipper impulse), Amber Limiter (+15% launch power), Echo Valve (20-second window), Storm Lens (4-second instead of 2-second score window). The complete campaign is tested with these upgrades carried forward. Daily play uses stock equipment and does not skip campaign locks. Open Channel advances after successful transmissions and ends its chain on failure.

## Replay and implementation

Campaign unlocks, best station scores, UTC daily bests, longest channel and circuit milestones support repeat sessions. This is a skill arcade rather than a claimed multi-hour narrative campaign. Tests do not establish human retention or difficulty.

The rules, renderer, controls and versioned persistence are separate. A test-only planner reads the same physical layout, predicts candidate drag trajectories in cloned worlds, and executes only normal aim/launch/wait inputs in the actual game state. No stored answer or browser mutation hook exists. All 42 stock stations and a complete 42-station upgrade-bearing campaign pass strict win gates.

Runtime physics uses a fixed 60 Hz accumulator independent of display refresh. Pause/background cancels RAF and suspends the original square-wave radio score. Saved physical snapshots preserve position, velocity, contact cooldowns, launch vector and timing; floating-point round trips are checked to sub-pixel precision. The service worker waits for old clients to close, repairs missing/corrupt caches and never reloads active play.
