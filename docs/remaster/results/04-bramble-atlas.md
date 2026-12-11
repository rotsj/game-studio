# Bramble Atlas · Phase 3

The remaster keeps the twelve-trail expedition, its three folios and its v5 profile at `/games/bramble-atlas/`. The playable desk combines a three-plane woodland, a live intent plaque and a hand of illustrated specimens. The small-screen hand shows three cards at a time, supports horizontal swiping and has an explicit paging control. The desktop desk fits five cards.

## Play and presentation

- Each of the 30 card IDs has a full 768 × 1152 painted plate, a smaller hand mount, a family frame and live cost and action text. Holding a page projects the actual rules result above the hand. Release commits once. Sliding away, cancellation and secondary touches leave the run untouched. Keyboard play restores focus to the next surviving page.
- Four guardian sets and a Root Howler set have 1600 × 1200 portraits plus six-frame, 1024 px idle, attack and hurt clips. The four biomes have distinct pigments, foreground plants and layered terrain. The creature moves within the plate. HP, intent and status remain on paper. Pause and reduced motion select still portraits.
- A 180 ms play mark, 220 ms Bloom, strike, protection, dusk warning, route selection and settlement each have a visible response. End turn shows its actual spirit cost, dusk loss or encounter clearance before commitment. The cover and PWA icon now use the same fieldbook palette.
- Thirty local Ogg cues and eight synchronized 90-second streams supply four exploration arrangements and their combat parts. The music crossfades at phase boundaries and ducks around consequential sounds. Short sounds use bounded Web Audio voices. Long stems stream locally to avoid retaining eight decoded songs. Music, sound and motion retain the existing preference keys.

## Gameplay and persistence

The game’s rule definitions, content, seeded PRNG, EngineHost, score, retry state, v5 schema and migration code are unchanged. The portrait, card, map, result and audio components consume immutable run snapshots. A restored trail compares equal before and after the next play or end turn, including its deck order, RNG, intent and dusk counter.

A touch regression in the previous presentation could send the release click to a different button after the hand disappeared. Replaying the original checkout at seed 83491 produced an automatic **skip reward** when Rose ward cleared trail one. The new input boundary consumes the compatibility click. The three victory tests now compare every real touch to the independent rules and use their three known victorious fixtures (83685, 83588 and 83491 for Keeper, Wayfarer and Herbalist respectively). A separate regression retains the original Keeper seed 83491 and verifies its true final-guardian loss with two foe HP, then compares its retry to the pure checkpoint. WPE’s full-volume and screenshot scenarios have longer overall automation deadlines for software rendering at DPR 2. Each full-volume run compares over 100 real touches to the rules. The retry-to-paint assertion retains its original limit.

The standalone worker verifies each member of its atomic precache using SHA-256. Hash-verified matching tolerates a different `Vary: Origin` between an install request and a module reload. An earlier cold-to-offline test exposed a blank page on that header variant. Navigating away from a stale cover also no longer overwrites a newer profile stored by another page.

## Assets and validation

| Check | Result | Production budget |
| --- | --- | --- |
| Cold launch at five viewport sizes | 0.88–2.54 MiB of local HTTP response bodies served by the time the cover action became visible, including concurrent install requests | ≤9 MiB |
| Installed payload | Standalone 8,112,283 bytes across 171 files. Assembled 8,120,496 bytes across 172 files, including its worker and 171 scoped cache entries | ≤25 MiB, ≤180 files |
| Active decoded imagery | 24.85 MiB for the seven-card final encounter, calculated from full RGBA dimensions and every frame of each mounted image | ≤80 MiB |
| Final encounter frame cadence | 16.7 ms median and 16.7 ms p95 over 120 consecutive frame intervals in headless Chromium at 440 × 956, DPR 1 | 60 fps, p95 ≤24 ms |

The 116 illustration, animation and interface files occupy 5,870,510 bytes. The 38 Ogg files occupy 1,771,212 bytes. Four local font subsets and their two OFL notices occupy 78,560 bytes. The decoded-asset estimate excludes browser compositing surfaces and operating-system memory. The biome planes shift during a held forecast. On entry, the journal and still portrait paint before the guardian starts moving. The repeating grain is a 469-byte raster tile and the hand decodes asynchronously. A single-thread WPE stress run previously exceeded the 300 ms retry-to-paint limit. After those refinements, the four-thread WPE software renderer passed the original timing assertion three consecutive times, including a 105 ms retry. [Browser measurements](04-bramble-atlas/validation.json)

Lint, TypeScript, all 23 Vitest cases and the production build passed. All 32 browser tests passed in one run, 16 in Chromium 156 and 16 in WPE WebKit 27.2. They cover the three complete volumes, loss and deterministic retry, interrupted inputs, all 38 audio assets, save continuity, waiting updates and online cache repair. Retry to paint measured 30.8 ms in Chromium and 114 ms in WebKit. The assembled-subpath check restored the v5 state offline and loaded all assets under the game scope with zero captured runtime or CSP errors. The hand, forecast and turn action were reviewed at five sizes, from 320 × 568 to 1440 × 900.

Artwork, dimensions, hashes, provenance and reproducible recipes are in the [production source directory](../../../asset-production/bramble-atlas/remaster/). The [game license notice](../../../game-portfolio/games/04-bramble-atlas/ASSET-LICENSES.md) covers the original work and the bundled Neuton and Source Sans 3 fonts.

## Visual review

The first browser pass showed clipped plant tips in the wide hand, a cut-off action at 320 × 568 and empty paper above the hand at 390 × 844. The first refinement mounted the full specimens, added engraved type-specific frames, reserved a 48 px turn action, exposed paging and used the free space for the predicted result. The second pass corrected narrow, stretched mounts, separated status from the selected-card text, and revised the guardian plates with rooted silhouettes, face detail and river-bank depth. A small screen derivative now serves the held thumbnail and quiet landscape. The head, threat, cost and results stay readable without watching the artwork move.

[Original opening](04-bramble-atlas/before.png) · [320 × 568](04-bramble-atlas/play-320.png) · [390 × 844 held forecast](04-bramble-atlas/play-390.png) · [440 × 956](04-bramble-atlas/play-440.png) · [1280 × 720](04-bramble-atlas/play-1280.png) · [1440 × 900](04-bramble-atlas/play-1440.png) · [Final guardian](04-bramble-atlas/last-guardian.png) · [Four portraits](04-bramble-atlas/guardians.webp) · [Outcomes](04-bramble-atlas/outcomes.webp)

Physical iPhone timing, installed-iOS safe areas, OS memory pressure, and headphone and speaker mix checks remain unmeasured. Guardian motion uses anchored cut-paper poses. Shared arcade infrastructure needs no changes for the assembled route and offline behavior measured here. If aggregate hosting starts emitting a varying Origin header on static assets, the shared worker can adopt the same digest-verified variant matching as the standalone worker.
