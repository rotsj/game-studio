# Junction Bloom production sources

Run `python production/plates.py` and `python production/score.py` in the installed game. Python needs NumPy and Pillow. Node uses the locked Sharp dependency. FFmpeg supplies the AAC-LC encoder. The recipes use the portfolio's SVG helpers and 48 kHz, 24-bit PCM mastering functions. The score recipe writes its editable PCM masters under the ignored `.cache/masters/` directory.

| Content | Source and registration |
| --- | --- |
| Flower Freight, Pennant Parade, Canal Watch, Seed Deliveries, One-way Gardens, Last Light | Six 720 × 960 sRGB WebP plates. Ink and one spot colour on enamel stock. Each uses an original perspective train, landscape, locality details and seeded print marks. Map to crossing, order, bridge, depot, branch, turns in eight-sheet blocks. Landscape crops retain the central train and horizon. Service selection uses a separate 384 × 576 strip sheet. Only the active full-resolution poster is requested in play. |
| Station seals | Each family has a 128 × 128 vector export with its original print mark. Centre pivot, 2-unit ring margin at 64-unit design size. Settlement prints the authoritative sheet number alongside the family seal, covering services 01–48. |
| Flap register | One 256 × 256 straight-alpha PNG. Ten drawn numerals on 48 × 31 leaves at 50 × 32 pitch in two five-digit groups, four hinge positions per numeral. The two split-flap windows crop the middle of each tile. DOM text repeats both digits. |
| Station signs, turnout, passenger and wagon | Editable SVG paths in `src/diagram.ts`. All source and destination anchors derive from the stage node, including mirrored and scenic variants. The cab uses the track centre as its origin. Station faces use an independent required ring, visited punch, detour price and outgoing route. The raised swing span indicates a locked bridge. |
| Original score | Two 24-bar, 90 BPM stereo mallet and woodblock loops. Score and atmosphere route independently of gameplay timing. Two original 24-second stereo station beds combine platform air and traction harmonics. Only the selected line pair is active. Music and SFX switches apply independently. |
| Mechanical bank | Thirteen 1.36 s mono cues at 1.5 s pitch. Five concurrent bank voices maximum. The AAC manifest lists cue starts, durations and PCM master digests. Latch and spindle seat the points. Dispatch, waiting brake, crossing warning, freight pass, cargo, bell, punch, detour, settlement roll, failure and final cadence are selected from actual interaction or board events. The separate chain tone retains its semitone progression. Both music loops leave a 120 ms pickup for decoder priming at the wrap. |

The artwork and compositions are original Small Worlds Arcade material. The offline notice ships at `./asset-notice.txt`.

With Node 24 and a finalized preview running, set `JUNCTION_REVIEW_URL` and run `node scripts/review.mjs` for the five viewport proofs and timings. Run `node scripts/verify-career.mjs chromium` or `node scripts/verify-career.mjs webkit` to compare the train, beat, point settings, score and failure state with the rules after every touch of a full career.
