# Velvet Vault

**Production specification** · `25-velvet-vault` · `/games/velvet-vault/`

[Gameplay assessment](../games/25-velvet-vault.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve the five dice, held indices, three contract offers, assessed minimum plus family pattern, recast limits and exact pre-cash payout or heat. The first hand is 2/2/3/4/5. Cooling, loss at ten heat, streak up to 4× and unused-recast bonus remain unchanged. Preserve three escalating four-vault districts, 48 treasures in six families, two purchased support slots, starting-tool unlocks at 12/24/36 distinct recoveries, daily seed/starting rules, endless and career ledger.

## 2. Target player experience

The pleasure is in spotting a profitable hand before touching anything. Make a locked die feel firmly clamped to the felt, and let the next offered treasure be sufficiently distinctive to recognize later behind the glass of the collection case.

## 3. Artistic direction

Build an original midnight auction room seen overhead. The cloth pile runs diagonally in dark emerald (#0d241c, #16382c). Bone (#f6eedc) carries the pips, champagne gold (#e6b84c) the locks, and laser red (#e63946) the numbered heat rail. A hard strip of light grazes the raised edges of the selected object. Each of six collections gets its own photographic discipline: framed gallery, die-struck mint, glass observatory, paper archive, botanical specimen or casino inlay. Set item names in a high-contrast Didone and targets in monospaced figures.

## 4. Target technology and justification

Retain DOM buttons and SVG marks. Generate still dice renders and all six pip faces from a deterministic local mesh, material and fixed-light recipe, allowing convincing light and a short authored tumble at the exact final value. A live rigid-body solver could report a visible face at odds with the seeded roll. Use stable button elements for each die and swap state art on those elements.

## 5. Screen composition and interface

At 390×844, place ten heat notches and district in the top 80 px. Three compact offer tabs sit above a 210 px showcase with the selected treasure, pattern, current total and payout. Give five dice one row of ≥48 px targets and display a lock collar below each. Put two tool slots above separate Roll / Cash In buttons. At 320×640, reduce the art crop and keep all five dice in one row. On desktop keep the tray near its physical scale and open the collection in a side cabinet. The menu is a closed case, the results an itemized auction ticket.

## 6. Asset inventory and production

| Delivery | Required variants and integration | Production source and runtime target |
| --- | --- | --- |
| Treasury | One individually identifiable illustration per contract ID (48), including its small catalog silhouette and six family plaques. Avoid eight identical icons per family. | Generate each object from contract-ID-specific SVG/mesh, material and fixed-light parameters. Export 320–480 px transparent WebP plus 96 px thumbnails packed by family. |
| Tray and dice | Baize and brass trim, three district lid inserts and one title case, six die faces, clamp open/closed, 6-frame blur strip leading to any face. Lock has a mechanical bar under the pips. | Generate cloth, metal and dice layers from local procedural textures and deterministic off-line rendering. Export 768×1024 WebP plates, 128 px faces and a ≤1024² alpha strip indexed by face. |
| Set dressing, tools and UI | Four support tools, six contract rules, ten-notch heat scale, payout stamp and hold/fail labels. Frame for collection and score receipt. | Draw line cuts as 32/48-unit SVG, 256 px stamp atlas. Set labels in system Didot/Georgia and system mono with tabular digits, never baked into the object. |
| Heist Foley | Three recast rattles, two latch clicks, clamp release, drawer open, miss/alarm, clean cash and consecutive payouts. A 25 s projector/room loop under quiet decisions. | Synthesize dice, cloth and mechanism resonators into mono 48 kHz sources and local AAC banks. Single cue for an accepted roll regardless of dice count. |
| Score | Three 45–60 s muted jazz cues for the district progression with a shared pulse and two short receipt endings. | Generate local piano-like, brushed-noise and bass-resonator parts, then encode stereo AAC at 128–160 kb/s. Duck room and score under heat warnings. |

## 7. Animation and audiovisual feedback

| Trigger | Response and sequence |
| --- | --- |
| Pick contract / preview cash | Change the display stand over 120 ms and show both pattern and total results immediately. Hold previews actual payout or miss heat. Cancel or leave releases the preview without settlement. |
| Lock / unlock / roll | Finger-down indents felt. Commit closes the bar under only that die and clicks once. A roll blurs only unlocked faces for ≤140 ms. Show the real next total immediately and end on the saved faces. All-locked gives inline reason and spends nothing. |
| Miss / heat / fail | Print actual heat increment on the new offer and extinguish the chain. Cross-hatch each gained notch. At ten, freeze the bill and reveal Case closed. No alarm strobe. |
| Cash / streak / district | Authoritative gain appears at once. A gold clasp and 170 ms stamp move to the secured album. Annotate unused-recast bonus, multiplier and cooling from the settled values. Change the lid insert on entering a new district and display its new recast cost. |
| Fence, equip, collection, retry | Tool purchase locks into an open slot after score deduction. Show the reason when unaffordable/full. Display the recovered object and next unlock count. Retry replaces only the run dictated by mode. |

With reduced motion, snap only the unlocked dice to their returned faces. Locks retain their bars, and the assessed total and heat update without a tumble. Preserve focus on the chosen die.

## 8. Technical implementation boundaries

In `game-portfolio/games/25-velvet-vault/`, use `src/rules.ts` for assess/roll/chapter and `src/sim/kernel.ts` for authoritative actions. Keep restore and career writes in `src/session.ts`, keys `velvet-vault-save-v2`, `velvet-vault-kernel-v1`, `velvet-vault-career-v2` and `velvet-vault-settings`. Adapt `src/main.ts` and `src/art.ts`. Hold feedback cannot consume RNG, and a completed CSS animation must never cash a second contract.

## 9. Performance and offline requirements

First play ≤2.6 MiB, installed scope ≤18 MiB, resident textures ≤32 MiB, ≤130 emitted files. Target 60 Hz with p95 ≤18 ms during rolling and collection scroll. Decode up to three full treasure images plus visible thumbnails. Use the complete scoped cache so a previously unseen object and the last district cue open offline.

## 10. Acceptance criteria

- Lock a die in the opening pair, switch offers and cancel a held cash. No recast, heat, score or next roll changes. Lock all five and attempt recast. Then compare a partially held recast with the deterministic fixture.
- Stage a clean cash, missed claim at nine heat, district boundary, two filled tool slots and repeated treasure. Confirm assessed figures, resulting ledger and unlock counters after an offline restart.
- Inspect all 48 treasure thumbnails in the gallery and all six die faces in grayscale. Focus remains on the same die after toggling it. Reduced motion shows the new roll and heat with still labels. Exercise rules, determinism, session and velvet browser cases.

## 11. Known risks and outstanding dependencies

Generate every contract object from original family-specific vector and procedural material recipes, render deterministic dice faces and blur strips offline, and synthesize cloth-damped dice, latch and jazz-loop stems locally. First approve the smallest Gallery/Mint pair and pips over dark felt at 320 px. Test large-type overflow of high multipliers and loss previews before final composition.
