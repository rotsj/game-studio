# Assets and licensing

- The Wordweft implementation, UI, loom/spool/ghost-hand SVG artwork, icon artwork, sound synthesis, puzzle rules, stage-variant design, and selection of the campaign vocabulary are original to this repository.
- Accepted words come from ENABLE by Alan Beale and Mendel Cooper, a public-domain word list. Its release notice is retained at `public/ENABLE-NOTICE.txt`; the offline lexicon is shipped with the game.
- `scripts/generate-library.py` deterministically constructs the shipped candidate-grid library from the repository’s vocabulary inputs.
- Vue, Vite, TypeScript, Vitest, Playwright, and other package dependencies retain their own licenses, recorded by the independent lockfile.
- Wordweft has no runtime remote fonts, images, scripts, services, or third-party game assets.
