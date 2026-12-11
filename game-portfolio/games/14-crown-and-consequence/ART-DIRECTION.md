# Crown & Consequence

The court is a bound folio of civic decisions. Beside an ivory writing surface, an embroidered tabard and a labelled heraldic shield identify each speaker. Crimson Text sets petitions and names. The blackletter face and drawn initials identify chapters. Sans numerals distinguish a forecast, current power and signed choice cost.

Every character has a traced three-quarter head, garment, regalia and a tool of office. The twelve subjects share a seated eye line. A registered branch favour appears only after its flag is present. The city beyond the arcade moves through a river court, cloister garden, printer’s gallery, harbour, winter granary and lantern festival. The writing desk stays at the same horizon. Soft overcast and late light vary across audiences without implying a result.

The four 32-unit heraldic shields depict a bell, wheat, sword and coin. A new promise seals its principal affected power. Holding or activating the seal opens the year and supplied promise text. The expanded ledger records all pending debts, recent decrees, the ruler’s trait and all four annual accounts. Compact layouts place two labelled meters per row at 320 pixels. The desktop ledger stays beside the reader.

## Rebuild the artwork

Run from the game directory with Node 24, Python 3, NumPy, Pillow, Inkscape and FFmpeg with libopus. Production exports are already checked in. Fontsource OFL binaries and notices are under `public/type/`.

```sh
python3 scripts/court/illustrate.py
python3 scripts/court/ledger.py
python3 scripts/court/score.py
node scripts/court/inventory.mjs
```

The audio recipe uses 48 kHz mono samples. The descending three pitches move from one sustained viol with plucked bass to octave and countervoice parts. A page, quill, decree, wax strike, crack and succession phrase each have six local timbres. The era and effect family decide playback independently of the rule PRNG. Music and effects keep their separate saved switches.

Source recipes and the resulting per-file byte counts and SHA-256 digests are recorded in [the asset inventory](scripts/court/inventory.json). Third-party notices and original material are listed in [asset provenance](ASSET-LICENSES.md).
