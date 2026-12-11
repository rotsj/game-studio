# Bellwether

**Production specification** · `06-bellwether` · `/games/bellwether/`

[Gameplay assessment](../games/06-bellwether.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Keep the 30 deterministic phrase patterns, six rhythm families, taps/chords/holds, timestamp judgment windows, six-miss normal failure, practice exception, latency calibration, accuracy medals, daily seed, unlocked records and v4 persistence at public route `/games/bellwether/`.

## 2. Target player experience

Play a compact ceremonial instrument in a dark room. The player should hear and see a phrase as a pattern they can reproduce, then tell whether they struck on time, completed a chord or held the bell too long.

## 3. Artistic direction

Use midnight velvet, electric rose, brass and cool moonlight. Three physical bell pads sit beneath a floating kinetic score, each with a unique engraved symbol and shape. A clear geometric sans renders timing and calibration, while an elegant narrow face titles movements. At 390×844, phrase timeline fills 46–390 px, grade/miss strip is fixed at top, and three 96 px pads occupy the bottom 280 px with space for two thumbs. Desktop keeps large pads centred below a 900 px score. Timing grade always has word, icon and colour.

Frame three bells from the performer’s seat at a fixed strike line. Brush the low bell broad, cut the middle bell square, flute the high bell, and isolate the hand pads against velvet. Use Barlow Condensed for movement titles and Atkinson Hyperlegible Next for pad and timing labels.

## 4. Target technology and justification

Retain Canvas 2D plus DOM controls and the existing timing host. Accurate input timestamps and multi-pointer pads are the product. Refactor drawing into score, effects and controls layers only, preserving calibration and judgment code.

## 5. Screen composition and interface

Keep the strike line and pad state in a fixed visual relationship. At 320×568, retain 72 px pads, reduce score ornament and keep the strike line, grade and six-pip status visible. The bottom pad zone remains clear of browser safe areas, with 64 px controls and keyboard focus that mirrors pad selection.

## 6. Asset inventory and production

Arrange each phrase family as a playable 48 kHz synthesized bell trio with room tone beneath it, then render six short family transitions and a coda for the actual result. Keep an unpitched bed below the prompts. Deliver low, mid and high bell samples with soft/normal/accent variants, plus separate hold-release, chord-lock, early, late, miss, six-miss, phrase-clear and medal cues. Map samples by existing pad and judgment event.

| Collection | Production requirement |
| --- | --- |
| Instrument/UI | Three 512 px bell illustrations with idle/pressed/resonant states, 18 SVG score glyphs and calibration card. Original vector/painted art. |
| Effects | 24-frame 512 px luminous dust/ring atlas and six note-trail variants. Canvas pooled particles, 12 fps. |
| Audio | Twelve locally synthesized bell tones at 48 kHz Ogg/WAV, 18 judgment/interface cues and six 60 s phrase ambience loops. Generator and render provenance retained. |
| Type | Locally packaged OFL narrow display plus high-legibility sans, large numerals and symbols. |

Render three identifiable attacks (low, middle and high) at matched loudness with no leading silence. Provide short and sustained editions with loop points, plus a clean release tail so an early lift stops the sustain without obscuring the next note.

## 7. Animation and audiovisual feedback

End a normal performance when the rules enter the loss state after six mistakes, with the existing result state still governing controls. Practice completion, daily result, new song unlock and a three-mark medal each use distinct coda and panel treatment. Chord window and hold-tail feedback remain tied to their timestamp events.
Use the existing two-beat count, listen and answer phases as the visual clock. A note approaches its fixed strike line smoothly. Pad contact brightens in the same animation frame as its timestamp record, produces a 180 ms ring and mapped bell sample. Hold has a continuous labelled arc and low sustain that ends exactly with release. Chord pads light independently then join with a 160 ms bridge. Use the actual verdicts, including Resonant, In time, Chord broke, Released early and Held too long. Give each a word and a distinct mark or sound. Misses make a short non-shaking fracture. Reduced motion stops trails and keeps static score markers.

## 8. Technical implementation boundaries

Start in [src/sim/rules.ts](../../../game-portfolio/games/06-bellwether/src/sim/rules.ts) and compare results with [tests/determinism.spec.ts](../../../game-portfolio/games/06-bellwether/tests/determinism.spec.ts). Rendering/audio scheduling must consume the same calibrated timestamp basis as `sim/rules.ts`. they cannot infer judgement from frame time. Preserve audio unlock, mute, keyboard paths, true multi-touch, 64 px targets, focus rings, captions for grades and offline operation.

## 9. Performance and offline requirements

First launch ≤4 MiB, installed ≤10 MiB, decoded ≤18 MiB, ≤100 files, 60 fps/95th ≤18 ms. Atomically precache the complete scoped manifest. Decode all input samples before a run and decode the chosen family music only for the active scene.

## 10. Acceptance criteria

- Press Low during the opening count-in. READY shows at zero score. Play three correct return phrases against the game clock, then miss a normal run and repeat in Practice. Verify the distinct failure and unlock behavior.
- Tap, chord, hold start/end, early/late and miss are distinguishable with audio muted.
- Calibration and pre-remaster phrase action logs retain exact judgment and scoring.
- Two simultaneous touch contacts visibly respond with no pad ambiguity.
- Normal and practice terminal rules, records and v4 resume remain intact offline.

## 11. Known risks and outstanding dependencies

Create the bell bank offline with additive partials, short convolution-free decay tails and deterministic pitch/gain variants, retaining generator parameters and rendered WAV/Ogg checksums. On older phones, sample scheduling and drawing need to be profiled together on the same phrase.
