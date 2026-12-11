# Portfolio comparison

All 28 games can keep their current technology stack. **21 can retain and improve their implementation. Seven warrant a refactor inside it** because an existing update, input or rendering path gets in the way of the specific presentation work. No inspected game showed a benefit from migration or reimplementation large enough to justify the gameplay, save and offline compatibility work. Each linked assessment documents the mechanics behind that decision and the interaction actually exercised.

## Decisions by game

Every current and recommended stack below includes **TypeScript and Vite**. The stack columns name the game-specific presentation and physics layers. All 28 also use the vendored headless simulation library to varying degrees. **Retain** means retain and improve the existing implementation. **Refactor** means refactor within the existing stack. The [technology assessment](TECHNOLOGY-ASSESSMENT.md) compares alternatives and measures each built game.

Complexity is relative to remastering these existing games while preserving their rules. **Low** describes a small, bounded screen and state model. **Medium** involves several gesture, content or state transitions. **High** adds extensive interactions, timing/physics parity or multiple board representations. **Very High** combines those concerns with a large simulation or an external verification contract. These estimates do not represent schedules.

| Game | Genre | Current stack | Recommended stack | Strategy | Complexity |
| --- | --- | --- | --- | --- | --- |
| [Tideglass](games/01-tideglass.md) | Pipe-routing puzzle | DOM/SVG | DOM/SVG | Retain | Medium |
| [Kilnkeeper](games/02-kilnkeeper.md) | Pottery batch puzzle | Svelte/DOM | Svelte/DOM | Retain | Medium |
| [Rookwake](games/03-rookwake.md) | Chess rescue puzzle | DOM/SVG | DOM/SVG | Retain | Medium |
| [Bramble Atlas](games/04-bramble-atlas.md) | Deckbuilding adventure | React/DOM/SVG | React/DOM/SVG | Retain | High |
| [Countercurrent](games/05-countercurrent.md) | River slalom racer | Canvas 2D | Canvas 2D | Refactor | High |
| [Bellwether](games/06-bellwether.md) | Rhythm and memory | Canvas 2D/DOM | Canvas 2D/DOM | Retain | Medium |
| [Mothline](games/07-mothline.md) | Garden tower defense | Canvas 2D/DOM | Canvas 2D/DOM | Refactor | High |
| [Cairnfall](games/08-cairnfall.md) | Physics stacking puzzle | Matter.js/Canvas 2D | Matter.js/Canvas 2D | Retain | High |
| [The Ninth Seal](games/09-the-ninth-seal.md) | Case-file deduction | Vue/DOM | Vue/DOM | Retain | High |
| [Foldgarden](games/10-foldgarden.md) | 3D terrace-routing puzzle | Babylon.js/DOM plan | Babylon.js/DOM plan | Retain | High |
| [Redline Descent](games/11-redline-descent.md) | Recoil action platformer | Canvas 2D/DOM | Canvas 2D/DOM | Retain | Medium |
| [Ashen Expedition](games/12-ashen-expedition.md) | Turn-based dungeon crawler | Canvas 2D/DOM | Canvas 2D/DOM | Retain | High |
| [Lucky Factory](games/13-lucky-factory.md) | Factory-building roguelite | React/DOM/SVG | React/DOM/SVG | Retain | High |
| [Crown & Consequence](games/14-crown-and-consequence.md) | Dynasty choice narrative | Svelte/DOM | Svelte/DOM | Retain | Medium |
| [Corebound](games/15-corebound.md) | Ricochet excavation | Matter.js/Canvas 2D | Matter.js/Canvas 2D | Retain | High |
| [Tint Tactics](games/16-tint-tactics.md) | Sliding merge puzzle | DOM/SVG | DOM/SVG | Retain | Medium |
| [Sunward City](games/17-sunward-city.md) | Coastal city builder | Three.js/Canvas fallback | Three.js/Canvas fallback | Retain | Very High |
| [The Clockwork House](games/18-clockwork-house.md) | Dollhouse stealth puzzle | Babylon.js/DOM plan | Babylon.js/DOM plan | Retain | High |
| [Wordweft](games/19-wordweft.md) | Crossing-word puzzle | Vue/DOM | Vue/DOM | Retain | Medium |
| [Dreadkeep](games/20-dreadkeep.md) | Reverse tower defense | PixiJS/Canvas fallback | PixiJS/Canvas fallback | Retain | Very High |
| [Ricochet Radio](games/21-ricochet-radio.md) | Radio pinball | Matter.js/Canvas 2D | Matter.js/Canvas 2D | Refactor | High |
| [Brine & Brass](games/22-brine-and-brass.md) | Fishing and salvage | Canvas 2D/DOM | Canvas 2D/DOM | Refactor | High |
| [Vellum Oath](games/23-vellum-oath.md) | Deckbuilding duels | React/DOM/portrait atlas | React/DOM/portrait atlas | Refactor | High |
| [Switchback Links](games/24-switchback-links.md) | Mini golf | Canvas 2D/DOM | Canvas 2D/DOM | Retain | Medium |
| [Velvet Vault](games/25-velvet-vault.md) | Dice heist | DOM/SVG | DOM/SVG | Retain | Low |
| [Ember Choir](games/26-ember-choir.md) | Colour-chain puzzle | DOM/SVG | DOM/SVG | Refactor | Medium |
| [Junction Bloom](games/27-junction-bloom.md) | Rail timetable puzzle | DOM/SVG | DOM/SVG | Retain | Medium |
| [Saffron Shift](games/28-saffron-shift.md) | Kitchen scheduling | DOM/SVG | DOM/SVG | Refactor | Medium |

## Shortcomings and preservation risks

Technical concerns below come from the cited implementations. Visual observations come from the built portrait views. Potential performance costs and migration risks are assessments. The opening runs did not time sustained play. Follow the individual report for exact source paths, controls, modes, terminal conditions and the limits of the observation.

| Game | Primary technical shortcoming | Primary presentation shortcoming | Dependencies and risks to preserve |
| --- | --- | --- | --- |
| [Tideglass](games/01-tideglass.md) | One controller redraws the chart and handles press, release and cancellation. | Narrow pipe segments must communicate flow, coupling and the next legal turn on the same small tile. | Generated chart seeds, linked rotations and migrated progress. |
| [Kilnkeeper](games/02-kilnkeeper.md) | One Svelte component coordinates shelf selection, heat previews and the firing result. | A small set of vessel glyphs carries both firing temperature and batch identity. Removed pots and score text do most of the work of showing a successful batch. | Heat thresholds, survival-dependent synergy and commission saves. |
| [Rookwake](games/03-rookwake.md) | Rebuilding the tile grid crosses the boundary between a held preview and the rook’s animated move. | Lantern, ward, tide and storm marks compete inside a five-column chart. | The four-square rook limit, storm phase, release/cancel behavior and 18 watches. |
| [Bramble Atlas](games/04-bramble-atlas.md) | Card projection, play and encounter presentation share a large React screen. | The small hand and several detached counters make it harder to associate a card with damage, guard or the incoming strike. | Bloom order, guardian rules, deterministic retries and active deck restoration. |
| [Countercurrent](games/05-countercurrent.md) | Steering forecasts and display updates must stay synchronized with the fixed-step race and second-pointer Surge. | The narrow foil and converging banks leave limited room to distinguish a gate centre from a safe racing line. | Current, collision margins, release behavior, qualification and saved race state. |
| [Bellwether](games/06-bellwether.md) | Judgement depends on event timestamps, calibration and simultaneous pointers. Browser timing under real touch remains unmeasured. | A small visual score and three pads must distinguish a hold, chord and timing grade, particularly when audio is unavailable. | Phrase seed, early/late windows, practice rules and audio unlock. |
| [Mothline](games/07-mothline.md) | Wave simulation and canvas updates must present timed beam hits and targeting consistently as multiple moths enter range. | The illuminated occupied socket stands out. Empty sockets, moth route and range indicators have less visual separation. | Seeded gardens, 50 ms combat ticks, lamp branches, resistances and refund rules. |
| [Cairnfall](games/08-cairnfall.md) | Physical contacts, settlement and the saved Matter body state all determine whether a structure qualifies. | The translucent drop outline predicts placement more clearly than it predicts whether a tilted stone will settle or slip. | Matter body shape/angle, fixed steps, stability window and restored velocity. |
| [The Ninth Seal](games/09-the-ninth-seal.md) | The UI must preserve two open records, comparison state and conditional claims during dossier updates. | Evidence, connections and candidate conclusions are mostly distinguished by paper layout and type at phone size. | Exact authored relationships, answer availability, stake, integrity and case checkpoints. |
| [Foldgarden](games/10-foldgarden.md) | A large offline JS footprint and two playable board representations add startup and picking-parity work. | Terrace elevation, linked hinges and the path exit must read from four constrained camera angles. | Generated terrain, height transitions, seed releases, fallback selectors and save migration. |
| [Redline Descent](games/11-redline-descent.md) | A 120 ms descent clock, action-triggered shots and frame-rate painting must agree on when a landing happens. | Small drones, platform markers and shot effects share the same narrow dark shaft. | Recoil impulse, landing reload, cargo loss and sector progression. Phaser is only declared. |
| [Ashen Expedition](games/12-ashen-expedition.md) | Visibility, movement, combat and inventory events all have to agree with the turn that the board shows. | Fog leaves little lit space for identifying a trap, telegraph or target before tapping. | Seeded floors, reveal state, stairs, resource costs and item identification. |
| [Lucky Factory](games/13-lucky-factory.md) | Ordered production, bag drafts and rent payments create many state transitions for a single shift. | Machine sockets and small counters give limited visual explanation of which producer paid which consumer. | Production order, 72 part interactions, contract schedule and saved bag order. |
| [Crown & Consequence](games/14-crown-and-consequence.md) | Swipe previews, committed choices, deferred consequences and succession must stay aligned in a single card flow. | Returning to the same portrait-and-meters frame can obscure which earlier petition caused a later outcome. | Petition conditions, thresholds, delayed effects and legacy state. |
| [Corebound](games/15-corebound.md) | Collision order and support collapse determine whether a finite volley reaches the core. | Core, destructible blocks and brief impacts compete in the same dark cavern. | Matter contacts, launcher coordinates, 64 world layouts and unbanked ore. |
| [Tint Tactics](games/16-tint-tactics.md) | Hint-worker search and seeded boards must match swipe resolution and initial par solutions. | A small tile face has to communicate number, glass, wild state or a lane restriction as the player swipes. | Legal merges, rotated controls, undo, stored boards and worker availability offline. |
| [Sunward City](games/17-sunward-city.md) | The WebGL and fallback maps have separate projection and picking paths for the same 36 lots. | Small low-poly lots and road links compete with construction, finance and service overlays. | Parcel picking in both views, road reachability, monthly economy and charter saves. |
| [The Clockwork House](games/18-clockwork-house.md) | The 3D and plan views must match exact keeper turns, including rewind, while shader chunks contribute to offline cost. | Geometric actors and fixtures can hide the line between a safe tile and a keeper’s next position. | The 60 room layouts, route hints, keeper phase and Workshop goal. |
| [Wordweft](games/19-wordweft.md) | Dictionary and layout tables ship in the app bundle. Validation and restoration depend on the same lexicon. | Grid, spool, crossing state and stitch feedback compete on a compact page. | Offline dictionary and notice, alternate legal solutions, seeded retries and Sprint timer. |
| [Dreadkeep](games/20-dreadkeep.md) | Fixed-step combat, renderer fallback and server-side daily replay verification must agree across releases. | Several floors, incoming parties and two rows of compact tool choices compete during a live wave. | Strict CSP, Pixi fallback, hero behavior, replay version and optional KV scorebook. |
| [Ricochet Radio](games/21-ricochet-radio.md) | Both pointer-down and click can invoke a flip. Frequent physics snapshots and HUD writes also share the frame budget. | Hinged flipper art suggests a precise contact surface, while the actual impulse applies over a region. | Three physical substeps per tick, restored ball velocities and the observation-to-score contract. |
| [Brine & Brass](games/22-brine-and-brass.md) | A 100 ms simulation step shares the screen with display-rate painting and repeated HUD markup changes. | Six silhouettes represent 36 species, leaving the ledger and labels to carry much of the identification. | Capture radius, catch value, existing v2 positions, heat and once-only banking. |
| [Vellum Oath](games/23-vellum-oath.md) | Card drag updates state in the same React component that renders the desk and hand. | A large rival portrait and several intentions draw attention away from small card text and law slots. | Seeded draws, law charges, debt and active deck. The illustrated atlas is 564,294 bytes. |
| [Switchback Links](games/24-switchback-links.md) | Even resting holes redraw. Edge-of-screen drag distance limits how a shot can be entered. | Rails, hazards and fairway changes need precise boundaries because their drawn edges imply bounce and lie. | Shared preview/shot physics, wind, friction, cup capture and in-flight saves. |
| [Velvet Vault](games/25-velvet-vault.md) | Locking a die rebuilds the interface and rebinds controls, creating a focus-continuity risk. | Face-up values are clear, but the hold indicator and remaining recasts are visually secondary. | Seeded rerolls, offer previews, locked dice and the collection ledger. |
| [Ember Choir](games/26-ember-choir.md) | A traced path can trigger repeated saves and commitment rebuilds the board. | A face, hue, hit count and current path can occupy the same square, especially on objective tiles. | Orthogonal adjacency, wilds, pending path restoration and seeded refill. |
| [Junction Bloom](games/27-junction-bloom.md) | The map is replaced during press previews. Capture on the persistent root must survive leaving or canceling. | Small labels and crossings share a dense network, while the upcoming freight phase is in a separate strip. | Directed edges, released action, freight phase and v2 score defaults. |
| [Saffron Shift](games/28-saffron-shift.md) | A complete shell rebuild can lose ticket focus or scroll when jobs advance. | Ticket deadline, appliance timer and Serve action occupy different areas while a dish is in flight. | Discrete beats, isolated training state, equipment snapshots and daily credit. |

The [repository audit](AUDIT.md) records the hosting limits, build revision, browser coverage and offline checks shared by these decisions.
