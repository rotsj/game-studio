# Mothline

**Production specification** · `07-mothline` · `/games/mothline/`

[Gameplay assessment](../games/07-mothline.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Keep socket placement, Amber/Moon/Prism lamps, branch upgrades, Replant refunds, wave release, five moth types/resistances, resonance chain, lured-wave risk, leaks, twenty gardens/four routes, deterministic 50 ms combat ticks, v3 profile and public route `/games/mothline/`.

## 2. Target player experience

Defend a midnight botanical conservatory where each lamp is a purposeful little machine and every moth’s route and resistance can be understood before a wave starts.

## 3. Artistic direction

Make a jewel-box nocturne of deep leaf green, peacock blue, amber, lunar white and prism magenta. Gardens use layered botanical cut-paper shapes, while moths are natural-history silhouettes with luminous wing markings. Reference *Kingdom Rush* for readable lane defense and *Botanicula* for strange garden character. At 390×844, resource/wave bar takes 64 px, route board takes 430 px, selected-socket inspection 96 px, and lamp cards a fixed 132 px thumb rail. Desktop gives 820 px board with right build ledger. Range, resistance and leak route use icon/pattern/text alongside hue.

Give the garden a high fixed viewpoint. Amber leaves a burnt vein, Moon a round unwinding lure ring, Prism a straight split beam. Cut a different leading wing edge for each moth type. Use a book serif (Spectral) over the dark flower borders and a clean sans for the wave count.

## 4. Target technology and justification

Adopt PixiJS as the primary sprite view over the unchanged TypeScript/Vite simulation kernel. PixiJS supplies sorted layered nocturne planes, pooled late-wave moth/beam/pollen sprites and alpha masks for lamp light without asking Canvas code to emulate a scene graph. Adapt the current Canvas view into an asset-backed fallback using the same atlas frames, garden plates, path overlays and DOM HUD. Load PixiJS as a local bundled ES module through the strict-CSP initialization pattern used by Dreadkeep, with no CDN, eval, Wasm or policy change.

## 5. Screen composition and interface

The board remains primary during a wave. At 320×568, make the board 300 px tall, collapse cards to icons and expose selected lamp details in a single bottom sheet. Build cards collapse to a 56 px rail when combat starts, while socket inspection stays anchored beneath the selected socket and never covers its path.

## 6. Asset inventory and production

Each of the four route forms across twenty gardens gets a 90-second nocturne arrangement with greenhouse insects, leaf movement and distant water, plus a denser wave stem that starts only when the simulation starts a wave. Deliver the listed lamp and outcome cues with 2–3 variants, and add named branch-upgrade, lured-wave-confirm, first-leak, victory, loss and petal-award Ogg events. Every event maps to an existing kernel transition.

| Collection | Production requirement |
| --- | --- |
| Garden atlas | Four 2048×1536 AVIF garden plates, 20 1024 px level plaques, five path overlay SVGs and six transparent 2048 px foliage layers. Supply Pixi texture atlas metadata and matching Canvas source rectangles. Original illustrated delivery. |
| Units | Three lamp families at base plus three branch levels, five moth families with resistance/elite states. Deliver 384 px 8-frame idle/fly/hit WebP atlas cells, named frame metadata, 64 px fallback sprites and SVG resistance markers. Pool every moth/beam instance, including late lured waves. |
| Effects/UI | 32-frame 512 px beam, pollen, glow and leak atlas, socket/range SVGs, 24–64 px build icons and local OFL fonts. Pixi alpha masks constrain lamp light to garden geometry, while Canvas uses pre-baked light wedges. |
| Audio and music | Synthesize 14 discrete 48 kHz Ogg effects for socket select, card pickup/cancel/place, each lamp family fire, resistance, kill, resonance tier, leak, Replant, wave release, reward, victory and loss. Four 90 s garden ambience/music pieces supply idle and wave stems with loop points. Integrate every cue from kernel event IDs with local mixer/mute and retain generator/stem manifest. |

Deliver an ID map from the five moth types to wing silhouette, resistance mark and flight loop. For each lamp branch, supply idle/active heads at the same pivot as its socket. A preview mask and the real firing mask both use rule-space range.

## 7. Animation and audiovisual feedback

The final moth death waits for the terminal tick before victory bloom and petal cue. First leak gets a clear warning, subsequent leaks avoid stacked notification noise, and loss has a separate wilt/retry state. Branch upgrade, Replant, lured-wave confirmation and garden unlock each have distinct state-specific feedback.
Tap socket gives 90 ms ring and board-highlighted range. Dragging a lamp shows cost, legal socket and live range without placing. Cancellation leaves no state. Placement plants in 160 ms. Beams interpolate from tick events with pooled sprites, hits pulse target in 80 ms, resistance displays a brief shield glyph, and kills feed a capped, labelled resonance counter. Branch upgrade shows its precise new range/effect badge, Replant refunds with a 120 ms uproot, and lured-wave confirmation previews reward/enemy increase before commit. Wave release closes the build rail and 300 ms opens garden petals. Leaks trace their final route and immediately update chain. Victory awards petals only after the actual terminal tick, while loss uses a distinct wilt state. Reduced motion removes pollen travel and retains projectile/target state.

## 8. Technical implementation boundaries

Start in [src/rules.ts](../../../game-portfolio/games/07-mothline/src/rules.ts) and compare results with [tests/determinism.spec.ts](../../../game-portfolio/games/07-mothline/tests/determinism.spec.ts). The 50 ms combat tick and kernel actions remain authority. Source and regression anchors are `src/rules.ts`, `src/sim/kernel.ts`, `src/garden-view.ts`, `src/main.ts`, `tests/determinism.spec.ts`, `tests/rules.test.ts`, `tests/gameplay.spec.ts`, `tests/overhaul.spec.ts` and `tests/policies.ts`. Do not make animation durations gate placement, upgrades or wave speed. Preserve local profile, drag/cancel semantics, keyboard alternative, 48 px controls, visible focus, mute, contrast, strict CSP adapter and scoped service worker.

## 9. Performance and offline requirements

First launch ≤10 MiB, installed ≤28 MiB, decoded ≤72 MiB, ≤165 files, 60 fps/95th ≤24 ms during a lured wave. Atomically precache Pixi and Canvas assets in the scoped manifest, while decoding only the active garden. Cap pooled sprites/effects, use batch-friendly atlases and drop decorative pollen under reduced motion. Canvas fallback must render an active garden, wave, lamp mask substitute and resistance markers before play enables.

## 10. Acceptance criteria

- From a new opening garden, place the indicated Amber lamp. Save state must contain the same level-one lamp in slot five. Replay its first wave with and without the light mask and compare target, leak and resource histories.
- A player can name path, selected socket, lamp cost/range, incoming moth resistance and wave status at 390×844.
- All five resistance interactions, branches, refunds, lured wave and 50 ms combat outcomes match seeded reference runs.
- Drag cancellation cannot spend light or alter a socket.
- Pixi and Canvas fallback consume the same simulation snapshots, sprite frame IDs and range/path coordinates for a seeded late lured wave.
- Twenty gardens and v3 progression work offline with reduced motion/effects enabled.

## 11. Known risks and outstanding dependencies

Produce unit, lamp and foliage masters from editable vector silhouettes, procedural wing patterns and seeded garden texture layers, then render WebP atlases and synthesize moth/lamp beds locally. Effect density must be profiled on a full late lured wave, including colourblind resistance identifiers.
