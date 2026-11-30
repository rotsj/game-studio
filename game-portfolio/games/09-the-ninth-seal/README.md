# The Ninth Seal

Inspect records, compare pairs and resolve three independent conclusions per dossier. Incorrect conclusions explain the conflicting evidence and cost distinction; correct partial work persists across mistakes and reloads.

**Content:** 12 finite authored dossiers, 72 evidence records and 36 separate conclusions, with authored relationships and contradictions.

## Run independently

Requires Node 22.18+ and npm. No parent package or other game is required.

```sh
cd game-portfolio/games/09-the-ninth-seal
npm ci
npm run dev -- --port 4318
```

Open `http://localhost:4318`. For the installable/offline production build:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4318
```

`lint` uses TypeScript's strict unused-symbol checks; it is not ESLint. Svelte additionally uses `svelte-check` for template/type validation. Service workers register only in production builds.

## Browser checks

```sh
npx playwright install chromium webkit
npm run test:e2e
```

Local Chromium tests use installed Google Chrome; CI uses Playwright Chromium. Set `CI=1` to use downloaded Chromium locally. Tests run portrait touch viewports and produce screenshots, a JSON report and timing measurements in `evidence/`. See [TEST-REPORT.md](TEST-REPORT.md) for actual evidence and limitations.

## Play and progress

Cases ask about authorship, motive, access, routes, altered objects, mechanisms, chronology and exclusion of alternative explanations. Correct-choice positions vary. Resolve all twelve dossiers, revisit unlocked files and improve distinction. This is a finite mystery campaign: replay revisits known stories and does not invent new mysteries.

Tap records to open them, then choose two to read their relationship. Each conclusion requires its supporting records. Select a theory when ready; hints name a useful pair and cost distinction.

v4 case state preserves earlier best distinction and unlock records while retiring incompatible active deductions. Separate sound preferences remain intact. Only valid recorded conclusions restore.

## Implementation

Vue reactive state suits authored records and notebook comparisons. Independent functions own evidence gathering, deductions, penalties and case transitions.

Event-driven DOM; no continuous animation or network data. Quiet brass-like triangle room tones with paper/seal feedback. Music and effects have independent switches; reduced motion defaults to the system preference. Assets and sound are local/original; there are no analytics, accounts or runtime CDNs.

`src/` contains the game-specific model and views. `src/platform.ts` is a locally owned persistence/audio/PWA helper, not a shared runtime import. `public/` contains the manifest, icons and hosting headers. `scripts/finalize.mjs` emits the content-hashed, integrity-checked service worker into `dist/sw.js` during build.

## Cloudflare Pages

The independent project is **ten-worlds-the-ninth-seal**, production branch `main`, output directory `dist`. Create that Pages project once, then deploy a validated build:

```sh
npx wrangler pages project create ten-worlds-the-ninth-seal --production-branch main
npm run deploy -- --project-name ten-worlds-the-ninth-seal --branch main
```

Authenticate Wrangler locally or supply `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The repository workflow uses GitHub Secrets and validates only affected games. No Cloudflare dashboard Git integration is needed. No live deployment has been performed in this workspace.

For iPhone installation, open the deployed HTTPS URL in Safari and use Share → Add to Home Screen. Actual installed iPhone behavior remains a physical-device verification step.

Design: [GAME-DESIGN.md](GAME-DESIGN.md). Visuals: [ART-DIRECTION.md](ART-DIRECTION.md). Provenance: [ASSET-LICENSES.md](ASSET-LICENSES.md).
