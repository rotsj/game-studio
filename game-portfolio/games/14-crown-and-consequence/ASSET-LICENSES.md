# Crown & Consequence asset provenance

The petitions and rules remain the original project’s work. All court illustrations, costumes, architecture, landscape elements, crest paths, wax dies, frame details, initials, application icons, original melodies and Foley were authored for this game. The recipes use paths, deterministic noise and instrument synthesis. No reference game imagery or recordings are included.

| Shipped material | Editable source and rights |
|---|---|
| 12 portraits and their role objects, six court landscapes, cover, chapter ornament, application icons | Original project artwork in `scripts/court/illustrate.py` and `scripts/icons.mjs`. Portrait paths are exported to `src/plates/`. |
| 24 branch costume favours, eight trait badges, sixteen legacy dies, 26 promise seals, composed wax impressions, chapter initials | Original project artwork. `scripts/court/ledger.py` reads the actual records in `src/content.ts`. |
| Six 50-second scores, six 45-second ambiences, 36 action cues | Original score and synthesized sound by this project. `scripts/court/score.py` reuses noise, modes and contact envelopes from the repository’s `asset-production/tools/audio.py`. No sampled performances. |
| Crimson Text, Latin, regular and semibold | Unmodified WOFF2 from `@fontsource/crimson-text@5.3.1`, licensed under SIL OFL 1.1. Full upstream notice travels with the fonts. [License](public/type/fontsource-crimson-text-OFL.txt) |
| UnifrakturMaguntia, Latin regular | Unmodified WOFF2 from `@fontsource/unifrakturmaguntia@5.3.1`, licensed under SIL OFL 1.1. Full upstream notice travels with the font. [License](public/type/fontsource-unifrakturmaguntia-OFL.txt) |

Runtime code uses the existing locked Svelte and nullbound packages. Their distribution metadata retains their notices.
