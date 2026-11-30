# Assets and licensing

- Game code, puzzle vocabulary selection, constraint generation, UI, SVG artwork and music synthesis: original for this repository.
- Accepted word lexicon: ENABLE by Alan Beale and Mendel Cooper, public domain. Source mirror: https://github.com/dolph/dictionary/blob/master/enable1.txt . The original release notice is preserved in `public/ENABLE-NOTICE.txt` and available from Credits. The word-list portion remains freely redistributable.
- The campaign's common construction vocabulary is authored in `scripts/generate-library.py`; the script is deterministic and can regenerate its candidate grid library from the shipped lexicon.
- Vue, Vite and dependencies retain their respective licenses in the independent dependency lock. No remote runtime fonts, scripts, images or services are required.
- Knotwords is a design benchmark only. Its title, screenshots, puzzle data, code and artwork are not included.
