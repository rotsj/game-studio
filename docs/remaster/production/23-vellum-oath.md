# Vellum Oath

**Production specification** · `23-vellum-oath` · `/games/vellum-oath/`

[Gameplay assessment](../games/23-vellum-oath.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Four oath schools, 72 clause IDs, eight rival houses and their edicts, 48 duels, chapter starts and eight ascensions form the campaign. Keep twelve-duel seeded expeditions and Daily, Endless, discoveries, medals, deck revision, rest and route risk. Write for the immediate effect, seal into either available law position under current rules, or break an active law for piercing damage, possible ink and future debt. Preserve three-beat laws, four when upgraded, and the enemy’s Opening/Counter/Verdict order. Tap/select and drag both work.

## 2. Target player experience

At a glance, the desk should answer “What is about to be done to me?” and “What promise am I prepared to break?” Reading a selected clause should feel like lifting a real illuminated leaf. The rival’s face gives the duel a witness throughout, even when the hand is full.

## 3. Artistic direction

Set an ivory legal folio on a Prussian-blue cyanotype desk (#0c264a, #143666). Vermilion wax (#f26b5b) records debt and sky-cyan rules (#63c5da) divide possible from committed outcomes. Keep house portraits in their original pigments inside a fixed engraved oval. Each school has a handwriting tool motif: split nib for Cinder, pressed leaf for Thicket, steel square for Bastion, double stroke for Refrain. Side light picks up torn fibers on the page edge, leaving the text field uniformly pale. Use a book serif for clauses, plain sans for effects and tabular digits for costs.

## 4. Target technology and justification

Retain React and semantic HTML, add keyed hand/law components and an independently transformed drag layer. Native text and scroll are essential to comparing three intents and two legal interpretations. A 3D desktop would introduce projection distortion to small rules text, while the lit paper edge, portrait layers and break animation can all use local raster sheets and bounded transforms.

## 5. Screen composition and interface

At 390×844, place pause and ink atop two persistent law slots. Allow about 220 px for the portrait, edict and three labeled intentions. Put the current intent and debt adjacent, then a 140–170 px hand at thumb height with the selected clause expanded over a quiet writing strip. Keep the two drop destinations labeled above the finger and preserve tap Write/Seal and Break. End Beat has a separate edge. At 320×640 reduce the portrait to a bust and scroll the hand within its rail. At desktop width keep printed lines short and place the codex alongside. Revision uses a double-page spread, with current deck and selected change visible together.

## 6. Asset inventory and production

| Delivery | Required variants and integration | Production source and runtime target |
| --- | --- | --- |
| Rival court | Eight portrait crops keyed to HOUSES with eight removable crest frames. One subtle light pass and a struck paper ripple, no mouth animation. | Start from existing 4×2 oath-houses.webp and ASSETS.md only where their recorded provenance permits redistribution. Generate missing companion etchings and retouched edge layers from local SVG portrait, hatch and crest recipes. Export local 512×640 WebP. |
| Clause illustrations | Eighteen distinct motif compositions with four school-specific tools and linework passes, mapping to all 72 IDs. Keep 1-ink numerals and rules in text. Raised seal denotes upgraded copy. | Generate pen-line compositions from school, clause and motif parameters with deterministic ink separations at 420×280 per card, packed by school into ≤2048² pages. Export local transparent WebP and index by ID. |
| Desk, folios, routes | Three variations of the desk for battle, revision and chapter end, eight house borders, route slip, deck back and four school title seals. | Generate project-original deckle, letterpress and paper grain from local procedural masks, then compose a 960×1280 WebP base and 240×320 card backs. Restrict grain under text. |
| Intentions, status and break | Opening/Counter/Verdict, status family, ink, health, guard, law charge and debt symbols. Four wax states, 5-frame fracture, directional ink underline. | Draw 24/48-unit SVG symbols and 128 px wax cells. Live count and text alternatives from the run. Local book serif (e.g. Spectral with its license) and system UI. |
| Desk audio | Four nib strokes, two wax stamps, snap/debt, turn, ward, hit, healing, rival fall and chapter closing. Quiet room, two loops of page/air. | Synthesize paper, nib, wax and wood resonators into a 48 kHz mono cue bank plus 18–30 s stereo room beds, local AAC. |
| Chamber music | One 60–80 s ground, four school instrument colours and an eight-house cadence series. Reserve the lowest cello-like resonator for an actual broken promise. | Generate local chamber layers and AAC mixes/stems through deterministic sequencing, with separately addressable endings and loop points. |

## 7. Animation and audiovisual feedback

| Trigger | Response and sequence |
| --- | --- |
| Select school, chapter or route | Stamp selected oath. Update health/edict/risk figures from the selected start. Draw the new house header once the route is committed. |
| Select/drag/drop/cancel | Lift the near paper edge within a frame. Update write vs seal preview at the actual zone boundary. A canceled or unaffordable card returns in 90 ms with its reason and unchanged ink. Tap shows the same two forecasts. |
| Write / seal / break | Write underlines actual effect and moves spent ink immediately, then 120 ms nib stroke. Seal leaves a wax coin in its occupied slot with actual charge count. Break cracks that coin over 100 ms and attaches an explicit debt value to the next enemy strike. |
| End Beat and ongoing laws | Mark the current enemy action, show deltas for guard, injury, conditions and law charges as the result arrives. Advance the intent highlight and lay out the real next hand over 160 ms. Use persistent summaries if several effects resolve together. |
| Duel result / revise | Portrait recedes a paper layer at zero health, show earned seals. Offer, upgrade, remove or rest previews cost/effect. Book a purchase only on its accepted action. Chapter tab, defeat receipt and ascension results reuse actual saved totals. |

With reduced motion, select a card in place, mark Write or Seal with a solid underline and replace a broken law with the debt counter in the same frame. Keep keyboard focus on the selected hand/slot during a read or a canceled drag.

## 8. Technical implementation boundaries

Start at `game-portfolio/games/23-vellum-oath/src/main.tsx` for gestures, zones, revision and school screens. `src/content.ts` owns card IDs, effects, houses and copy. `src/rules.ts` owns predictions and cost order, `src/sim/kernel.ts` owns progression, and `vellum-oath-save` includes the active deck and checkpoint. Keep card instances distinct when two cards share an ID. A decorative drag transform must never reorder the actual hand.

## 9. Performance and offline requirements

First play ≤3.5 MiB, installed scope ≤24 MiB, resident textures ≤52 MiB, ≤145 emitted files. Target 60 Hz while dragging with p95 ≤18 ms and p99 ≤33.4 ms frame intervals. Decode the active house and schools needed for the current hand. All 72 illustrations, offers and chapter endings must remain available after the scoped install.

## 10. Acceptance criteria

- Replay a mixed-school deck through write, both law slots, ordinary/upgraded expiry, break and debt payment. Compare hand order, next offer, enemy and player values across save/upgrade.
- At both phone widths inspect all three intentions, both law charges, selected preview and End Beat with a full hand. Cancel a drag across each boundary and then repeat via the tap buttons and keyboard.
- Inspect one screenshot per school and one per house at actual size. Every clause motif and rival is correctly mapped, all rule text selectable/readable and the edict visible without relying on motion. Run decisions, determinism and play scenarios under the built subpath.

## 11. Known risks and outstanding dependencies

Retain the usable existing atlas only where its recorded provenance permits redistribution, and replace gaps with local SVG portrait, crest, pen-line and desk generators keyed to house and clause IDs. Synthesize desk cues and score offline. Long clause names, duplicate hand entries and the smallest portrait crop need an approved typeset sample. Device drag traces remain validation work.
