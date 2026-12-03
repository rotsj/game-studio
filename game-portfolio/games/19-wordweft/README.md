# Wordweft

An offline portrait word loom: weave exact regional letter spools into crossing dictionary words, build word chains, and finish before the stitch budget runs out.

Wordweft preserves all 120 authored campaign puzzles, six constraint books, Daily, Remix, and Sprint. It is a standalone local PWA with saved progress and no keyboard requirement.

## Run

Requires Node 22.18+ and npm.

```sh
npm ci
npm run dev -- --port 4328
```

Build the local PWA with `npm run build`, then serve it with `npm run preview -- --port 4328`.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Playwright uses the 440×956 touch viewport in `playwright.config.ts`. See [GAME-DESIGN.md](GAME-DESIGN.md) for mechanics, [ART-DIRECTION.md](ART-DIRECTION.md) for the locked visual system, and [TEST-REPORT.md](TEST-REPORT.md) for recorded verification.
