# Rookwake coastal rescue charts

Salt Quay begins with a clear channel under a chalk-cut headland. By Storm Shelf the same survey has crossing squalls, scattered reefs, a crowded lantern field and very little room for a mistake. Each group of three watches has its own skyline, sunset, tower position, cliff profile and sea ink.

The chart is a bird's-eye tactical surface. The little striped tower and suspended lamps use survey pictograms. Only the brass cutter has four bearing marks. Its notched prow turns along the proposed heading on hold and the committed heading on release. The crenellations belong to the cabin. The cream neatline carries coordinates; open diamonds mark reachable landings. Striped squares carry a vermilion signal flag. The held destination gets a ghost, coordinate and distance, with the full consequence outside the finger.

| Watches | Coastal plate | Conditions |
| --- | --- | --- |
| 01–03 | Salt Spit | First Light has clear water. Later calm watches have an isolated strike. |
| 04–06 | Quay Mouth | Sparse strikes among the rocks and lanterns |
| 07–09 | Gale Reach | Rolling squall with a single clear gap |
| 10–12 | Skerry | Rolling squall across tighter rescue routes |
| 13–15 | Windward | Intersecting threatened rank and file |
| 16–18 | Storm Shelf | Crosswinds, reef channels and the final rescue |

Twelve 256-unit cuts share one transparent 4×3 atlas. The plate places cut `(7x + 5y) mod 12` at column `x`, row `y`. The continuous depth plate and cuts bake to one transparent 800×960 image. Later watches reverse its orientation and change the sea ink. Calm, rough and storm ink, threatened hatching, active port outline and earned ward overlay compose from rule state. The tiny forms in the underprint include a shell, herring, kelp and a current eddy.

The five contact strips contain eight 128×128 cells each with no gutter, laid out horizontally with pivot (64,64). Artwork uses a 12 fps pose sequence at rest length. Interaction clips compress or crop it to the event window. The route draws for 80 ms per square. Release sails for 110 ms per square. The wave resolves in 180 ms, ward overprint in 160 ms, lamp lift in 220 ms and the port beam in 400 ms. Reduced motion retains the route, ghost heading, location tag and settled HUD.

The score is an original 64 BPM D-minor melody on bellows reeds and bowed bass. Two 80-second beds and a 40-second storm bed layer surf, rope creak and distant gulls. Music and effects retain their independent saved switches. Preloaded gestures use Ogg samples with a short local oscillator at a cold attack. Pickup pitch retains the one-semitone chain steps. A quiet continuous low register accompanies the last hull when music is enabled. Pausing releases the beds. Arrival, citation and the newly opened watch have separate cues.

Regenerate the original media from this directory with Python, NumPy, Pillow, Inkscape and FFmpeg.

```sh
python scripts/press.py
python scripts/harbour.py
```

[Asset provenance and font notices](ASSET-LICENSES.md)
