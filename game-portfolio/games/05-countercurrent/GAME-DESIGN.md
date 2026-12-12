# Countercurrent — game design

## The heat

Countercurrent is a portrait river racer about reading a moving line under pressure. Each heat is a short, authored course: hold the foil on the pale current seam, steer through gates, avoid banks and obstacles, and reach the finish before the countdown runs out.

There are 18 heats across slalom, fork, and rapids grammars. They contain 8–13 gates, rocks, and moving barges, buoys, or breakers. A heat demands 82% of slalom/fork gates or 70% of rapids gates. Fork heats also require fast-lane clears; rapids require two hull bars at the finish. The campaign unlocks in order and awards medals, best times, and best scores locally. The daily current is a deterministic seed, not an endless mode.

## Chain and surge

Every clean gate extends a chain. Centre-perfect gates earn more points and charge; a fast fork line adds both charge and speed. A missed gate or hull strike ends the chain and drains charge. Charged runs can hold **Surge**: the foil accelerates but has a tighter bank margin and drains its charge. This makes a clean early line valuable later, especially on the tighter upper reaches.

Surge acceleration is time-scaled both on and off the current seam. Fork lanes have separate physical bounds, with a visible gap between their posts. A qualifying crossing exactly on the deadline counts; a late crossing reports an expired clock rather than an invented distance shortfall.

The fixed-step rules are independent of rendering. `Race` v4 records position, hull, gate state, fast-line count, chain, best chain, score, charge, surge state, and the most recent event. `step(race, input, dt, wantsSurge)` owns current, steering, collision, gate scoring, qualification, deadline, and finish resolution. It is deterministic for a seed and bounded by `validRace` before persistence.

## First touch

There is no tutorial dialog. A heat opens at a still launch line: numbered posts and inward pennants identify the next gate in the river, the rudder carries a fading drag gesture, and the first press on the rudder launches the foil. Pausing or reloading an untouched heat preserves this opening. While held, the river draws a four-second steering forecast using the same fixed-step rules as live play. It ends at the next gate or impact: a diamond predicts a clear, a cross predicts danger, and a circle marks an unfinished forecast. The helm immediately lifts 1.06× and tilts toward the finger; its grip remains inside the track. A second finger can hold Surge once charge is available.

Fork gates show their narrow vermilion fast lane beside a wider pale safe lane. The HUD exposes the fast-line target. Rapids replace that route target with a visible “keep 2 hull” condition. The countdown, required gate total, hull bars, chain, score, charge, and finish distance stay visible during play.

## Presentation and platform

The current, banks, craft and striped posts share one fixed orthographic view. Three.js draws the active glTF course and hydrofoil. The same geometry supplies the baked course and sprite poses for the Canvas renderer. Numbered pennants mark the target and the forecast ends at the predicted crossing or impact. Reduced motion keeps the course signals and removes water glints and moving spray. Four locally scored arrangements vary with charge and speed. Twelve sampled cues accompany helm, hull and race events, and each chained gate rises by a semitone.

The PWA supports portrait standalone display, safe-area insets, local save data, and a content-hashed offline service worker. v3 saves migrate earned unlocks, medals, best times, audio preferences, and run count into v4; an incompatible active race is intentionally discarded. There is no account, cloud save, analytics, advertising, multiplayer, or purchase system.

## Evidence and boundaries

The model suite verifies that passive centre steering loses every heat while a route-reading, surge-aware policy can clear the campaign. A 108-run sweep across Drifter and Bulwark, seeds 0/42/20261203, and all 18 heats cleared every run, with held steering and Surge decisions refreshed every 200 ms. This is a heuristic model policy, not a human playability study. Browser evidence, screenshots, and remaining verification status live in [TEST-REPORT.md](TEST-REPORT.md).
