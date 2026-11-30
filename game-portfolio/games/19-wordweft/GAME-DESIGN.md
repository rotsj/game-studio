# Wordweft

A portrait crossing-word puzzle built with Vue. Fill every across/down run with a dictionary word while using each colored spool's exact letter inventory. The selected spool determines the touch letter tray; letter placement, erase, undo, pencil notes, checks and compatible-solution hints require no keyboard.

## Content and progression

120 distinct campaign fills use six crossing topologies, 9–21 active cells, and six 20-puzzle books. First Threads introduces regional inventories; Cross Stitch changes word lengths; Silver Rivets uses fixed anchors; Mirrorwork links remote cells; Vowel Garden constrains letter kinds; Masterweaves combines larger spools with anchors, mirror pairs and restrictions. Finish a puzzle to open the next. Previously solved puzzles remain available for improved seals.

Three seals require no hints or checks; two permit checks; one accepts assisted completion. There is no failure timer or paid hint limit. Daily uses the UTC date to choose one shared deterministic puzzle. Remix changes its connected letter partition and clue layout. Sprint adds a self-timed challenge; it does not lock content or impose a countdown.

The construction vocabulary contains 2,096 curated everyday words. A deterministic offline build script constructs 232 candidate grids, from which the campaign chooses 120 unique fills. Runtime acceptance uses 13,607 two-to-five-letter ENABLE words. The solver evaluates crossing words, inventory conservation, anchors, mirror pairs and letter-kind restrictions. **Any valid alternative solution is accepted.** Eight campaign puzzles have at least two solutions in the bounded audit; no uniqueness claim is made.

## Save and lifecycle

Versioned local saves preserve partial boards, pencil notes, undo history, active time, seals, best times, daily records and independent audio preferences. Puzzle definitions are reconstructed and compared on load; malformed or modified content recovers safely. Hidden/page-exit state pauses the timer. Music and sound use local Web Audio synthesis. All gameplay and word data ship in the production offline cache.

## Depth boundaries

The progression changes deduction constraints and topology, rather than only relabeling a fixed grid. Unlimited seeded partitions provide replay, but reuse the authored crossing-grid library; they are not claimed to be infinitely many new words/layouts. Automated solving and touch-entry tests prove consistency and completion, not human enjoyment or measured hours of human play.
