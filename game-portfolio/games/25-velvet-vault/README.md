# Velvet Vault

A portrait dice-heist strategy game. Twelve-mark cases combine dice locking, limited recasts, six contract rules, heat management and spending score on tools. Collect 48 treasures across repeated seeded runs, earn four crew tools, choose two for future cases, compare daily scores or continue in Endless Night.

Tap **Open a Case** for the interactive lock/recast lesson. Each mark requires its pattern and total; success reduces heat by one, failure adds the displayed alarm. Ten heat ends the case. The Fence spends cache, so tools compete with score. Daily starts with no crew tools. The starter Velvet Glove is owned immediately; collecting 12/24/36 unique treasures unlocks the other starting tools. Missing treasures remain visible in the Ledger.

The 12-mark endpoint ends one run, not the collection. All 48 treasures were encountered and secured across the tested seed set. Endless has no configured stage endpoint; the automated sample stops at 96 for a bounded test.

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
