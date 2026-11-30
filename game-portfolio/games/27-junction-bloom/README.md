# Junction Bloom

A complete portrait railway dispatch puzzle. Move a train over a directed rail network, change points only at the current junction, and hold for scheduled freight. Cargo, platform order and bridge access are earned by visiting their actual stops. Switching is free; dispatch and hold spend timetable beats.

48 timetables combine six route books: crossing traffic, red/cream platform order, timed bridge bells, seed/depot deliveries, one-way return routing and closing-time budgets. Later sheets combine these constraints and require revisiting the network. The campaign has an ending, best-beat records and six earned book stamps. Four-sheet UTC dailies and a rotating endless line provide repeat sessions.

## Run and verify

```sh
npm ci
npm run dev -- --port 4336
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
mkdir -p evidence
npm run test:e2e
```

Self-contained TypeScript, DOM/SVG, Web Audio and localStorage with no npm runtime dependencies or shared portfolio runtime. Graph simulation is independent of rendering; the same legal input commands drive play and the test solver. Local original vector art and PNG install icons keep the bundle small.

The PWA includes safe-area portrait layout, exact train/points/cargo/timer saves, independent music/effects/reduced motion, background pause, content-addressed offline caches, missing/corrupt cache repair and waiting updates. Safari installation: load online, then Share → Add to Home Screen. Physical iPhone installation has not been tested.

Cloudflare Pages project: `small-worlds-junction-bloom`; output `dist`. The isolated workflow and shared manual chooser verify before release; `deploy` defaults to false. No deployment was triggered. Generated output remains ignored and CI creates no artifacts.

[Design](GAME-DESIGN.md) · [Art](ART-DIRECTION.md) · [Verification](TEST-REPORT.md) · [Licenses](LICENSES.md)
