# The Ninth Seal — game design

The campaign contains 12 finite authored dossiers, 72 evidence records, 36 conclusions, authored record relationships, and authored contradiction explanations. Cases cover authorship, motive, access, routes, altered objects, mechanisms, chronology, and exclusions. Correct answers vary in position.

## Core loop

1. Open a record from the binder pinboard. The opening pair in dossier one is visually cued without instruction text; holding a record previews where it will land in the deduction drawer.
2. Keep up to two opened records on the desk and inspect their relationship in Compare.
3. Select a conclusion. Its theories remain unavailable until all required evidence has been read.
4. Choose whether to protect the current stake, take a higher-risk wager, or preserve the chain into the next conclusion and dossier.

The absence of a tutorial modal is intentional. The first valid pair uses a pulsing evidence border and a diegetic ghost hand; the opening action gives the result directly through movement, card lift, and evidence-slot preview.

## Risk, combo, and acts

Each correct deduction adds its stage base value multiplied by the current chain, capped at ×5. A correctly solved dossier carries that chain onward, so clean consecutive cases make ×4 and ×5 reachable. Banking moves the unsealed stake into protected distinction and resets the chain. Wager doubles the next correct deduction, but any wagered false theory consumes two integrity.

| Act | Dossiers | Integrity | False-theory pressure | Base value | Close bonus scale |
| --- | --- | ---: | --- | ---: | ---: |
| Open files | 1–4 | 3 | First error costs 1, later errors cost 1 | 100 | 1.0 |
| Pressure files | 5–8 | 3 | First error costs 2, later errors cost 1 | 125 | 1.25 |
| Sealed files | 9–12 | 2 | Errors cost 1 | 150 | 1.5 |

Finishing a dossier banks its remaining stake and awards a close bonus based on unused integrity and records left unread. This creates a deliberate trade-off: read broadly for certainty, or close with fewer records for a larger bonus.

At zero integrity the dossier ends immediately with an authored contradiction and a retry. The retry restores the score checkpoint from the start of that dossier, clears that dossier's stake/chain/wager, and keeps distinction earned in prior dossiers intact. It cannot be used to farm a dossier score.

## Progress and persistence

Completing a dossier unlocks the next authored file. The final dossier ends the campaign and records best distinction separately from banked score. Revisiting unlocked files starts a new independent pass over known material.

Local save schema v6 validates the active file, evidence, conclusions, campaign unlocks, scoring, integrity, and retry checkpoint. It migrates v4 and v5 saves and retains their best distinction and unlock progress; older save schemas retain those two campaign-level values. Separate sound and motion preferences are also stored locally. If storage is unavailable, the current session continues in memory.

The game is deliberately finite: there are no procedural dossiers, unlimited generated puzzles, accounts, or network services.
