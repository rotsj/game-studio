# Redline Descent

Descend a living drill shaft using recoil, landing reloads and route-risk decisions.

Status: in production; the current 23-test model suite and 24-check dual-engine browser run are green. See `TEST-REPORT.md` for their exact evidence boundary and the absence of a physical-device claim.

## Run independently

Requires Node 22.18+ and npm.

```sh
npm ci
npm run dev -- --port 4320
```

Production/PWA: `npm run build` then `npm run preview -- --port 4320`.

## Verify

`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`. Local browser tests use installed Google Chrome and cached Playwright WebKit; CI uses downloaded Chromium. Install browsers with `npx playwright install chromium webkit` when required.

## Deployment

Cloudflare Pages project: `small-worlds-redline-descent`. Static output: `dist`. It is deployed at [small-worlds-redline-descent.pages.dev](https://small-worlds-redline-descent.pages.dev). For normal installation, load it online in Safari, then choose Share → Add to Home Screen.

See GAME-DESIGN.md, ART-DIRECTION.md and TEST-REPORT.md for current scope and evidence.
