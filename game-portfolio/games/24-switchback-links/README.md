# Switchback Links

Original portrait golf: 48 holes, six terrain families, alternate tees, six club techniques and a three-slot bag. Read sand, water, ice, banks, crosswinds and moving bars, then choose a line and play from the ball’s actual resting lie.

Pull away from your intended direction and release. A longer pull adds power. Choose Draw, Punch or Bank before each stroke; earned tokens buy Skip, Brake and Windcut. Three different clubs travel in a round. A ball must reach the visible cup slowly to sink. Water or the boundary requires a retry.

Standard and alternate tees keep separate scores and medal grades. Improving a medal pays only its reward difference. All 48 holes unlock sequentially. The UTC daily has six date-stable holes, standard tees and a fixed starter bag; it records total strokes without unlocking the career. Pause/continue saves the full ball, velocity, club, gate clock and daily total. Music, effects and reduced motion are independent.

```sh
npm ci
npm run dev -- --port 4333
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

Cloudflare project: `small-worlds-switchback-links`. Its path-specific workflow performs verification automatically. Deployment is manual on current main with `deploy=true`, requiring `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. No deployment was triggered. Test reports/builds stay ignored; CI uploads no artifacts.

[Design](GAME-DESIGN.md) · [Art](ART-DIRECTION.md) · [Verification](TEST-REPORT.md) · [Licenses](LICENSES.md)

## Rebuilding the grounds kit

From this directory, run the art and audio recipes with Python, Pillow, NumPy, Inkscape and FFmpeg installed. The recipes use the repository’s local asset-production helpers. An optional directory argument to the audio recipe keeps the 48 kHz PCM masters.

```sh
python scripts/production/grounds.py
python scripts/production/audio.py
python scripts/production/inventory.py
npm run build
```

The game-scoped assembly and browser measurements use the actual arcade finalizer. The following commands take an installed browser engine and an optional shared 10 Mb/s, 100 ms response-delay profile.

```sh
node scripts/production/measure.mjs chromium
node scripts/production/measure.mjs webkit mobile
```

[Phase 3 results and local evidence](../../../docs/remaster/results/24-switchback-links.md)
