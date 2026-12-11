# Tint Tactics

Fuse chromatic tiles while managing anchors, catalysts and a board whose lanes can rotate.

The pigment-studio remaster includes six illustrated books, the original 48 contracts and a fully local score. [Implementation and verification](../../../docs/remaster/results/16-tint-tactics.md)

## Run independently

Requires Node 22.18+ and npm.

```sh
npm ci
npm run dev -- --port 4325
```

Production/PWA: `npm run build` then `npm run preview -- --port 4325`.

## Verify

`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`. Local browser tests use installed Google Chrome and cached Playwright WebKit; CI uses downloaded Chromium. Install browsers with `npx playwright install chromium webkit` when required.

## Deployment

Cloudflare Pages project: `small-worlds-tint-tactics`. Static output: `dist`. It is deployed at [small-worlds-tint-tactics.pages.dev](https://small-worlds-tint-tactics.pages.dev). For normal installation, load it online in Safari, then choose Share → Add to Home Screen.

See GAME-DESIGN.md, ART-DIRECTION.md and TEST-REPORT.md for current scope and evidence.
