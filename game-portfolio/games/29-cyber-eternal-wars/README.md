# Cyber Eternal Wars

[Play in Small Worlds](https://small-worlds-arcade.rogiervdwel.workers.dev/games/cyber-eternal-wars/)

A portrait 3v3 tactical card battler. Build a team of three from nine transforming mecha and battle across Helion Spire, Rust Sea and Obsidian Citadel. Each sector ends with a different boss. Skirmish lets you build both squads and choose a difficulty. Gauntlet carries damage and relics between waves.

## Play

- Tap a card to read its effect, then tap a highlighted unit. You can also drag a card onto a unit. Tap a unit without a card to inspect its status, next action or signature abilities.
- Tap an ally's stance once per turn to transform for free. For example, switch Voltstrider into an interceptor and play Supersonic Strafe for one Energon on the opening turn.
- End your turn to discard the remaining cards. After enemy actions the squad draws four cards and gains three Energon. Unused energy carries over up to ten.
- Spend Spark Shards and Energon Cores in the Hangar. Drag to rotate a model and use Test Transform to see the other form. New tactical cards unlock at level two and unique ultimates at level four.
- The game saves locally after actions. Pause to leave a battle and resume from the title. Use Settings to export or import a JSON backup. Imports replace the local save after confirmation.

## Collection

Start with the original six units. Preview all nine in the Hangar. Tap a portrait under **Your squad** on the mission screen to field a recruit.

| Win | Permanent reward |
| --- | --- |
| First clear of stage 05, 10 or 15 | Aurora (aerial healer), Quarry (armored miner) or Vesper (recon racer), respectively |
| Other campaign first clears | One new card |
| Campaign replay or Gauntlet wave | One salvage |
| Skirmish on Standard, Veteran or Prime | One, two or three salvage, respectively |

Three salvage automatically grant one card. Extra salvage carries over, including across campaign first clears. Drops alternate between eight weapons and eight abilities, starting with a weapon. Each draw picks from the remaining cards in that category with equal probability. There are no duplicates, purchases or timers. When all 16 cards are collected, currency and boss recruits still drop.

Select a unit in the Hangar and tap **Weapon** or **Ability** to replace its basic attack or tactical card. Multiple units can equip the same card. The default option restores a unit's own card, including level upgrades. Signature moves and ultimates stay with the unit. Changes apply on the next deployment.

For context, [Transformers: Eternal War](https://apps.apple.com/us/app/transformers-eternal-war/id6772922295) emphasizes recruitment and team composition. Its [progression guide](https://gamingonphone.com/strategy/transformers-eternal-war-tips-to-increase-power-quickly/) describes duplicate recruits yielding shards and modules with stat bonuses. Here, boss clears guarantee recruits and gear changes the moves in a finite deck. A player can plan their next unlock while the exact card stays a surprise.

## Development

Use Node 26.13.0 and run these commands from this directory in the studio checkout.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
npm run test:e2e
npm run preview -- --port 4338
```

For hot reload use `npm run dev`. Test offline behavior against the production build. Playwright mutes audio in both engines. For hardware QA, install in Safari via Add to Home Screen, check the top HUD and gesture area, then test a full battle offline and measure animation frame times on a ProMotion device. A browser or OS refresh-rate limit also limits requestAnimationFrame.

## Integration

- Like Tint Tactics and Ashen Expedition, the simulation uses the [vendored Nullbound host](../../../vendor/README.md). Each battle boots a typed definition with a seed and an immutable squad setup. Card plays, transformations, end turns, individual enemy steps and relic choices dispatch through EngineHost. The kernel random stream controls deck order, opponents, intent, evasion and critical hits. The linear campaign only needs a cleared-stage count.
- Loot uses a separate Nullbound random stream derived from the battle seed and number of gear cards already owned. Restoring a checkpoint and winning again produces the same drop without consuming combat randomness. Victory updates the inventory and checkpoint together. Launch saves and JSON backups automatically receive missed first-clear rewards using fixed per-stage seeds. Migration keeps the original battle snapshot intact and preserves the six-unit Gauntlet opponent pool for replay compatibility.
- Zustand publishes resolved snapshots to React and Three.js. Camera, skinning, effects and pointer movement run independently of React renders. IndexedDB stores one record containing progression and the engine checkpoint with its random stream. The library reads a small localStorage progress summary. Tests check journal replay, rewind, checkpoint continuation and malformed backups.
- Procedural armor, frame and emissive surfaces are batched by material on a shared skeleton per unit. To supply an optional model, set the hero's `modelUrl` to a relative same-origin file under `public/`. Use +Z forward, clips named Idle, Transform, Attack and Hit, and optional Head and Muzzle markers. The transformation clip plays in both directions. WebGL 2 with floating-point render targets is required for the arena.
- Vite PWA and Workbox collect the standalone assets and build a scoped, integrity-checked cache using the arcade worker template. The [studio build](../../ARCADE.md) adds navigation, rewrites the manifest scope and regenerates the verified cache with all shipped assets, including optional local models. Main publishes through the combined Cloudflare Worker. The per-game Wrangler metadata is read by the studio validator.

## Assets

The title art and three sector panoramas are original generated illustrations for this game. The squad portraits are renders of the in-game models. The models, environment, combat effects and Web Audio score are generated by the game. Fontsource supplies Orbitron, Barlow Condensed and Rajdhani (SIL Open Font License). Interface symbols come from Lucide (ISC and MIT). Dependency versions and licenses are recorded in the lockfile. Nullbound is provided under the studio's vendored license.
