# Crown & Consequence

**Production specification** · `14-crown-and-consequence` · `/games/crown-and-consequence/`

[Gameplay assessment](../games/14-crown-and-consequence.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Keep 120 petitions, six eras, four powers, finances, relationships, flags, debts, delayed consequences, successors, 12 recurring characters, conditional variants, traits, legacies, revisits, daily and persistent-memory endless. Preserve drag/tap choices, deterministic rules, dynasty save and endings.

## 2. Target player experience

Make every decree feel like a private audience in a living court, where a beautiful petition and a quiet familiar face can still carry a long political cost.

## 3. Artistic direction

Adopt illuminated marginalia meeting late-medieval court portraiture. Ivory vellum, indigo, vermilion, wax red and tarnished gold record history. *Reigns* is relevant for decisive card reading and *Pentiment* for historically textured marks, without copying assets. Use an original blackletter-inspired display only for era headers and an accessible serif for petition copy.

Face each petitioner at seated eye level across the desk. A heraldic shape silhouettes each power behind the portrait, with a flat writing surface reserved for the choice text. Use a generated initial on each era opening, Crimson Text for petitions and a clean sans for exact treasury and faction changes.

## 4. Target technology and justification

Keep Svelte/Vite. Petition state, drag capture and reactive consequence panels map directly to the existing component. A new renderer would not improve narrative pacing.

## 5. Screen composition and interface

At 390×844, calendar/treasury and four compact heraldic power meters occupy the top safe band. The petitioner portrait and card take central 62%, while left/right choices sit at the thumb zone. A delayed-consequence seal appears under the affected meter and expands on hold. Desktop presents chronicle beside the petition. Meters use crest, label and direction arrow in addition to colour. Swipe threshold, cancel and selected-choice focus remain explicit.

**Compact portrait.** At 320 px wide, use a 288 px petition with the four powers in a 2×2 labeled strip and 48 px explicit left/right choice affordances.

## 6. Asset inventory and production

| Collection | Requirement |
|---|---|
| Court cast | 12 original bust illustrations at 768 px, 24 conditional costume/expression overlays, idle blink and speaking 6-frame loops. Locally generated SVG/raster character layers. |
| Era settings | Six 1920×1080 painted court backdrops, foreground desk and weather/time variants. Texture layers remain locally bundled. |
| UI | SVG crest set, wax seals, paper 9-slices, 32 px consequence icons and accessible numeral set. Hand-authored vector components. |
| Audio | Six restrained Ogg court ambiences, character arrival, quill, seal, choice and consequence Opus cues, plus era themes. Original local synthesis. |
| Dynasty ledger | Draw eight trait badges, sixteen legacy seals and a set of annotated due-date ribbons for the 26 delayed consequences. Supply a 32/64-unit SVG set and 256 px wax impressions keyed to content records. Set petition, promise and consequence texts live so the image never leaks an unrevealed outcome. |

**Music and ambience.** Six 50 s Ogg/Opus era themes crossfaded on era change. Six 45 s court ambience loops on petition view. 36 mono Opus quill, seal, crest and consequence effects trigger from returned rule events. Synthesize original score and Foley locally. Thread a descending three-note royal motif through six arrangements, from bare-viol to court-ensemble timbres. Use a single dry seal strike when debt comes due and reserve the unaccompanied motif for succession.

**Interface assets.** License local OFL serif/body and display-blackletter-inspired WOFF2. Deliver SVG crests, wax seals, paper panels and focus/pressed variants from editable vectors.

## 7. Animation and audiovisual feedback

Card tracks drag live without committing rules. At threshold it reveals the existing choice text and crest. Release dispatches once, card exits in 220 ms, quill stroke lands, meters update together, then a queued consequence seal appears if applicable. Familiar characters have blink/breath idle. A reign-ending meter gets 350 ms of heraldic collapse after state resolves. Reduced motion fades cards and suppresses parallax.

**Event sequence.** Petition arrival opens with a parchment slide and character cue, drag threshold exposes the actual choice seal, commit draws a quill after dispatch, delayed debt uses a wax crack and low sting when due, succession turns the portrait page, and a collapsed faction extinguishes its crest before the ending state.

## 8. Technical implementation boundaries

Maintain current action, delayed-effect ordering, seed, kernel save and all dynasty fields. Do not make a portrait or animation imply a faction result before the rules return it. Keep relative assets, offline worker and touch/keyboard access.

`src/App.svelte` owns gesture/save keys `crown-and-consequence-save` and `crown-and-consequence-audio`, `src/rules.ts` owns outcomes, `src/content.ts` petitions, and `src/sim/kernel.ts` persistence.

## 9. Performance and offline requirements

First launch ≤12 MiB, installed ≤22 MiB, decoded portrait/background memory ≤48 MiB, ≤150 files, 60 fps dragging and ≤80 ms decision acknowledgement. Load era art on entry and retain only current/next era.

## 10. Acceptance criteria

- Accept the first left petition. The saved decision count goes from zero to one. From a later save with a pending consequence, confirm the same affected power and successor on reloading before its due year.
- Every petition/variant has an assigned character, setting or icon treatment and readable choice outcome.
- Four powers, treasury, pending seal and current era remain readable in portrait during a drag.
- A saved dynasty restores delayed effects and reaches identical endings/daily results.
- Full portrait, keyboard selection and reduced-motion flows work offline.

Preserve `tests/gameplay.spec.ts` six-era/delayed-consequence and cancelled-swipe assertions, `tests/legacies.test.ts`, `tests/determinism.test.ts`, `tests/smoke.spec.ts` and `tests/screenshots.spec.ts`. Add 320 px checks that no meter or choice clips and save reload retains queued effects.

## 11. Known risks and outstanding dependencies

Author the court cast from modular SVG facial, costume and heraldic layers keyed to revealed petition state, and synthesize the era arrangements and Foley with local oscillators/noise. The 120-petition content audit must map each variant to art without falsely implying unavailable information.
