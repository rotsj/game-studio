# Sunward City

Build compact cities where road reachability, services, power, pollution and finances compete for limited land.

This local remaster uses Three.js coastal miniatures, a Canvas survey fallback and the existing city simulation. The implementation report includes visual evidence and browser results. [Phase 3 report](../../../docs/remaster/results/17-sunward-city.md)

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

Cloudflare Pages project: `small-worlds-sunward-city`. Static output: `dist`. It is deployed at [small-worlds-sunward-city.pages.dev](https://small-worlds-sunward-city.pages.dev). The link refers to the previous hosted release. This remaster was tested locally.

See GAME-DESIGN.md, ART-DIRECTION.md and TEST-REPORT.md for current scope and evidence.
