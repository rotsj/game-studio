# Saffron Shift

A complete portrait kitchen-scheduling game. Choose tickets, run the grill/oven/pot in parallel, serve before food burns and customer patience expires, and clean stations for allergy orders. Only kitchen actions and explicit waiting advance time; selecting a ticket or opening a menu is free.

48 career shifts cover six service families: normal, rush, delicate, allergy, blackout and VIP. Twelve recipes use different stations and cooking times. Four equipment pieces unlock after 8/16/24/32 unique career wins; fit two at a time. Career scores, a recipe collection, a three-service UTC daily and seeded endless services support repeated sessions.

## Run and verify

```sh
npm ci
npm run dev -- --port 4337
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
mkdir -p evidence
npm run test:e2e
```

Independent TypeScript, DOM/SVG, Web Audio and localStorage with no npm runtime dependencies or shared portfolio runtime. The turn-based kitchen clock makes sequencing legible on a phone and pauses cleanly; it avoids imposing real-time reaction speed on planning decisions. Original vector food and shop art, PNG install icons, no external fonts or runtime CDN.

The PWA includes portrait/safe-area layout, exact active-kitchen saves, separate music/effects/reduced-motion settings, storage recovery, content-addressed offline caching, cache-integrity repair and waiting updates. Safari installation: load online, then Share → Add to Home Screen. Physical iPhone installation has not been tested.

## Deployment

Cloudflare Pages project `small-worlds-saffron-shift`, output `dist`. The repository's isolated game workflow and shared manual chooser verify the game before deployment. `deploy` defaults to false. No deployment was triggered. Generated outputs stay ignored and are never uploaded as Actions artifacts.

[Design](GAME-DESIGN.md) · [Art](ART-DIRECTION.md) · [Verification](TEST-REPORT.md) · [Licenses](LICENSES.md)
