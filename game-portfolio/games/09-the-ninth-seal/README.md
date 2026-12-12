# The Ninth Seal

An offline portrait mystery PWA with 12 authored forensic dossiers, 72 evidence records, and 36 evidence-backed conclusions. Read records, pin a pair to the desk, and decide which theory survives the archive.

The first dossier teaches by motion rather than a tutorial screen: its first supporting pair has a wax-pinned pulse and a brief ghost-hand cue. Pressing a record lifts it and previews the relevant evidence slot before release; opening it pins it to the comparison desk.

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

`lint` uses TypeScript's strict unused-symbol checks; it is not ESLint. Service workers register only in production builds.

## Browser checks

```sh
npx playwright install chromium webkit
npm run test:e2e
```

The Playwright configuration uses a 440×956 touch viewport. Local Chromium tests use installed Google Chrome; CI uses Playwright Chromium. Set `CI=1` to use downloaded Chromium locally. Set CHROMIUM to a system Chromium executable or SEAL_TEST_PORT to use another local port. The [remaster report](../../../docs/remaster/results/09-the-ninth-seal.md) includes committed before-and-after captures and measured results.

## Play and progression

Each dossier has three conclusions. A conclusion unlocks only after its supporting records are opened. The binder has three tabs: **Records** for the evidence pinboard, **Compare** for the two-record inspector, and **Seal** for the stage rules and distinction ledger.

Correct deductions build an unbanked chain from ×1 through ×5. A correct answer adds the current stage value multiplied by that chain; the chain carries through a clean dossier closing. Bank the unsealed reward to protect it and reset the chain, or arm a Wager to double the next correct deduction. A wagered false conclusion costs two integrity.

There are three four-dossier acts:

| Act | Rule | Base value |
| --- | --- | --- |
| Open files | 3 integrity; first false conclusion costs 1 | 100 |
| Pressure files | 3 integrity; first false conclusion costs 2 | 125 |
| Sealed files | 2 integrity | 150 |

A closed dossier also grants a bonus for remaining integrity and unread records, scaled by the act. A failure immediately offers a retry. The checkpoint restores the distinction held at the start of that dossier, so retries cannot farm banked score or carry a failed wager forward.

This is a finite mystery campaign. Replaying an unlocked file revisits authored records; it does not generate new cases.

## Persistence and offline play

Validated local storage saves campaign progress, settings, score, integrity, and the active dossier. Save schema v6 migrates v4 and v5 data while retaining older best distinction and unlocked dossiers; incompatible active-state fields are reset safely. Storage failures keep the current in-memory session playable.

The production build writes a content-hashed, integrity-checked service worker to `dist/sw.js`. All game data, art, sound, and icons are local; no account, analytics, runtime CDN, or network data is required after installation.

## Implementation

Vue renders the bureau around the existing Nullbound simulation. The archive uses authored WebP folios, local document fonts, data-driven transcripts and a 36-impression register. The presentation remembers the pinned records independently of the schema v6 checkpoint. The reading room controls ambience, Foley, large print and reduced motion.

Design: [GAME-DESIGN.md](GAME-DESIGN.md). Visual system: [ART-DIRECTION.md](ART-DIRECTION.md). Provenance: [ASSET-LICENSES.md](ASSET-LICENSES.md).
