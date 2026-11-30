# Dreadkeep

Original multi-floor reverse tower defense for portrait web play.

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
npm run test:e2e
```

For exact verification results, see [TEST-REPORT.md](TEST-REPORT.md). See [GAME-DESIGN.md](GAME-DESIGN.md) for scope, [CASTLE-DOOMBAD-PARITY.md](CASTLE-DOOMBAD-PARITY.md) for the design-benchmark boundary, and [DEPLOYMENT.md](DEPLOYMENT.md) for the deployed scorebook and redeployment commands.

Campaign, daily, endless and Nightmare runs work offline. The optional live web scorebook accepts only replay-verified daily wins; native Game Center and account synchronization are not included.

## Play the deployed game

[Open Dreadkeep](https://small-worlds-dreadkeep.pages.dev). Load online once, then use Safari → Share → Add to Home Screen. Gameplay and earned progress work offline; daily score submission requires a connection. The public game and scorebook were verified on 2026-11-30. See [TEST-REPORT.md](TEST-REPORT.md) and [DEPLOYMENT.md](DEPLOYMENT.md) for exact checks and the physical-device boundary.
