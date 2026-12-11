# Bellwether — game design

## Intended experience

Rhythm and memory. 45–90 seconds per phrase is the target session length, subject to player testing. Watch and hear a phrase, then return it on three bells. Timing determines resonant/in-time grades and combos. The phrase shifts bell pitch each round; six misses end a normal performance.

## Scope and progression

30 original phrases across pulse, offbeat, chord, hold, call-and-response and mutation families; three adaptive rounds each; practice and daily signal. Each family has five authored rhythm/rest/accent variants. Chords require two distinct pads inside a 120 ms window; holds must release within 180 ms of their authored tail.

Three accuracy medals per phrase and best scores unlock the next movement. Practice slows tempo and removes failure. Daily wind generates a seeded phrase.

## Touch flow

Three large bottom pads; visual timing cues duplicate musical information. Practice all three bells during onboarding. A latency-offset slider supports personal calibration. Menu → interactive introduction → play → result/retry or next stage. Pause offers resume and restart; settings and credits are reachable independently. Continue restores a valid local run.

## Systems and decisions

Canvas 2D is sufficient for the small kinetic score. Timestamp-based independent judgment drives the score, with locally rendered bell samples and family room performances played through Web Audio.

Current v4 profile migrates v3 records/preferences and resets the incompatible active run. Timing and pending input state are validated.

## Acceptance evidence

Perfect timing simulation completes every phrase and representative daily remixes, whose whole-phrase transposition preserves chord pads and hold/tap overlap. Tests cover early and overlong holds, staggered and released chords, and actual concurrent browser pointer paths. The strike line and movement card provide visual learning with sound off. This does not establish accessibility, subjective musical satisfaction or replay-session length on a physical phone. Shared requirements are verified separately in [TEST-REPORT.md](TEST-REPORT.md).

## Deliberate boundaries

This is a complete local single-player scope. No accounts, purchases, ads, multiplayer, server state or cloud synchronization. Additional content should preserve the current rules and remain independently deployable.
