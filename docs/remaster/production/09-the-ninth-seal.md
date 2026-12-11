# The Ninth Seal

**Production specification** · `09-the-ninth-seal` · `/games/the-ninth-seal/`

[Gameplay assessment](../games/09-the-ninth-seal.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Keep twelve dossiers, 72 records, 36 authored conclusions, two open records, comparison relations, gated answers, stake/integrity, bank/wager chain, authored contradiction/retry, case order, schema v6 migration and public route `/games/the-ninth-seal/`.

## 2. Target player experience

Work a credible occult-investigation archive where evidence feels precious and deduction feels earned. Every unavailable conclusion should explain its missing relationship without leaking the answer.

## 3. Artistic direction

Use interwar bureau stationery, indigo carbon paper, tobacco folder board, wax-red alerts and a restrained occult gold. Records use original archival photography/illustration and consistent case stamps, never generic paper texture. Reference *The Case of the Golden Idol* for deduction density and *Pentiment* for legible archival material. At 390×844, dossier tabs/score occupy 60 px, record list 40%, open-record desk 42%, and a fixed Compare/Seal bar remains thumb reachable. Desktop shows two records side-by-side with relations between them. Relation, locked evidence, integrity and stake use words/icons/patterns as well as colour.

View the docket from a seated investigator’s eye, with documents squared to the reading plane. Separate a typed receipt, penned testimony and physical exhibit by stock, edge and ruling. Let the source record determine the object shown. Use Courier Prime for typewriter impressions and Source Sans 3 for the full reading transcript.

## 4. Target technology and justification

Retain Vue/DOM/SVG/TypeScript. Vue already models the binder’s reactive comparison state. Extract record, desk, conclusion and case visuals around existing authored data and schema adapters. Canvas or engine migration weakens accessibility and offers no material gain.

## 5. Screen composition and interface

Use responsive stacked records in portrait and a two-column desk only above 760 px. At 320×568, show one open record at a time with a persistent two-record switcher and condensed tab labels. Tabs are persistent, open-record controls are focusable, and conclusion requirements remain adjacent to the disabled action.

## 6. Asset inventory and production

The dossier uses three 75-second room-tone arrangements with rain, clock and archival room texture, plus a low harmonic bed that enters only for comparison and conclusion states. Deliver paper-open, record-pin, relation-found, unavailable-conclusion, bank, wager, correct-seal, false-theory, integrity-zero, case-clear and dossier-unlock Ogg cues with 2–3 paper variants.

| Collection | Production requirement |
| --- | --- |
| Dossier kit | 12 case covers, 72 original 1200×1600 record illustrations, 36 conclusion seals, stamps, redactions and relationship strings. AVIF/WebP originals with DOM text over them. Programmatic-original source with provenance per asset. |
| Desk/interface | 2048×1365 desk base, 4 low-motion light/shadow layers, SVG tabs/pins/thread/ledger icons. |
| Type | Locally packaged OFL document serif and accessible sans, large-print mode. |
| Audio | 18 Ogg cues for paper, pin, compare, seal, wager, integrity loss and case complete plus three 75 s room-tone loops. Locally synthesized with parameter provenance. |

Store a legible transcription alongside every facsimile. A handwritten date, stamp or signature that matters to solving a case must agree with the corresponding authored record. Keep comparison captions and the two selected record IDs as live text.

## 7. Animation and audiovisual feedback

A conditional conclusion explains its missing relation before its unavailable cue. Wager outcome, zero-integrity contradiction, correct seal, banked chain, case clear and campaign unlock have separate visual stamps and sound endings. No record animation exposes hidden authored content.
Record opens in 180 ms from its list position, then shifts focus to text. Adding a second record draws its authored relation in 160 ms and highlights only matching fields. A gated conclusion reveals a concise requirement panel, no vague shake. Bank stamps once in 180 ms, wager wax drips 220 ms, correct seal presses with a warm chime, false theory cracks integrity with an unmistakable label. Reduced motion replaces page movement/thread draw with instant state and outline changes.

## 8. Technical implementation boundaries

Start in [src/sim/index.ts](../../../game-portfolio/games/09-the-ninth-seal/src/sim/index.ts) and compare results with [tests/cases.test.ts](../../../game-portfolio/games/09-the-ninth-seal/tests/cases.test.ts). Authored case data and sim conditions decide visibility, score and integrity. Art cannot encode undisclosed evidence. Preserve two-record limit, local schema migration, semantic document order, keyboard tabs, touch targets, focus trapping in inspection, mute and offline local assets.

## 9. Performance and offline requirements

First launch ≤12 MiB, installed ≤35 MiB, decoded ≤90 MiB, ≤190 files, 60 fps/95th ≤22 ms. Atomically precache all dossier assets in the scoped manifest, then decode only the open records from locally available assets.

## 10. Acceptance criteria

- Open record C in the first case. The Shaw diary occupies one of two slots. Compare it to a second record, reopen from a saved comparison and verify that the same conclusions are eligible.
- At phone size, a player can distinguish record list, two selected record IDs, their comparison state, an available conclusion, stake and integrity.
- All 36 conclusion gates and bank/wager results match case-data reference actions.
- A locked conclusion shows the existing requirement or lock message. No unearned relation or answer is revealed.
- v6 and legacy saves migrate and all unlocked cases reopen offline.

## 11. Known risks and outstanding dependencies

Create every record as an original vector-and-raster desk composition from scripted paper, stamp, redaction and exhibit primitives, with per-record provenance marked `original-programmatic`; synthesize room and paper cues locally. Dense record text requires editorial content review, localisation expansion and screen-reader testing.
