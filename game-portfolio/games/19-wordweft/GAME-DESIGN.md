# Wordweft

Wordweft is a crossing-word puzzle played from regional letter spools. Select a grid cell, then weave from its exact regional letter spool until every across and down run is a valid offline dictionary word. Pencil notes, undo, checks, and compatible-solution hints remain available by touch.

## Core loop

Every stage has a stitch budget. Letter placements, corrections, checks, and hints cost stitches; pencil marks are free. Completing a crossing word pays a rising chain multiplier, while a correction or assisted action breaks the chain. Completing the puzzle before the last stitch grants a leftover-thread bonus. Spending the final stitch without a completed weave unravels the stage; retry creates the same deterministic weave immediately.

The 120 campaign weaves still progress through six 20-stage books: First Threads, Cross Stitch, Silver Rivets, Mirrorwork, Vowel Garden, and Masterweaves. Each book introduces the existing inventory, anchor, mirror, and letter-kind constraints. Stage variants cycle through Open Shed, Tight Warp, and High Tension, with less slack and stronger word rewards. Later books further narrow the spare-stitch allowance. Completing a stage opens the next; replaying solved stages can improve seals.

Daily remains a UTC-date deterministic shared weave. Remix generates a fresh connected spool partition. Sprint is a self-timed run. These modes preserve the same authored 120-puzzle library and dictionary constraints.

## Content and acceptance

The campaign uses 120 authored fills chosen from the shipped crossing-grid library. The runtime checker evaluates region inventories, crossing words, anchors, mirror pairs, and vowel/consonant restrictions against the offline ENABLE lexicon. Any solution that satisfies those rules is accepted; a player is never required to reproduce one authored fill exactly.

## Save and offline play

Versioned local storage preserves the current board, move budget, score, chain, rewarded crossings, pencil notes, history, seals, best times, daily records, and audio/reduced-motion preferences. Older compatible saves are upgraded on load. The PWA ships its game data and icon assets locally, with no remote fonts, scripts, artwork, or gameplay services required.
