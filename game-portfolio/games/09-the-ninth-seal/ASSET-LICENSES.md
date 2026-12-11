# The Ninth Seal asset notices

The case manuscripts, archive artwork, score, Foley, application mark and game-specific code are original Small Worlds Arcade project material. Their distribution follows the project's existing terms. No separate asset license has been assigned to that material.

The exhibit plates and dossier covers are original vector drawings rendered to WebP. Their object inventories, geometry, paper stock, accession stamps and print impressions are defined in the production recipes. The recording recipe synthesizes the room arrangements and Foley from seeded sound sources and the project's page, noise, resonator and master functions. The runtime has no third-party media service.

| Material | Local source and provenance |
| --- | --- |
| 72 plates, 12 covers, 36 impressions, desktop and contact sheet | [Plate manifest](scripts/production/plates.json), [exhibit engravings](scripts/production/engravings.py), [edition and print recipe](scripts/production/plates.py) |
| Ink, window light, corner shadow and room vignette | [Bureau styles](src/bureau.css) |
| Tabs, pins, lock, reading magnifier and section marks | [DOM and SVG marks](src/archiveArt.ts) |
| 18 Foley/remedy/settlement cues and three 75-second arrangements | [Cue metadata](scripts/production/cues.json), [48 kHz source](scripts/production/room.py) |
| Icon, seal and first-touch hand | [Original SVG](public/icon.svg), [local marks](src/art.ts) |

## Type

The locally hosted Latin WOFF2 subsets come from Fontsource. The archive uses Courier Prime for accession marks, EB Garamond for document titles and Source Sans 3 for transcripts. Font files and license notices ship together inside the installed game.

| Upstream package | Files | License |
| --- | --- | --- |
| @fontsource/courier-prime 5.3.1 | Regular | [SIL OFL 1.1](public/archive/fonts/Courier-Prime-OFL.txt) |
| @fontsource/source-sans-3 5.3.2 | Regular | [SIL OFL 1.1](public/archive/fonts/Source-Sans-3-OFL.txt) |
| @fontsource/eb-garamond 5.3.1 | Regular, italic | [SIL OFL 1.1](public/archive/fonts/EB-Garamond-OFL.txt) |

The plates bake accession labels using local serif and monospace fonts through Cairo. The game retains the local Vue and Nullbound runtime dependencies from its package lock.
