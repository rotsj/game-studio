# Vellum Oath

A portrait card combat game about promises with consequences. Bind a clause as a lasting law, write it for its immediate effect, or break its law for piercing damage and a debt on the next enemy strike.

Four oath schools, 72 named clauses built from 18 tactical patterns with school variants, 48 duels across eight illustrated houses, six opponent cadences, deck editing, three route risks, eight earned ascensions, daily twelve-duel covenants, repeatable seeded expeditions and an endless chronicle. All rewards are earned in play. No purchases, ads, accounts, external fonts or runtime CDN.

## Run and verify

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 4332
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

Tap a clause, then **Write** or **Seal**. The next three enemy beats are visible. Swipe the hand horizontally. Tap a sealed law to break it. Victory offers a new clause, healing, refinement or removal. Chapter victories permanently unlock later starting points. Music, effects and reduced motion have separate settings.

The optional seed accepts words or the numeric signature shown in battle. Daily uses the UTC date and a fixed oath. Ascensions unlock after completed journeys and increase enemy health and attack. Pause saves the entire run, including hand, RNG, enemy afflictions and law charges.

Independent Cloudflare Pages project: `small-worlds-vellum-oath`. Its game-specific GitHub workflow verifies lint, types, unit tests, production build and Chromium/WebKit. Deployment is manual with `deploy=true` on main after verification and requires repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. No deployment was performed during this work. CI creates no uploaded artifacts; local outputs are ignored.

[Design](GAME-DESIGN.md) · [Art direction](ART-DIRECTION.md) · [Phase 3 validation](../../../docs/remaster/results/23-vellum-oath.md) · [Asset provenance](ASSETS.md) · [Licenses](LICENSES.md)
