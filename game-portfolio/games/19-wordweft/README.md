# Wordweft

An offline portrait word loom: weave exact regional letter spools into crossing dictionary words, build word chains, and finish before the stitch budget runs out.

Wordweft preserves all 120 authored campaign puzzles, six constraint books, Daily, Remix, and Sprint. It is a standalone local PWA with saved progress and no keyboard requirement.

Touch a cell and its regional letter, or focus a cell with the keyboard. Arrow keys move between open cells, letter keys place from the current spool, and Escape holds the weave.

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
mkdir -p evidence
npm test
npm run build
npm run test:e2e
```

Playwright uses the 440×956 touch viewport in `playwright.config.ts`. See [GAME-DESIGN.md](GAME-DESIGN.md) for mechanics, [ART-DIRECTION.md](ART-DIRECTION.md) for the textile art and rebuild recipes, and [the remaster report](../../../docs/remaster/results/19-wordweft.md) for recorded verification.
