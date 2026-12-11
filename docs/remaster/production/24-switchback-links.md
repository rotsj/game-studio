# Switchback Links

**Production specification** · `24-switchback-links` · `/games/switchback-links/`

[Gameplay assessment](../games/24-switchback-links.md) · [Production standard](../PRODUCTION-STANDARD.md) · [Asset delivery](../ASSET-STRATEGY.md)

## 1. Gameplay preservation contract

Preserve 48 holes, six terrain families, standard and alternate tee records, clubs/bag of three, medal improvements and six-hole UTC Daily with starter bag. Keep the 320×430 logical course, accepted start distance (40 units), pull opposite launch, eight-unit cancel threshold, fixed 60 Hz trajectory, preview, moving bars and wind. Cup capture requires a distance within 11 and speed ≤2.1. Water crossing, Skip, resting lie, retry at par+4 and token accounting stay as implemented.

## 2. Target player experience

Let a player feel the difference between planning a bank on clipped turf and sending a Skip across water. Before release, the bank face and the predicted line should agree with what the player expects to happen. A missed cup at speed should read as a fast pass, even with sound muted.

## 3. Artistic direction

Art-direct each hole as a printed groundskeeper’s plan seen from directly above. Ivory stock (#f7f5ee), dark clubhouse ink (#183024), mowed green (#2d7a47) and a pin red (#d44d27) give a white dimpled ball a clean outline. Raked sand uses comb marks, ice has hairline facets, water has nested contour lines, banks have a black bevel and wind has repeated directional vanes. Sun arrives from upper left. Confine long flag and clubhouse shadows to non-playable margins. Use a serif course name and monospaced strokes, wind and lie. Golf Peaks provides a reference for fitting an entire legible hole on a phone. Keep authored layouts and original terrain art. [Game reference in the existing direction](../../../game-portfolio/games/24-switchback-links/ART-DIRECTION.md)

## 4. Target technology and justification

Keep Canvas 2D for a plan assembled from authored texture tiles, ground-edge trims and individual moving sprites. Clip tilework to the authoritative zone rectangles and layer a vector trajectory on top. A perspective 3D conversion would compromise player judgment at the edges. Phaser physics adds no capability to the shared preview/live arithmetic. Cache the static course composite by hole/tee and repaint moving bars from rule time.

## 5. Screen composition and interface

At 390×844, an ivory scorecard uses the top 80 px. Center the full course above a 70 px three-club strip and lie/wind row. The launch arrow and club name sit on the side opposite the pull. At 320×640, reduce the stock margin to fit the 320:430 panel and keep the bottom rail inside safe area. Anchor both near-edge pull previews using existing capture and coordinate mapping. On wide screens show a centered scorecard, with records and course selection beside it. In options and results echo the perforated tear-off score slip.

## 6. Asset inventory and production

| Delivery | Required variants and integration | Production source and runtime target |
| --- | --- | --- |
| Terrain and route art | Six terrain material sets with 2–3 tiling variants and matching foam/rake/seam trims. Six margin vignettes and one clubhouse cover. | Original gouache/woodcut-style grounds plans. Seamless 256 px WebP tiles, 512 px decals, 800×1100 cover. Clip by HOLES zones in draw order. |
| Ball, pin, gates | Shaded 64 px ball (rolling 8 frames), 6-frame flag, cup rim/lip, two moving bar orientations, bank nose and contact shadow. Geometry baseline aligned with the actual capture point and gates. | Generate original orthographic SVG/raster art from local sphere, turf, flag and bank-shape recipes to a ≤1024² RGBA atlas and pivot metadata. |
| Equipment and scorecard | Six named club profiles, three medal dies, alternate tee, aim, lie and wind symbols, two scorecard conditions. Clear live club response names beside icons. | Draw SVG masters in a 32/48-unit grid, WebP stock texture 384 px, system Georgia/mono type. Keep directional vector and prediction computed. |
| Stroke sounds and air | Soft/hard strikes, three rail knocks, sand roll, ice hiss, clean water skip vs failed splash, cup rattle and medal punch. Two 25–40 s wind/green beds. | Synthesize contact, roll, water and wind layers locally. Export a mono cue bank and short stereo AAC loops with 48 kHz WAV masters. Crossfade bed only on course change. |
| Music | Three 45–60 s themes paired across six terrain families. Soft brushed drum and plucked bass leave room for the first contact, independent two-chord result sting. | Generate loop-edited 128 kb/s AAC from brushed-noise and plucked-resonator patterns with a cue map, local and muteable separately from contact. |

## 7. Animation and audiovisual feedback

| Trigger | Response and sequence |
| --- | --- |
| Pick tee, bag, club | Punch the selected marker on the scorecard in 90 ms. Echo actual technique beside lie. Locked clubs show their real token price and the three occupied bag positions. |
| Press/drag/cancel/release | Lift the ball’s highlight without moving its center. Draw pull and forward prediction using current technique and clock. Subthreshold or canceled drag retracts silently. On valid release, stroke advances and contact sound plays immediately. |
| Roll, collision, lie | Rotate highlights with observed speed. Localized dry tick on bank or moving gate, sand grains only inside sand, a brief water ring on Skip. Wind vane stays visible throughout. On rest pin the next origin exactly at the settled center. |
| Sink, pass, water, stroke exhaustion | Cup sound only on actual capture. Faster pass continues across the lip without celebration. Failed water produces a 160 ms expanding ring and Retry. Show remaining strokes while active and a distinct exhausted score slip at the limit. |
| Award, next hole, daily settlement | For a better record stamp only the medal difference, otherwise retain the current record. Put alternate tee mark and mode on the result. Next/retry works throughout the 180 ms paper transition. |

Reduced motion suppresses decorative flag flutter, grass drift and rolling glints. Retain the actual ball and gate motion, directional forecast, terrain sign and cup/failure labels. On desktop keep the mouse pull mapped to the same 320×430 surface.

## 8. Technical implementation boundaries

Relative to `game-portfolio/games/24-switchback-links/`, preserve `src/rules.ts` (shot/tick/previewPath), `src/sim/kernel.ts` and `src/session.ts`. Split cached course art from transient painting and pointer input in `src/main.ts`. Preserve clock phase, locked bag, mode, old resting/in-flight states, `switchback-links-save` and `switchback-links-kernel`. A foreground resume cannot introduce extra elapsed strokes.

## 9. Performance and offline requirements

First play ≤2.8 MiB, installed scope ≤14 MiB, resident textures ≤32 MiB, ≤94 emitted files. Target 60 Hz with p95 ≤18 ms and p99 ≤33.4 ms frame intervals during a moving-gate preview and a rolling shot. Keep one baked course composite resident. Install offline, then select an unvisited alternate tee and a late terrain without a network request.

## 10. Acceptance criteria

- Replay identical pulls on sand, ice, a moving bank and Skip across contiguous water. Compare resting coordinates, stroke count, gate phase and capture tick with the existing trajectory fixtures.
- At both phone widths, release a seven-unit pull, an eight-unit pull and a canceled captured drag. Confirm the original thresholds and that art stays within one logical pixel of rule boundaries.
- Reload mid-flight, complete and replay the same hole. Verify medal deltas, split tee records, bag and Daily total with the existing route-metrics, lifecycle and progression scenarios. In grayscale a player can distinguish all six terrain treatments.

## 11. Known risks and outstanding dependencies

Generate the six tile families from plan-view SVG terrain contours, hatching and seeded turf grain, and synthesize club, rail, water and wind cues offline. Moving water edges can make a wider obstacle appear playable. Approve an overlaid screenshot of the physical zone boundary before tiling all holes. Confirm terminal mix on device speakers and texture decoding on an offline cold start.
