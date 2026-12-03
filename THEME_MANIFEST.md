# Theme Manifest — Visual Design Systems (`01–28`)

This manifest locks in the visual audit of completed games `01–06` and assigns non-overlapping, genre-tailored visual design systems to games `07–28` so every title in the portfolio is immediately recognizable and never repeats a neighbor's palette, shape grammar, or HUD layout.

---

## Section A: Taken Styles — Do Not Repeat (`01–06`)

| Game | Aesthetic & Palette | Typography & Shape Grammar | HUD Layout Pattern |
| :--- | :--- | :--- | :--- |
| **01 — Tideglass** | **Crisp Coastal Utility:** Pure white (`#ffffff`) stage, sky-blue (`#d4eeff`) board backdrop, slate-navy (`#1f3344`) pipes, cobalt blue (`#0d6efd`) pump/CTA, coral-red (`#e5484d`) targets. | Geometric sans-serif wordmark (`tideglass`) + clean system sans; `14px` rounded-square tiles, flat borderless cards, full-width pill CTA. | Top bar (`tideglass` + circular pause), left-accented blue vertical bar beside route title, 3-column inline metric row (`turns`, `tides`, `harbours`), 5×5 tile grid, full-width bottom CTA + 3-item icon legend. |
| **02 — Kilnkeeper** | **Pastoral Pottery Workshop:** Sky-blue (`#2d8fd5`) & meadow-green (`#3a8c3f`) outer frame, buttery cream (`#f7e4a6`) board, espresso (`#5c361a`) borders, terracotta (`#c84231`), slate-blue (`#235a8a`), moss-green (`#5b8c3e`). | Clean sans-serif UI + italic serif footer note; `6px` corners with `2px` dark walnut double-borders and hard bottom shadows. | Top framed bar (pause \| season/day \| coins), illustrated kiln arch viewport, 4-column navy stat bar, framed commission box with dropdown, 2-column action grid, full-width terracotta Fire CTA. |
| **03 — Rookwake** | **Engraved Evergreen Harbour Chart:** Deep evergreen-slate (`#172d29` / `#101f1b`), warm ivory (`#f1e5c7`), muted brass (`#d5ab64`) lanterns, vermilion (`#d95a39`) carved rook & strike hatching. | `Avenir Next` / sans + `ui-monospace` survey marks; `0px` razor-sharp square corners, `1px` hairline borders, flat engraved look. | Top hairline bar (`R / W` \| `WATCH 1 / 12` \| square pause), title + 3-stat inline row, 5×6 square tile grid, 1-line prompt, 2 equal-width bottom action buttons, monospace key. |
| **04 — Bramble Atlas** | **Ice-Sky Storybook Card Battler:** Pale ice-mint (`#e6f4f8`), crisp white (`#ffffff`) stage, blush-cream (`#fff7f0`) cards, deep navy ink (`#182848`), violet (`#6d38c7`), magenta-rose (`#e83878`), marigold (`#f6c93b`). | Rounded sans-serif; `16px` stage / `10px` cards / `999px` Light badge, thick `2.5px` dark-navy outlines + hard bottom-edge shadows. | Top bar (square pause \| centered region/encounter \| circular Light badge), large illustrated enemy stage with HP bar, 3-card row, full-width yellow End Turn button. |
| **05 — Countercurrent** | **Deep Verdigris Telemetry & 3D River:** Dark verdigris-navy (`#0b2229` / `#102e2d`) HUD, cerulean blue (`#1683d8`) 3D river, cool slate-grey (`#5e7688`) canyon rocks, chalk cream (`#f2efdb`), vermilion (`#f06442`). | Geometric sans + uppercase `ui-monospace` telemetry; `0px` sharp HUD frames, `1px` cyan/orange hairline dividers. | Top bar (`CC` \| `HARBOR WAKE` \| pause), 3-column large numeric telemetry (`SECONDS`, `GATES`, `HULL` pips), orange progress hairline, center 3D Canvas, bottom `PORT` / `KM/H` / `STBD` + full-width `DRAG TO STEER` slider. |
| **06 — Bellwether** | **Warm Cream Editorial Score:** Warm cream paper (`#f3ede2` / `#fbf8f2`), charcoal ink (`#171614`), vermilion (`#d83a1e`) + ochre (`#c87d14`) + deep teal (`#1d4e68`) triad. | Georgia serif titles & Roman numerals (`I`, `II`, `III`) + clean sans + monospace; `14px–16px` rounded cards with `2px` ink borders & `0 5px 0` tactile bottom shadows. | Top bar (phrase title \| 6-bar progress + 3 dots \| pause), full-width Score/Prompt/Streak pill card, tall 3-lane staff Canvas, 3 equal tactile bottom key pads (`I LOW`, `II MID`, `III HIGH`). |

---

## Section B: Assigned Visual Identities (`07–28`)

### 07 — Mothline (`07-mothline`)
*Genre: Nocturnal garden tower defense (amber burn, moon attraction, prism beams)*
1. **Aesthetic Name:** Moonlit Botanical Nocturne *(Lospec DB16-inspired)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#141020` (Midnight violet-black)
   - `SURFACE`: `#221c35` (Deep twilight plum)
   - `INK_PRIMARY`: `#efe8d8` (Warm moth-wing cream)
   - `ACCENT`: `#7ce0c3` (Lunar mint-cyan)
   - `ALERT`: `#f4a236` (Amber lantern)
3. **Shape & Border Grammar:** `12px` organic petal-arch corners on tower cards; `1px solid #3c345a` moonlit rim with soft ambient glow (`0 0 14px rgba(124, 224, 195, 0.18)`), no hard drop shadows. **Font Pairing:** `Palatino / Georgia` display + `ui-sans-serif` compact numerals.
4. **HUD Layout Pattern:** **Full-Bleed Garden Canvas + Floating Top-Left Wave Pill & Bottom Horizontal Tower Dock** — translucent wave/life pill pinned top-left, pause top-right, horizontal 3-slot tower & upgrade dock anchored to the bottom safe area.

---

### 08 — Cairnfall (`08-cairnfall`)
*Genre: 24 physics stone-stacking trials (Matter.js bodies, wind, platforms)*
1. **Aesthetic Name:** Nordic Alpine Limestone *(Swiss Technical Grid)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#f4f5f6` (Quarry chalk)
   - `SURFACE`: `#e4e7ea` (Cool limestone)
   - `INK_PRIMARY`: `#1b2128` (Basalt charcoal)
   - `ACCENT`: `#2d6a4f` (Alpine pine)
   - `ALERT`: `#e05226` (Surveyor orange)
3. **Shape & Border Grammar:** `0px` razor-sharp corners; `1px solid #1b2128` hairline architectural dividers, zero drop shadows. **Font Pairing:** `Helvetica Neue / system-ui` tight-tracked bold display + `ui-monospace` wind/angle telemetry.
4. **HUD Layout Pattern:** **Left-Margin Vertical Telemetry Rail + Full-Height Physics Canvas** — ultra-thin top bar with trial index & pause, narrow left-edge vertical stack of stone supply silhouettes & wind vector gauge, wide right-hand physics stage, bottom-right floating Drop/Reset trigger.

---

### 09 — The Ninth Seal (`09-the-ninth-seal`)
*Genre: 12 authored forensic/occult dossiers, 72 evidence records, contradictions*
1. **Aesthetic Name:** Oxblood & Brass Archive *(Mahogany Tabletop)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#1f1412` (Deep mahogany)
   - `SURFACE`: `#2f1f1b` (Aged oxblood leather)
   - `INK_PRIMARY`: `#f0e4ce` (Archive vellum)
   - `ACCENT`: `#c99b42` (Burnished brass)
   - `ALERT`: `#b83227` (Wax-seal crimson)
3. **Shape & Border Grammar:** `4px` clipped document corners; double-rule `1px` brass inner border (`outline: 1px solid rgba(201, 155, 66, 0.28); outline-offset: -5px`), warm vignette shadow (`0 6px 18px rgba(0, 0, 0, 0.45)`). **Font Pairing:** `Garamond / Baskerville / Georgia` serif + `ui-monospace` stamped case numbers.
4. **HUD Layout Pattern:** **Tabbed Dossier Binder + Split-Pane Evidence Inspector** — top brass-riveted tab strip (`Records` / `Compare` / `Seal`), upper scrollable evidence pinboard, lower pinned contradiction/deduction drawer.

---

### 10 — Foldgarden (`10-foldgarden`)
*Genre: 48 spatial origami/terrace gardens, bridges, portals, runes, trees*
1. **Aesthetic Name:** Kyoto Washi & Matcha *(Hand-Cut Paper Diorama)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#f6f1e7` (Warm washi)
   - `SURFACE`: `#ebe2d0` (Folded rice paper)
   - `INK_PRIMARY`: `#232621` (Sumi ink)
   - `ACCENT`: `#5b8c5a` (Matcha moss)
   - `ALERT`: `#d65a47` (Persimmon hanko seal)
3. **Shape & Border Grammar:** `2px` crisp paper-fold corners; layered paper-cut elevation (`0 3px 0 #d5cbb8, 0 6px 12px rgba(35, 38, 33, 0.08)`) with subtle dashed crease lines. **Font Pairing:** `Hiragino Mincho / Georgia` light serif + `system-ui` clean sans.
4. **HUD Layout Pattern:** **Minimalist Floating Corner Badges + Open Center Paper Stage** — no header bar; chapter & tree-count badge pinned top-left, undo/pause circles top-right, full-screen open paper canvas, single floating bottom-center Undo/Hint pill.

---

### 11 — Redline Descent (`11-redline-descent`)
*Genre: Vertical drill-shaft action roguelike (recoil braking, reloads, gems, perks)*
1. **Aesthetic Name:** Endesga 32 Industrial Hazard *(CRT Rig)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#12131a` (Carbon black)
   - `SURFACE`: `#1f222e` (Gunmetal steel)
   - `INK_PRIMARY`: `#f2f5f7` (Chalk white)
   - `ACCENT`: `#feae34` (Hazard amber)
   - `ALERT`: `#e43b44` (Redline crimson)
3. **Shape & Border Grammar:** `0px` chamfered 45° angular HUD brackets (`clip-path`); `2px solid #feae34` active selection frames, zero soft shadows. **Font Pairing:** `ui-monospace` bold condensed uppercase + `system-ui` heavy sans.
4. **HUD Layout Pattern:** **Split-Edge Vertical Gauges + Bottom Dual-Thumb Action Zone** — left-edge vertical Hull/Ammo pips, right-edge Depth/Combo meter, uninterrupted center vertical shaft, bottom-left/bottom-right thumb steer & fire pads.

---

### 12 — Ashen Expedition (`12-ashen-expedition`)
*Genre: 25-floor turn-based portrait dungeon roguelike, lantern sight, 3 equipment slots*
1. **Aesthetic Name:** Phosphor-Ash & Lichen *(PICO-8 Slate)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#0f1215` (Soot black)
   - `SURFACE`: `#1e242b` (Ash slate)
   - `INK_PRIMARY`: `#d8dde3` (Bone grey)
   - `ACCENT`: `#92c47d` (Pale lichen)
   - `ALERT`: `#e06c50` (Cinder ember)
3. **Shape & Border Grammar:** `2px` stepped pixel-inspired corners; `2px solid #353f4b` crisp bevel borders, `0 2px 0 #07090b` shallow pixel shadow. **Font Pairing:** `ui-monospace` primary grid & stats + `system-ui` compact item tooltips.
4. **HUD Layout Pattern:** **Top 3-Slot Equipment Belt + Center Dungeon Viewport + Bottom D-Pad/Wait Cluster** — Blade/Mail/Relic icon strip at very top, square tile dungeon in center, compact HP/Lantern bar directly below map, thumb-reachable D-pad + bag drawer toggle at bottom.

---

### 13 — Lucky Factory (`13-lucky-factory`)
*Genre: Portrait economic roguelite (draft parts, 12-part bag draw, contracts, rent)*
1. **Aesthetic Name:** Bauhaus Assembly Line *(Primary Enamel)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#f2efe9` (Enamel off-white)
   - `SURFACE`: `#e2ddd3` (Brushed tin)
   - `INK_PRIMARY`: `#161616` (Carbon black)
   - `ACCENT`: `#1d5bbf` (Cobalt blueprint)
   - `ALERT`: `#e63928` (Signal red)
3. **Shape & Border Grammar:** `6px` stamped-metal corners; `2px solid #161616` uniform strokes with `3px 3px 0 #161616` offset brutalist shadows. **Font Pairing:** `Futura / Avenir / system-ui` geometric bold + `ui-monospace` tabular quota counters.
4. **HUD Layout Pattern:** **Top Contract Ticker Banner + 4×3 Assembly Grid + Bottom Bag/Run Lever Bar** — horizontal quota/rent progress bar across top, centered 4×3 factory slot matrix, bottom sticky drawer showing bag count & large "Run Shift" crank button.

---

### 14 — Crown & Consequence (`14-crown-and-consequence`)
*Genre: 120-petition dynasty chronicle, 4 powers, swipe/choice consequences*
1. **Aesthetic Name:** Illuminated Manuscript & Royal Indigo
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#151c33` (Midnight indigo)
   - `SURFACE`: `#212b4d` (Velvet navy)
   - `INK_PRIMARY`: `#f7eed7` (Ivory parchment)
   - `ACCENT`: `#e0b44c` (Leaf gold)
   - `ALERT`: `#d94854` (Regal ruby)
3. **Shape & Border Grammar:** `14px` arched card corners; `1.5px solid rgba(224, 180, 76, 0.4)` filigree border, soft layered card stack shadow (`0 12px 28px rgba(6, 9, 20, 0.55)`). **Font Pairing:** `Georgia / Palatino` serif chronicle prose + `system-ui` small-caps power labels.
4. **HUD Layout Pattern:** **Top 4-Pillar Balance Meter + Center Single-Card Petition Stage + Side-by-Side Binary Choice Footer** — 4 vertical mini-pillars (`Treasury`, `Rites`, `People`, `Guard`) at top, centered tall portrait petition card with preview deltas on hold, 2 equal-width bottom decision buttons.

---

### 15 — Corebound (`15-corebound`)
*Genre: 64-world ricochet excavation game, limited volleys, destructible terrain, gear*
1. **Aesthetic Name:** Subterranean Magma & Obsidian *(PICO-8 Inspired)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#1a1118` (Obsidian plum)
   - `SURFACE`: `#2b1d28` (Basalt)
   - `INK_PRIMARY`: `#fff1e8` (Quartz white)
   - `ACCENT`: `#29adff` (Drill-laser cyan)
   - `ALERT`: `#ff6b2b` (Molten magma)
3. **Shape & Border Grammar:** `8px` beveled corners; `2px solid #493344` stone rim, `inset 0 2px 4px rgba(0, 0, 0, 0.5)` recessed pit + glowing cyan aim trajectory. **Font Pairing:** `system-ui` heavy geometric + `ui-monospace` shot/ore counters.
4. **HUD Layout Pattern:** **Slim Top Ore/Volley Strip + Full-Bleed Aiming Cavern + Bottom Trajectory Power Arc** — single-line top bar (`World #`, `Ore`, `Shots`), tall destructible cavern occupying 75% of screen, bottom pull-back sling/angle readout.

---

### 16 — Tint Tactics (`16-tint-tactics`)
*Genre: Tactile portrait number-merge puzzle, 3×4 to 4×5 boards, par moves*
1. **Aesthetic Name:** Pantone Risograph Studio *(Crisp White & CMYK)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#ffffff` (Gallery white)
   - `SURFACE`: `#f0f0f2` (Matte card)
   - `INK_PRIMARY`: `#111113` (Risograph black)
   - `ACCENT`: `#00a896` (Riso teal)
   - `ALERT`: `#ff3b6b` (Fluorescent pink)
3. **Shape & Border Grammar:** `18px` soft squircle tiles; `0px` border (borderless color-block contrast) with subtle elevation (`0 4px 12px rgba(17, 17, 19, 0.07)`). **Font Pairing:** `system-ui` ultra-clean geometric + `ui-monospace` par/move counter.
4. **HUD Layout Pattern:** **Floating Top Par-Progress Pill + Centered Borderless Tile Matrix + Bottom Undo/Hint Icon Trio** — generous whitespace around centered 4×5 tile grid, minimal floating pill at top, 3 compact circular icon buttons at bottom.

---

### 17 — Sunward City (`17-sunward-city`)
*Genre: Low-poly Three.js coastal civic builder, blue-water, green-land, sun-yellow*
1. **Aesthetic Name:** Mediterranean Terracotta & Azure *(Architectural Maquette)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#dff2f8` (Coastal sky)
   - `SURFACE`: `#fbf9f3` (Limestone plaster)
   - `INK_PRIMARY`: `#16324f` (Harbour navy)
   - `ACCENT`: `#f4b926` (Sunward yellow)
   - `ALERT`: `#d9534f` (Terracotta tile)
3. **Shape & Border Grammar:** `16px` rounded pill containers; `1.5px solid rgba(22, 50, 79, 0.14)` hairline frost, soft sunlit elevation (`0 8px 20px rgba(22, 50, 79, 0.12)`). **Font Pairing:** `Avenir Next / system-ui` rounded sans + `ui-monospace` population/solar metrics.
4. **HUD Layout Pattern:** **Full-Bleed 3D Viewport + Translucent Top Resource Chips + Bottom Segmented Build Carousel** — 3D island fills 100% of viewport; 3 small floating resource chips top-left, pause top-right; bottom floating card carousel for placing civic buildings.

---

### 18 — The Clockwork House (`18-clockwork-house`)
*Genre: Turn-based 3D dollhouse stealth puzzle, beat-by-beat courier movement*
1. **Aesthetic Name:** Brass Horology & Verdigris Velvet
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#141d1c` (Automaton slate)
   - `SURFACE`: `#212f2d` (Oiled walnut-slate)
   - `INK_PRIMARY`: `#f2e7d0` (Enamel dial)
   - `ACCENT`: `#d49a3a` (Clockwork brass)
   - `ALERT`: `#c94438` (Alarm ruby)
3. **Shape & Border Grammar:** `999px` circular dial buttons mixed with `4px` precision-milled panels; `1px solid rgba(212, 154, 58, 0.35)` brass hairline + subtle inner dial ticks. **Font Pairing:** `Georgia / Baskerville` watchmaker numerals + `system-ui` crisp labels.
4. **HUD Layout Pattern:** **Top Escapement Beat-Counter + 3D Dollhouse Viewport + Bottom-Center Circular Pocket-Watch Action Dial** — slim top bar showing Turn/Beat & Alert state, centered 3D cutaway room, bottom-center rotary-inspired Move/Wait/Gadget dial.

---

### 19 — Wordweft (`19-wordweft`)
*Genre: Portrait crossing-word puzzle with colored letter spools, no keyboard*
1. **Aesthetic Name:** Loom & Indigo Textile *(Warm Linen & Thread)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#f5efe4` (Unbleached linen)
   - `SURFACE`: `#e8dfd0` (Woven canvas)
   - `INK_PRIMARY`: `#1e2433` (Indigo thread)
   - `ACCENT`: `#c85a32` (Madder terracotta)
   - `ALERT`: `#2b7a78` (Kingfisher teal)
3. **Shape & Border Grammar:** `6px` soft-weave tile cells; `1.5px solid #1e2433` stitched-feel border on active cells, `0 2px 0 #c9bda8` tactile tile lip. **Font Pairing:** `Georgia / serif` bold crossword glyphs + `system-ui` spool & clue labels.
4. **HUD Layout Pattern:** **Top Spool-Selector Ribbon + Center Crossword Weave + Bottom Touch-Tile Letter Tray** — horizontal colored spool selector at top, square crossing-word grid in middle, 2-row tactile letter-tile tray + Pencil/Check/Undo bar at bottom.

---

### 20 — Dreadkeep (`20-dreadkeep`)
*Genre: Reverse tower-defense: multi-floor captive keep, traps, creatures, manual devices*
1. **Aesthetic Name:** Gothic Crypt & Violet Necromancy *(Dark Fantasy)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#130d1c` (Abyssal plum)
   - `SURFACE`: `#221833` (Crypt stone)
   - `INK_PRIMARY`: `#eae2f0` (Moonstone)
   - `ACCENT`: `#a855f7` (Arcane violet)
   - `ALERT`: `#ef4444` (Bloodstone)
3. **Shape & Border Grammar:** `2px` sharp chiseled corners; `2px solid #433063` stone-bevel border, `0 4px 0 #09060e` heavy dungeon shadow. **Font Pairing:** `Georgia / Palatino` dramatic serif headers + `ui-monospace` wave/mana/floor counters.
4. **HUD Layout Pattern:** **Top Threat/Essence Bar + Multi-Floor Cross-Section Stage + Bottom Trap/Minion Deck** — tall stacked 3-floor dungeon cross-section in center with inline floor-trigger buttons, bottom compact 4-card trap & creature deployment dock.

---

### 21 — Ricochet Radio (`21-ricochet-radio`)
*Genre: Precision Matter.js pinball/carrier arcade, aim/power, flippers, relays*
1. **Aesthetic Name:** 1970s Braun Transistor *(Retro Hi-Fi)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#e6e2d8` (Warm ABS plastic)
   - `SURFACE`: `#d4cfc2` (Brushed aluminum)
   - `INK_PRIMARY`: `#1a1917` (Matte charcoal)
   - `ACCENT`: `#e85d1a` (Braun signal orange)
   - `ALERT`: `#25855a` (LED green)
3. **Shape & Border Grammar:** `10px` molded-plastic bezel corners; `1px solid rgba(26, 25, 23, 0.15)` recessed speaker-grille seams, `inset 0 2px 5px rgba(0, 0, 0, 0.12)` sunken playfield. **Font Pairing:** `Helvetica Neue / system-ui` clean Braun sans + `ui-monospace` frequency/relay readouts.
4. **HUD Layout Pattern:** **Top Analog Frequency Strip + Tall Recessed Pinball Field + Bottom Left/Right Flipper Paddles** — radio-tuner frequency/score bar at top, tall vertical Matter.js relay table in center, wide left/right thumb flipper triggers flanking a center launch/power gauge.

---

### 22 — Brine & Brass (`22-brine-and-brass`)
*Genre: Deep-sea fishing descent & thermal-tension winch ascent*
1. **Aesthetic Name:** Abyssal Bathysphere & Copper Pressure Gauge
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#071622` (Trench navy)
   - `SURFACE`: `#0f273a` (Pressurized hull)
   - `INK_PRIMARY`: `#e2eef4` (Seafoam)
   - `ACCENT`: `#e09f3e` (Naval brass)
   - `ALERT`: `#ff4d4d` (Thermal overheat red)
3. **Shape & Border Grammar:** `999px` porthole/gauge dials + `8px` riveted hull cards; `2px solid rgba(224, 159, 62, 0.35)` brass bezel with subtle radial sonar glow. **Font Pairing:** `system-ui` bold nautical sans + `ui-monospace` depth/heat/tension readouts.
4. **HUD Layout Pattern:** **Top Depth & Cargo Strip + Vertical Abyssal Descent Column + Bottom Winch-Heat Gauge & Hold-to-Reel Pedal** — top depth/hull/catch pills, tall vertical ocean column showing currents & fish, bottom horizontal thermal tension bar directly above a large thumb-hold Winch pedal.

---

### 23 — Vellum Oath (`23-vellum-oath`)
*Genre: Tactical card battler (play card now, 3-beat school law, or broken promise)*
1. **Aesthetic Name:** Cyanotype & Ivory Scriptorium *(Architectural Blueprint)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#0c264a` (Prussian blueprint)
   - `SURFACE`: `#143666` (Cyanotype wash)
   - `INK_PRIMARY`: `#f4f7fb` (Drafting white)
   - `ACCENT`: `#63c5da` (Sky cyan)
   - `ALERT`: `#f26b5b` (Vermilion seal)
3. **Shape & Border Grammar:** `2px` crisp folio corners; `1px solid rgba(244, 247, 251, 0.28)` drafting gridlines + corner crop marks, `0 4px 0 #07172e` crisp layered card lip. **Font Pairing:** `Georgia` calligraphic headings + `ui-monospace` beat/law/debt counters.
4. **HUD Layout Pattern:** **Top 2-Slot Law Banner + Center Duel Arena + Bottom 4-Card Hand Fan** — two prominent Law slots pinned at top below pause/energy, compact enemy/player duel stage in middle, 4-card hand with drag-up-to-play / Law-slot / Break-Oath zones at bottom.

---

### 24 — Switchback Links (`24-switchback-links`)
*Genre: 48-hole precision golf across 6 landscapes, club select, wind, lie recovery*
1. **Aesthetic Name:** Augusta Editorial Scorecard *(Crisp Turf & Ivory)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#f7f5ee` (Scorecard ivory)
   - `SURFACE`: `#e6e2d3` (Linen)
   - `INK_PRIMARY`: `#183024` (Clubhouse pine)
   - `ACCENT`: `#2d7a47` (Fairway green)
   - `ALERT`: `#d44d27` (Pin-flag scarlet)
3. **Shape & Border Grammar:** `4px` scorecard corners; `1px solid rgba(24, 48, 36, 0.2)` ruled scorecard lines, `0 2px 6px rgba(24, 48, 36, 0.1)` light paper lift. **Font Pairing:** `Georgia / serif` classic clubhouse headings + `ui-monospace` yardage/wind/par table.
4. **HUD Layout Pattern:** **Top Ruled Scorecard Strip + Tall Top-Down Course Canvas + Bottom Horizontal Club-Selector Dock** — compact par/strokes/wind scorecard strip at top, tall vertical hole view with pull-back aim vector, bottom 4-button club selector + lie indicator.

---

### 25 — Velvet Vault (`25-velvet-vault`)
*Genre: Portrait dice-heist strategy (12-mark cases, dice locking, recasts, heat, tools)*
1. **Aesthetic Name:** Noir Casino Felt & Emerald Velvet
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#0d241c` (Emerald baize)
   - `SURFACE`: `#16382c` (Deep felt)
   - `INK_PRIMARY`: `#f6eedc` (Ivory bone)
   - `ACCENT`: `#e6b84c` (Champagne gold)
   - `ALERT`: `#e63946` (Laser-alarm red)
3. **Shape & Border Grammar:** `12px` casino-tray rounded corners; `1.5px solid rgba(230, 184, 76, 0.4)` inlaid gold trim, `inset 0 2px 8px rgba(0, 0, 0, 0.45)` recessed felt dice tray. **Font Pairing:** `Georgia / Didot` art-deco display + `ui-monospace` heat/target/recast pips.
4. **HUD Layout Pattern:** **Top Laser-Heat Meter + Center Vault Contract & 5-Dice Felt Tray + Bottom Tool Belt & Roll/Lock Split Bar** — horizontal 10-pip alarm meter at top, contract target card above a recessed 5-dice locking tray, bottom 2-slot crew tool chips + large Roll/Cash-In split CTA.

---

### 26 — Ember Choir (`26-ember-choir`)
*Genre: 72-board tactical color-chain game (tap adjacent colors, wilds, seals, relics)*
1. **Aesthetic Name:** Stained Glass & Cinder Cathedral
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#171219` (Charred nave)
   - `SURFACE`: `#261e29` (Lead frame)
   - `INK_PRIMARY`: `#f7f0e6` (Candlelight)
   - `ACCENT`: `#38bdf8` (Cobalt glass)
   - `ALERT`: `#f43f5e` (Rose-window ruby)
3. **Shape & Border Grammar:** `8px` leaded-glass cell frames; `2px solid #0e0a10` dark lead came borders, subtle inner luminosity (`inset 0 0 10px rgba(255, 255, 255, 0.08)`). **Font Pairing:** `Palatino / Georgia` choral headers + `system-ui` bold chain multipliers.
4. **HUD Layout Pattern:** **Top Relic & Objective Crest + Centered Leaded-Glass Grid Board + Bottom Live Chain Preview & Commit Pill** — compact goal counter + 3 relic medallions at top, large interactive color-chain board in center, bottom dynamic chain-length bar that transforms into Commit CTA when ≥2 linked.

---

### 27 — Junction Bloom (`27-junction-bloom`)
*Genre: Directed-graph train routing & timetable puzzle, points, bridges, freight*
1. **Aesthetic Name:** Vignelli Subway Transit Map *(Swiss Rail)*
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#fafaf7` (Transit tile white)
   - `SURFACE`: `#ecece6` (Station concrete)
   - `INK_PRIMARY`: `#121212` (Helvetica black)
   - `ACCENT`: `#0066cc` (Express line blue)
   - `ALERT`: `#ee352e` (Signal red)
3. **Shape & Border Grammar:** `999px` station nodes & route pills + `0px` crisp timetable tables; `2px solid #121212` bold transit-map rules, zero drop shadows. **Font Pairing:** `Helvetica Neue / Arial` bold transit signage + `ui-monospace` timetable beat clock.
4. **HUD Layout Pattern:** **Top Split-Flap Timetable Strip + Full-Bleed Transit Graph + Bottom Junction Switch & Step/Wait Bar** — horizontal stop-order checklist & beat clock at top, clean vector rail network in center, bottom 2-button Wait/Step + active junction-point toggle.

---

### 28 — Saffron Shift (`28-saffron-shift`)
*Genre: Fast-paced kitchen ticket & 3-station cooking puzzle, beats, dirty stations, VIP*
1. **Aesthetic Name:** Bistro Stainless & Saffron Copper
2. **Strict 5-Color Hex LUT:**
   - `BG`: `#1c1917` (Cast-iron slate)
   - `SURFACE`: `#2c2724` (Seasoned steel)
   - `INK_PRIMARY`: `#faf6ef` (Ticket paper)
   - `ACCENT`: `#f59e0b` (Saffron gold)
   - `ALERT`: `#ef4444` (Rush-ticket red)
3. **Shape & Border Grammar:** `6px` stainless-pan corners; `1.5px solid #443d38` brushed metal rim, `0 3px 0 #0f0d0c` grounded pan shadow. **Font Pairing:** `system-ui` bold kitchen-call sans + `ui-monospace` ticket countdowns.
4. **HUD Layout Pattern:** **Top Sliding Ticket Rail + 3-Column Cooking Station Bench + Bottom Serve/Clean/Wait Pass Bar** — horizontal row of active order tickets with beat deadlines at top, 3 side-by-side vertical station columns in center, bottom 3-action Pass bar.
