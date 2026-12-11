# Crown & Consequence

Lead a succession of rulers through consequences that arrive years after a decision; factions remember promises and characters return changed.

Status: in production.

## Run independently

Requires Node 22.18+ and npm.

```sh
npm ci
npm run dev -- --port 4323
```

Production/PWA: `npm run build` then `npm run preview -- --port 4323`.

## Verify

`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`. Local browser tests use installed Google Chrome and cached Playwright WebKit; CI uses downloaded Chromium. Install browsers with `npx playwright install chromium webkit` when required.

## Deployment

Cloudflare Pages project: `small-worlds-crown-and-consequence`. Static output: `dist`. It is deployed at [small-worlds-crown-and-consequence.pages.dev](https://small-worlds-crown-and-consequence.pages.dev). For normal installation, load it online in Safari, then choose Share → Add to Home Screen.

See [game design](GAME-DESIGN.md), [art and audio recipes](ART-DIRECTION.md), [asset licenses](ASSET-LICENSES.md) and the [remaster verification report](../../../docs/remaster/results/14-crown-and-consequence.md).
