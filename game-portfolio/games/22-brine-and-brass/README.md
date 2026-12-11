# Brine & Brass

A portrait salvage-fishing game about reading moving water and choosing what to bring home. Drag the brass line toward visible specimens, avoid coral shear, then balance reel speed against tension on the ascent. A landed haul can be banked or carried into another, riskier descent. Consecutive catches build up to a 3× multiplier; a cool, intact return earns an extra bonus.

Six different current profiles reach 90, 150, 210, 270, 330 and 390 metres. Thirty-six species use six physical behaviors: weaving darts, line-pulling rays, cooling bells, thrashing eels, repairing crabs and heavy crowns. Forty-eight warrants ask for distinct tags, cargo value, living releases or deep surveys. Eighteen hook/line/lantern sidegrades use three equipment slots and explicit tradeoffs. Daily voyages use fixed UTC-date seeds and standard equipment; endless salvage raises pressure with every redive.

```sh
npm ci
npm run dev -- --port 4331
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

The first dive opens directly on the sea with a pulsing target and ghost gesture. Press to preview the hook, then release to begin; no tutorial pages. Drag anywhere in the water to steer. Specimens are caught when they cross the hook's visible radius. Hold **WINCH** during ascent; release before the red zone. **Release catch** frees cargo space and fulfills rescue warrants. **Surface early** banks time and safety at the cost of deeper catches. Finish two different warrants in a region to unlock the next permit. The locker equips one item of each category.

Saves and settings stay on the device. Pause/background stops animation and sound. Updates wait until all game windows close; no active voyage is reloaded. Older version 2 saves migrate their missing combo counters safely; incompatible drafts reset with a visible notice.

Cloudflare project: `small-worlds-brine-and-brass`. The game-specific workflow runs lint, types, unit tests, production build and Chromium/WebKit. Deployment is manual on main with `deploy=true` and requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. No deployment was performed. The Phase 3 visual proofs live locally under `evidence/remaster/`. The regional sea uses PixiJS WebGL when available and shares its plates, poses and visibility rules with its Canvas fallback. See the [remaster report](../../../docs/remaster/results/22-brine-and-brass.md) for verification.

[Design](GAME-DESIGN.md) · [Art](ART-DIRECTION.md) · [Tests](TEST-REPORT.md) · [Licenses](LICENSES.md)
