# Corebound

A portrait ricochet excavation PWA with 64 worlds, support cascades, gear, chain rewards, and a two-shot overdrive wager. The interface follows the Subterranean Magma & Obsidian entry in `THEME_MANIFEST.md`.

```sh
npm ci
npm run dev -- --port 4324
npm run lint
npm test
npm run build
npm run test:e2e
```

Mobile verification targets 440×956 with touch enabled in Chromium and WebKit. `tests/overhaul.spec.ts` produces `screenshots/01-title.png` through `04-gameover.png` using real touch input. Screenshots, evidence, and build output are ignored by Git. See [TEST-REPORT.md](TEST-REPORT.md) for measured results.

The static build is `dist/`; it includes the offline service worker, manifest, and installation icons. For installation, open the deployed game in Safari and choose Share → Add to Home Screen. This local overhaul does not update an existing deployment.
