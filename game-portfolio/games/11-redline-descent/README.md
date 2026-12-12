# Redline Descent

A mobile-first, offline-capable drill-shaft roguelike built around recoil braking, landing reloads and bank-or-risk combo cargo.

The game has a 30-sector campaign across six strata, seeded daily and endless modes, three suits, twelve weapons and twenty-four perk modules. Its first move is shown in the shaft through a fire-pad guide, target brackets and landing trajectory.

## Run locally

Requires Node 22.18+ and npm.

```sh
npm ci
npm run dev -- --port 4320
```

Build the PWA with `npm run build`, then preview it with `npm run preview -- --port 4320`.

## Verify

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, then `npm run test:e2e`. Browser checks cover two-thumb play, saved progression, audio decoding and offline installation. The [Phase 3 report](../../../docs/remaster/results/11-redline-descent.md) records the current measurements. With a built preview running, `node scripts/capture.mjs http://127.0.0.1:4320/` captures the five target viewports under evidence/remaster. Set CHROMIUM_PATH to select a local Chromium executable.

## Design references

See `ART-DIRECTION.md` for the painted industrial shaft and cockpit instruments, `GAME-DESIGN.md` for actual rules and progression, and `ASSET-LICENSES.md` for provenance.
