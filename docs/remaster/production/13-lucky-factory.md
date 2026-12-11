# Lucky Factory

**Production specification** · `13-lucky-factory` · `/games/lucky-factory/`

[Gameplay assessment](../games/13-lucky-factory.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve 20-contract campaign, endless rent escalation, daily seed/starter/charter, 72 parts, 40 machines, six starters, 12 charters, draft/bag ordering, twelve-piece shift draw, payout order, storage, retirement and loss conditions. Keep deterministic topology, saves and React controls.

## 2. Target player experience

Turn the factory into a noisy tabletop assembly line where an apparently small part decision visibly travels through a machine chain to explain every coin gained or lost.

## 3. Artistic direction

Use an optimistic 1970s precision-factory catalogue. Powder blue, safety orange, cream paper, graphite and brass make machines tangible. References are *Wilmot’s Warehouse* for object legibility and *Opus Magnum* for satisfying causal chains. Generate original screen-print illustrations locally. Pair a condensed grotesk for contracts with tabular sans numerals.

Arrange the workshop as a flat station diagram with stamped-enamel part faces, cast iron machine plates and an ivory strip for receipts. Light all part badges from the same upper edge. Use Archivo Black for workshop lettering and IBM Plex Mono for costs and ordered payouts.

## 4. Target technology and justification

Keep React/Vite. The experience is a dense transactional interface. Add SVG/Canvas micro-animation only for the flow overlay, leaving React as owner of semantic controls and accessible ledger.

## 5. Screen composition and interface

At 390×844, contract/rent/cash is a top 72 px strip, twelve sockets occupy the central factory, available draft cards sit in a bottom rail, and Run Shift is full-width below it. A selected part opens an anchored inspection card. The last production step highlights before the next begins. Desktop adds a persistent ledger to the right. Targets are 48 px and keyboard focus follows bag → board → machines → Run Shift.

**Compact portrait.** At 320 px wide, use the same four columns and three rows as the draw field, a horizontally scrollable but focusable part rail, 48 px cards, and a fixed 52 px Run Shift button.

## 6. Asset inventory and production

| Collection | Requirement |
|---|---|
| Parts and machines | Original SVG/PNG icon library, 128 px part badges for 72 parts and 256 px machine plates for 40 machines, with normal/selected/disabled and resolved-output variants. Authored vector master files. |
| Factory surface | Three 2048×1024 WebP workshop backdrops, animated belt, gauges and lamp modules. Decorative only, never substitutes an occupied slot. |
| Interface and effects | 9-slice paper cards, SVG flow arrows, coin, receipt and warning effects. Integrate each effect with one resolved production record. |
| Audio | Ogg workshop loops and 36 short Opus clicks, belt, stamp, motor, cash and rent cues. Locally synthesized Foley with parameter ledger. |
| Charters, starters and machines in motion | Six starter insignia and twelve charter seals frame the corresponding draft. Generate a 48-unit SVG family and 4–6-frame transparent actuator strips for the 40 machines, grouped by mechanical family in ≤1024² pages. Light an actuator only on its recorded production trigger. |

**Music and ambience.** Four 45 s Ogg/Opus workshop loops crossfaded per contract tier. 60 s factory room tone loop runs while on board. 36 mono Opus stamp, belt, motor, coin and rent effects trigger from production records. Synthesize original music and Foley locally. Build the four tracks from the rhythms of a flywheel, stamp press, conveyor and cash drawer. Let a brushed snare keep time during drafting, and duck the pitched machinery beneath the ordered conversion receipts.

**Interface assets.** Use locally hosted OFL condensed catalogue display and tabular UI WOFF2. Provide source SVG part/machine icons, 9-slice cards, focus rings and disabled/selected states.

## 7. Animation and audiovisual feedback

Drafting snaps a card into bag in 160 ms. One Run Shift activation dispatches once. The result reveals each drawn part, then lights its machine/output in exact simulation order at 120–240 ms per record. Tap a ledger row replays its visual explanation only. Rent arrives with a stamped invoice after the final payout. A rent shortfall is unmistakable with icon, label and low brass hit. Reduced motion uses a highlighted ledger cursor and no travel.

**Event sequence.** Draft cards stamp into the bag with a paper click, a shift lights each machine in rule-record order with belt motion and its motor timbre, storage locks with a latch, retirement tears a ticket, rent stamps an invoice, and insolvency mutes the belt before the actual loss screen.

## 8. Technical implementation boundaries

The animation queue consumes immutable results from `sim/factory.ts`. it must never reorder production or delay a state save. Retain keyboard, local saves, seeded replay and all public labels/routes. Assets and fonts remain local and precached.

React entry/save are `src/main.tsx` with key `lucky-factory`, deterministic production is `src/sim/factory.ts`, topology is `src/sim/topology.ts`, and kernel is `src/sim/kernel.ts`.

## 9. Performance and offline requirements

First launch ≤9 MiB, installed ≤15 MiB, decoded textures ≤30 MiB, ≤160 files, 60 fps during a full 12-piece resolution, with input usable within 1.2 s on target mobile.

## 10. Acceptance criteria

- Take the opening draft. The bag grows from six pieces to seven. Resolve a shift with a storage/conversion pair and compare each ledger line, its order, rent settlement and next draft.
- Each of 72 parts and 40 machines has an inspectable original icon and exact rule text.
- A full shift exposes the causal path for every payout without hiding contract amount or Run Shift state.
- Opening draft, daily seed and saved factory restore the same bag and resolution order.
- Portrait and desktop complete a contract offline, with reduced motion and keyboard focus intact.

`tests/factory.test.ts`, `tests/effects.test.ts`, `tests/campaign.spec.ts`, `tests/persistence.spec.ts` and `tests/determinism.spec.ts` must assert unchanged ordered shift records and checkpoint streams. Use `tests/overhaul.spec.ts` for 320×568/390×844/desktop screenshot and focus-order assertions.

## 11. Known risks and outstanding dependencies

Construct the catalogue from reusable vector parts, print textures and parameterised machine assemblies keyed to the existing inventory IDs, and synthesize flywheel, press, conveyor and cash audio offline. The implementation needs a stable production-event list if rules currently expose only aggregate values.
