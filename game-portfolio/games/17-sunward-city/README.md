# Sunward City

Build compact cities where road reachability, services, power, pollution and finances compete for limited land.

Status: deployed and verified in online Chromium and WebKit automation. The city model and UI are implemented; see `TEST-REPORT.md` for the evidence boundary and its desktop-browser, not physical-phone, limitation.

## Run independently

Requires Node 22.18+ and npm.

```sh
npm ci
npm run dev -- --port 4326
```

Production/PWA: `npm run build` then `npm run preview -- --port 4326`.

## Verify

`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`. Local browser tests use installed Google Chrome and cached Playwright WebKit; CI uses downloaded Chromium. Install browsers with `npx playwright install chromium webkit` when required.

## Deployment

Cloudflare Pages project: `small-worlds-sunward-city`. Static output: `dist`. It is deployed at [small-worlds-sunward-city.pages.dev](https://small-worlds-sunward-city.pages.dev). For normal installation, load it online in Safari, then choose Share → Add to Home Screen.

See GAME-DESIGN.md, ART-DIRECTION.md and TEST-REPORT.md for current scope and evidence.
