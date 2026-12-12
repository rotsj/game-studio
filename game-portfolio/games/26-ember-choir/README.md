# Ember Choir

A portrait tactical colour-chain game with 72 distinct boards, six objective families, four relics and three equipment slots. Tap adjacent creatures of one colour, join wilds to that colour, backtrack, then Commit. The goal counter—not the number of creatures cleared—determines victory.

Seals need layered hits; armor requires at least three voices; rescues also need three; uncleared embers build dangerous pressure; bosses change matching colour as they take damage; switches need their own counter. Chorister rewards long chains, Spark relieves pressure, Candle adds turns and Ward weakens seals. Earn the latter three after 12/24/36 unique career victories.

The four-verse Daily Refrain uses a fixed starting relic and keeps its original UTC date across reloads or midnight. It never advances career unlocks. Endless Vigil rotates through the verses and tightens turn budgets as its streak grows; losing and retrying resets the streak. Per-verse turn records and daily records give reasons to replay the campaign.

## Run and verify

```sh
npm ci
npm run dev -- --port 4335
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
mkdir -p evidence
npm run test:e2e
```

Self-contained TypeScript, DOM/SVG, Vite, Web Audio and localStorage; no shared portfolio runtime or runtime framework dependency. DOM controls suit deliberate turn-based touch input and allow small offline bundles. Each window uses an original local glass atlas, six engraved objective mounts, an illustrated nave, and a family-specific AAC organ score. See [the production recipes and inventory](production/README.md). Music, effects and reduced motion are independent settings. Backgrounding pauses play/audio, and saves retain the active decisions.

The PWA includes portrait metadata, safe-area layout, PNG install icons, a content-addressed service worker, integrity checks, offline reload and a waiting-update policy. In Safari, use Share → Add to Home Screen after the first online load. Physical iPhone installation and extended human retention remain separate checks; browser emulation is not a physical-device certification.

## Deployment

Cloudflare Pages project: `small-worlds-ember-choir`; output: `dist`. The repository supplies an isolated path-filtered workflow and the shared **Deploy or verify one game** manual chooser. Deploy defaults to false. Enable it explicitly on main to verify, rebuild and deploy the current commit. GitHub artifacts are disabled; all local test output stays ignored. No deployment was triggered during implementation.

See [design](GAME-DESIGN.md), [art direction](ART-DIRECTION.md), [verification](TEST-REPORT.md), and [licenses](LICENSES.md).
