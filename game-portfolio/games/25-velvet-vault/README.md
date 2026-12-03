# Velvet Vault

A portrait five-dice heist in emerald felt, ivory, and champagne gold. Open twelve vaults across three escalating wings, build a clean-chain multiplier up to ×4, and balance cash-in rewards against recast heat and tool costs. Collect 48 treasures, equip two crew tools, or play Daily and Endless cases.

**Open a case** starts directly with a valid hand. A pulsing die and ghost hand demonstrate the first lock; pressing a die previews the lock, and pressing Cash in previews its exact outcome. There is no instruction modal. Successful vaults build a chain and pay leftover-recast bonuses. Misses break the chain and raise heat; ten heat ends the run. Retry is immediate.

The theme contract is entry 25 of the repository `THEME_MANIFEST.md`. Local mobile review captures are generated at `screenshots/01-title.png` through `screenshots/04-gameover.png`; these and other generated evidence are ignored by Git.

## Run and verify

```sh
npm ci
npm run dev -- --port 4334
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
mkdir -p evidence
npm run test:e2e
```

Self-contained TypeScript, DOM/SVG, Vite, Web Audio and localStorage; no shared portfolio runtime or runtime framework dependency. DOM controls suit deliberate turn-based touch input and allow small offline bundles. Every icon and illustration is local. Music, effects and reduced motion are independent settings. Backgrounding pauses play/audio, and saves retain the active decisions.

The PWA includes portrait metadata, safe-area layout, PNG install icons, a content-addressed service worker, integrity checks, offline reload and a waiting-update policy. In Safari, use Share → Add to Home Screen after the first online load. Physical iPhone installation and extended human retention remain separate checks; browser emulation is not a physical-device certification.

## Deployment

Cloudflare Pages project: `small-worlds-velvet-vault`; output: `dist`. The repository supplies an isolated path-filtered workflow and the shared **Deploy or verify one game** manual chooser. Deploy defaults to false. Enable it explicitly on main to verify, rebuild and deploy the current commit. GitHub artifacts are disabled; all local test output stays ignored. No deployment was triggered during implementation.

See [design](GAME-DESIGN.md), [art direction](ART-DIRECTION.md), [verification](TEST-REPORT.md), and [licenses](LICENSES.md).
