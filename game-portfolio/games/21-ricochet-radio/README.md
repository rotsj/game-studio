# Ricochet Radio

An original portrait pinball campaign in a painted radio cabinet. Aim a manual drag launch, use the lower flippers, and route physical carriers through numbered relays. Forty-two stations combine four collision layouts with six mission families: ordered relays, two-key gates, a moving storm lens, timed echoes, amber/teal branches and two-carrier multiball.

```sh
npm ci
npm run dev -- --port 4330
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

Drag upward from the central field to aim and launch; length controls force. Relaunch when a carrier returns to the lower field. Left and right buttons fire the corresponding flipper impulse. Gold marks the next relay, and the strip shows the required numbered phrase. Gates require both different keys; storm missions require a real lens strike; multiball requires both physical carriers to contribute.

Every fourth completed broadcast earns a circuit until all four are available. Circuits change flipper force, launch force, echo duration or storm scoring duration. The daily station uses standard circuits and a UTC date-stable selection. Open Channel continues through the archive and records the longest completed chain. Campaign boards unlock in order and retain best scores.

Pause saves the actual ball positions, velocities, timing and contact cooldowns as well as objectives and score. Music, effects and reduced motion are independent. The game has no external font/CDN, accounts, ads or purchases.

Cloudflare project: `small-worlds-ricochet-radio`. The game-specific workflow tests and builds only this game. Deployment is manual on main with `deploy=true` after verification and requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. No deployment was triggered. Generated outputs remain ignored; CI uploads no artifacts.

[Design](GAME-DESIGN.md) · [Art](ART-DIRECTION.md) · [Validation](TEST-REPORT.md) · [Licenses](LICENSES.md)
