# Vellum Oath — verification

Verified locally on 2026-11-30. Lint, typecheck, 24 Vitest rules tests, production build and 24 Chromium/WebKit browser checks passed. The final browser run also used `CI=1` to exercise the same bundled browser selection as hosted CI.

## Gameplay

Rules tests cover energy/action bounds, charge duration, broken-law debt, afflictions before lethal intent, all eight edicts, distinct six-rank cadences, guard/affliction combos, armor removal, upgrades/removal/routes, daily/endless milestones, duplicate reward protection and invalid saves.

Twelve legal full-campaign simulations span four schools and three seeds. The tactical policy finishes 11/12 campaigns; a clause-order battle policy using the same deck-revision choices finishes 8/12. Full traces record encounters, beats, actions, health, deck and law breaks in ignored local evidence. This comparison measures those two policies, not human skill or the impossibility of a universal strategy.

Browser play completes six-duel chapters 1, 5 and 8 through real card, seal, break and revision controls, including pause and reload mid-play. Later starts use a save earned by a complete deterministic policy journey through preceding encounters; they do not assign a win, inventory or enemy health. Final victory is earned through the browser. The browser observer is read-only.

## Resilience and visual review

Both engines verify interactive onboarding, real failure by taking undefended strikes, restart, pause/resume, persistent music/effects/reduced motion, corrupt and incompatible saves, denied storage, background suspension, offline reload, original-art cache access, waiting updates, missing/corrupt cache repair and no runtime errors. Layout checks cover 320×740 and 440×956 with touch and DPR 2. Menu, tutorial, selected hand, settings and victory captures were inspected; evidence remains ignored and is never uploaded by CI.

RAF samples and build sizes are recorded in the portfolio expansion report. These are desktop browser-emulated measurements. No physical iPhone, battery/thermal, App Store ranking or multi-hour human retention study is claimed. No Cloudflare deployment was triggered.
