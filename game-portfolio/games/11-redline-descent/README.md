# Redline Descent

A mobile-first, offline-capable drill-shaft roguelike built around recoil braking, landing reloads and bank-or-risk combo cargo.

The game has a 30-sector campaign across six strata, seeded daily and endless modes, three suits, twelve weapons and twenty-four perk modules. Its first move is shown in the shaft through a ghost hand, pulsing target and landing trajectory; no text tutorial is required.

## Run locally

Requires Node 22.18+ and npm.

```sh
npm ci
npm run dev -- --port 4320
```

Build the PWA with `npm run build`, then preview it with `npm run preview -- --port 4320`.

## Verify

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, then `npm run test:e2e`. Browser checks emulate a 440×956 touch viewport. `TEST-REPORT.md` records the current verification boundary.

## Design references

See `ART-DIRECTION.md` for the strict five-colour CRT rig system, `GAME-DESIGN.md` for actual rules and progression, and `ASSET-LICENSES.md` for provenance.
