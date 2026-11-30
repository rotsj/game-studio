# Dreadkeep — production design

Dreadkeep is an original reverse tower-defense game: defend a multi-floor captive keep from rescue parties. Place floor, wall and ceiling mechanisms, deploy creatures, and time manual devices before the captive escapes.

## Content

- 90 campaign stages across six biomes and six guardians.
- 36 tools: 20 fixtures, 8 creatures, and 8 manual devices.
- Four ranks per tool (144 purchases) and two specializations per tool (72 branches).
- 18 equipment relics, 30 achievements, and 12 earnable cosmetics (six facades, six captives).
- Campaign, Endless, Daily, and a 10-round Nightmare roguelite with three-choice drafts.

Hero parties include armor, flight, stealth, healing, engineering, shields, climbing, leaders, berserkers, splitting and bosses. Winning is about matching counters, surfaces, placement, fear economy, and manual timing—not one universal build.

The deterministic model’s scripted 90-stage campaign pilot is approximately 2.65 hours of simulated game-clock time. That is a model-duration estimate, not a claim about human playtime, retention, production scale, or AAA quality.

Daily runs use deterministic seeds. A submitted replay is bounded and replayed against the deterministic rules: placements, casts, upgrades, recycling, releases, ticks, tool IDs, positions, seed, and a final victory must all be legal before a score is accepted. The score combines kills, medals, fear, and elapsed model time. The optional web scorebook stores accepted daily rows in a Cloudflare KV binding for 30 days; local and production endpoints have been tested; the deployed Pages Function uses the configured LEADERBOARD KV namespace. There is no native Game Center integration.

Wardrobe is earned rather than purchased and remains rule-neutral. Six façade looks unlock at 0, 15, 30, 45, 60, and 90 campaign clears; six captive looks unlock at 0, 10, 25, 40, 60, and 90 crown records. The selected appearance is validated against those earned thresholds before it is applied.
