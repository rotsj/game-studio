# Countercurrent — game design

## Intended experience

3D precision river racing. 25–100 seconds per race is the target session length, subject to player testing. Steer a hydrofoil through gates, moving barges/buoys/breakers, banks and rocks. Following the pale current seam builds speed. Slalom and fork heats require 70% of gates; forks also require 50% fast-lane commitments. Rapids require 55% while retaining at least two hull bars, keeping moving-water lines readable on touch without making passive centre steering viable.

## Scope and progression

18 authored parameter sets: six slalom, six fork, and six rapids heats, with 8–16 gates plus moving hazards. Three hulls trade seam acceleration, steering response and armor. Daily current deterministically remixes real route/obstacle motion.

Unlock courses in order, earn medals for clean complete-gate runs and speed, record personal best times. Daily seed offsets gates without altering the course list.

## Touch flow

Drag in the rudder zone or hold port/starboard buttons. Pointer cancellation releases steering. No acceleration button is needed. Menu → interactive introduction → play → result/retry or next stage. Pause offers resume and restart; settings and credits are reachable independently. Continue restores a valid local run.

## Systems and decisions

Three.js perspective makes approaching gates readable. Fixed-step independent rules drive velocity, seam acceleration, collisions and time; renderer state is disposable.

Current v3 profile; incompatible older profiles reset explicitly because course indices and active-race semantics changed. Race bounds, counters and course records are checked on load.

## Acceptance evidence

The unit suite compares passive center-line steering against an adapted gate-reading route policy on all 18 courses; the passive policy loses every course under multiple grammar-specific qualification failures, while the adapted policy wins each one. Browser playthroughs use the actual rudder UI to complete an early slalom, middle fork and late rapids course. This is simulation and browser evidence, not a claim that the game is inherently fun. Real-device control feel and long-session replayability still need human testing. Shared requirements are verified separately in [TEST-REPORT.md](TEST-REPORT.md).

## Deliberate boundaries

This is a complete local single-player scope. No accounts, purchases, ads, multiplayer, server state or cloud synchronization. Additional content should preserve the current rules and remain independently deployable.
