# Rookwake — the coast stays alight

## Core decision

The rook can sail up to four unobstructed squares horizontally or vertically. Lanterns are picked up only when it lands. Collect every light, then reach the lighthouse within a finite tide budget. Three hull points provide room for calculated risk.

A safe detour consumes scarce time and breaks the lantern chain. A direct run preserves escalating rewards but may land inside the next storm strike. Because storm locations are telegraphed, the consequence belongs to the player's choice.

## Chain and scoring

Consecutive pickups score 100, 200, then 300 points; further consecutive pickups stay at 300. Reaching the third pickup earns one ward and one extra tide move. Taking a non-pickup action resets the chain. Unprotected damage breaks the chain before a new pickup is counted. A previously earned ward absorbs a strike, preserving a pickup chain; wards do not stack beyond one.

The lighthouse opens after the last pickup. A successful rescue adds 50 points per remaining effective move, shown on the result receipt. Three-star rescue: at least two hull remaining, best chain at least three, and at least one move to spare. Two stars require at least two hull remaining; other wins earn one.

## Escalation

18 authored finite watches replace the former 30 loose generated operations. Salt Quay introduces routes and sparse threats. Gale Reach sweeps a row with one gap. Storm Shelf threatens crossing rows and columns. Later charts use unique wall/lantern/exit geometry and up to six lanterns. Completing a watch unlocks the next; all unlocked watches can be replayed for citations.

The opening watch has no damaging storm. Its intended four-action route is C1 → C3 → E3 → E5 → E6 (board rows counted from the bottom). It demonstrates a complete three-pickup chain before the lighthouse finish. Later charts demand detours, deliberate waits, or ward use.

## First contact and controls

Fresh launch opens directly onto the playable chart. An illuminated first lantern and looping ghost gesture indicate the first move. The gesture disappears on the first screen touch. Every tile reacts immediately on press. The held destination displays a dotted route, a ghost rook and a concise consequence preview. Pointer release commits once; cancellation does nothing.

There are no instruction modals. The goal is represented by lantern pips leading to the lighthouse. Hull, remaining moves and the three-step chain occupy separate stable areas. Threats use both hatching and an exclamation marker. Empty reachable tiles use diamond marks.

## Failure and return

The tide or hull can end a watch. The result reports the remaining objective, including a one-move near miss when the open lighthouse is reachable. Retry immediately creates the same deterministic watch with no transition delay or menu. Pause, settings and the voyage chart preserve progress. The final lighthouse closes the campaign with a dedicated ending.

## Verification

Pure-model tests verify legal lines, storm/ward/chain ordering, scoring, terminal states, save validation and campaign solutions. Browser tests use actual touch input to complete the authored campaign, hold before releasing, cancel a drag, restore a chain after reload, lose near the lighthouse, and measure retry-to-next-frame latency. See TEST-REPORT.md for measured results and device limitations.
