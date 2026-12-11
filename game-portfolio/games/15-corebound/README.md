# Corebound

Aim a finite volley through a planetary shelf and break its magma core. Matter.js resolves the ricochets. The 64-world campaign, daily and endless shafts share eight strata, 12 modules, support cascades, chain rewards and two-shot Overdrive.

```sh
npm ci
npm run dev -- --port 4324
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

The Vite build in `dist/` is a standalone offline PWA. The arcade assembler installs the same game at `/games/corebound/`. The save key remains `corebound-save-v1`. New saves can include the release checkpoint for an active volley. Original v1 saves and kernel checkpoints use the original hydration path.

The browser suite accepts `COREBOUND_PORT` and `CHROMIUM_PATH`. Automated Chromium runs use `--mute-audio`; use a silent audio sink for automated WebKit. The release tests exercise the finalized arcade scope, offline media decode, in-flight continuation, keyboard multiball and compact controls.

[Production results](../../../docs/remaster/results/15-corebound.md) · [Artwork and audio recipes](ASSET-LICENSES.md) · [Local visual evidence](screenshots/phase-3)
