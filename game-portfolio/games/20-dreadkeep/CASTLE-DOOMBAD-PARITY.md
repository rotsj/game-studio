# Castle Doombad parity matrix

Castle Doombad is a design benchmark, not a source of copied content. Dreadkeep is an original reverse tower-defense game with new names, visuals, maps, enemies, writing, and simulation rules.

| Benchmark area | Dreadkeep implementation | Platform boundary |
| --- | --- | --- |
| Multi-floor defense | Pixi cutaway castle, floor/wall/ceiling fixtures and minions | Browser touch UI rather than native app shell |
| Large campaign | 90 stages across six biomes | Offline local progression |
| Arsenal progression | 36 tools, 144 rank purchases, 72 specializations | No IAP or premium currency |
| Relics/cosmetics | 18 equipment relics (three equipped at a time) and 12 earnable wardrobe looks | Cosmetics are local, rule-neutral unlocks |
| Repeat modes | Campaign, Endless, Daily, 10-round Nightmare roguelite | Daily is deterministic. A replay-verified web scorebook is deployed and verified; no native Game Center |
| Strategic enemies | 16 hero archetypes, six bosses, armor/flight/hidden/healer/engineer counters | Deterministic simulation, not network play |
| Leaderboard analogue | Browser POST replays are replayed on the Pages Function; legal daily wins are stored as score rows in KV for 30 days | No native Game Center, platform achievements or identity service; production KV is configured |
| Cosmetics analogue | Six façades unlock by campaign clears and six captive looks unlock by crown records; looks are local and rule-neutral | Local save selection only; no platform inventory, account sync, or paid cosmetic store |
