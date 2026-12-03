# Portfolio Overhaul Standard: From 2/10 Prototype to App Store Craft

## Core Diagnosis
The existing games in `games/` compile and run, but they play like 2/10 prototypes:
1. **Guesswork UX:** Players have to read instructions or guess what is interactive instead of the game immediately showing the first valid move on frame 1.
2. **Shallow Loops:** Basic win/lose rules with no combo tension, risk/reward trade-offs, or forward "red thread" progression.
3. **Generic AI Visuals:** Default layouts, flat boxes, weak figure-ground contrast, and zero tactile weight or personality.

## Non-Negotiable Upgrade Standards (Apply to Assigned Game Only)

### 1. Zero-Text "Show, Don't Tell" Onboarding
- **Ban instruction modals and walls of text.**
- On the first frame of gameplay, use **diegetic visual affordances** (subtle pulsing highlights on valid targets, a faint animated ghost-hand gesture that vanishes on first touch, and live previews of where a piece/card will land before releasing).
- Every interactive piece, card, or tile must respond immediately on `pointerdown` (slight lift, `1.06x` scale, deeper shadow, or tilt toward finger).

### 2. Mechanical Depth & "Red Thread" Progression
Keep the game's core theme, but deepen the rules so every decision matters:
- **Combo & Risk/Reward Hook:** Add escalating multipliers, chain reactions, adjacency synergies, or tight move/resource budgets so smart plays feel dramatically better than random taps.
- **Forward Progression ("Red Thread"):** Structure play into escalating stages/rounds with clear goals, leftover-move/resource bonus cascades, and distinct stage modifiers.
- **Near-Miss & Instant Retry:** Losses must feel earned (*"just 1 move short!"*), with a `< 0.3s` instant retry button and zero friction.

### 3. Bespoke Visual & Sound Identity (Anti-Clone Rule)
- **Every game must look and feel unmistakably different from its neighbors.**
- Ban generic purple/blue gradients, standard dashboard cards, emojis as game assets, and identical HUD layouts.
- Commit to **one bold visual identity** tailored to the game's theme (e.g., tactile linen cards on warm wood, crisp Swiss editorial grid, dark alchemical brass & ink, hand-cut paper diorama, or retro analog instrumentation) with custom SVG/Canvas artwork and high-contrast figure-ground separation.
- Synthesize subtle, pitch-escalating WebAudio cues (`+1` semitone per combo step) unlocked on first touch, with independent SFX/Music toggles.

### 4. Mobile Safari PWA & Visual Verification
- Target **iPhone 17 Pro Max** portrait (`440x956`, `viewport-fit=cover`, safe-area insets respected, offline Service Worker, persistent `localStorage` save).
- Run Playwright mobile emulation (`440x956`, touch enabled) to play through onboarding, trigger a combo, and save 4 screenshots inside the game's folder (`screenshots/01-title.png`, `02-onboarding.png`, `03-gameplay.png`, `04-gameover.png`). Inspect the screenshots to verify visual hierarchy and zero overlap before finishing.