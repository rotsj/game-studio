# Ashen Expedition

Recover a buried sun through a dungeon where light, hunger, identification and equipment shape the route.

Status: playable, offline-first portrait PWA.

## Run independently

Requires Node 22.18+ and npm.

```sh
npm ci
npm run dev -- --port 4321
```

Production/PWA: `npm run build` then `npm run preview -- --port 4321`.

## Verify

`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`. Local browser tests use installed Google Chrome and cached Playwright WebKit; CI uses downloaded Chromium. Install browsers with `npx playwright install chromium webkit` when required.

## Deployment

Cloudflare Pages project: `small-worlds-ashen-expedition`. Static output: `dist`. It is deployed at [small-worlds-ashen-expedition.pages.dev](https://small-worlds-ashen-expedition.pages.dev). For normal installation, load it online in Safari, then choose Share → Add to Home Screen.

See GAME-DESIGN.md, ART-DIRECTION.md and TEST-REPORT.md for systems and recorded verification.
