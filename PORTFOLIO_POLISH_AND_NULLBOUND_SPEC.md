# Unified Engineering Spec: Arcade Hub Hardening & `nullbound` Kernel Integration (`01–28`)

## Context & Current State
The repository already implements the unified Arcade Hub (`/`) linking to 28 individual subpath PWA games (`/games/01-*` through `/games/28-*`), and all 28 games have completed their visual and UX overhaul. However, the Arcade Hub wiring, subpath PWA isolation, and internal game loops were rapidly assembled ("vibe coded") and require production-grade hardening alongside `nullbound` deterministic kernel integration.

## Non-Negotiable Preservation Invariants
1. **Zero Visual or Theme Regressions:** Do NOT alter any game's assigned color palette (`THEME_MANIFEST.md`), typography, bespoke HUD layout, onboarding cues, or game feel.
2. **Strict Layer Separation (`L1–L5`):**
   - **L1 (Hub & PWA Shell):** Manifests, Service Workers, viewport safe-area handling, WebAudio unlock, and `localStorage` persistence[cite: 1].
   - **L2 (`nullbound` Kernel):** Seeded PRNG, deterministic math primitives, and reproducible state stepping[cite: 1].
   - **L3 (Game Simulation `src/sim/`):** 100% pure TypeScript. Zero imports from DOM, `window`, `document`, Canvas, WebGL, or WebAudio[cite: 1].
   - **L4 / L5 (Presentation & Renderer):** Consumes read-only simulation state (`Readonly<TState>`) and domain events without mutating simulation rules[cite: 1].

---

## Part 1: Arcade Hub & Subpath PWA Polish (`/` & `/games/01–28/`)

Audit and harden the root Arcade Hub and all 28 subpath builds so installation, offline caching, and navigation feel like a cohesive native iOS suite on **iPhone 17 Pro Max (`440×956` portrait)**:

### 1. Subpath PWA Isolation (All 28 Games)
Verify and fix every game in `games/01-*` through `games/28-*`:
- **Relative Asset Resolution:** Ensure bundler configs (`vite.config.ts` or equivalent) use `base: './'` so zero JS/CSS/font/icon paths resolve to `/` instead of `/games/<slug>/`.
- **Scoped `manifest.webmanifest`:**
  - Set `"id": "/games/<folder-name>/"`, `"start_url": "./"`, and `"scope": "./"`.
  - Confirm unique `"name"`, `"short_name"`, `"theme_color"`, `"background_color"`, and valid `192×192` / `512×512` / `apple-touch-icon` PNGs.
- **Collision-Free Service Workers (`sw.js`):**
  - Register via `navigator.serviceWorker.register('./sw.js', { scope: './' })`.
  - Enforce a unique cache namespace per game (`<slug>-v1`) caching only relative paths (`./`, `./index.html`, `./manifest.webmanifest`, plus hashed assets) so games never evict or overwrite each other's offline caches.
  - Handle updates gracefully without force-reloading mid-gameplay.
- **Standalone-Aware `"← Arcade"` Navigation:**
  - In normal Safari browser tabs, render a safe-area-padded (`env(safe-area-inset-top)`) **"← Arcade"** pill on the Title Screen linking back to `../../`.
  - When launched from the iOS Home Screen (`window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true`), hide the **"← Arcade"** button completely.

### 2. Root Arcade Hub Polish (`/`)
Refactor the root launcher (`hub/` -> `dist/`) from rough scaffolding into a fast, responsive, zero-jank arcade shelf:
- **Safe-Area & Scroll Ergonomics:** Respect `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`, prevent horizontal overflow, and ensure smooth momentum scrolling with instant tap response (`touch-action: manipulation`).
- **Live Cross-Game Progress Badges:** Safely read each game's `localStorage` save keys (wrapped in `try/catch` against corrupted JSON) to display subtle `Played` / `Best Score` / `Stage` badges on game cards.
- **Instant Filtering & Search:** Clean category filter pills (`All (28)`, `Puzzle`, `Cards & Dice`, `Strategy`, `Action & Arcade`) + instant title/tag filter with zero layout shift.
- **Unified Build & Cloudflare Config:** Ensure `npm run build` at the root cleanly builds the Hub into `dist/` and all 28 games into `dist/games/<folder-name>/`, paired with a single root `wrangler.toml` (`pages_build_output_dir = "dist"`) and `_headers` (`Service-Worker-Allowed: /`).

---

## Part 2: `nullbound` Deterministic Kernel Integration

Integrate `nullbound` into all eligible systemic, procedural, turn-based, card, dice, and puzzle games while keeping continuous rigid-body physics/3D engines clean[cite: 1]:

### 1. Eligibility Matrix
- **Full `nullbound` Migration (22 Games):**
  Replace all gameplay `Math.random()` calls and hand-rolled RNGs in `src/sim/` with `nullbound`'s seeded PRNG and deterministic helpers[cite: 1]:
  `01-tideglass`, `02-kilnkeeper`, `03-rookwake`, `04-bramble-atlas`, `06-bellwether`, `07-mothline`, `09-the-ninth-seal`, `10-foldgarden`, `11-redline-descent`, `12-ashen-expedition`, `13-lucky-factory`, `14-crown-and-consequence`, `15-corebound`, `16-tint-tactics`, `19-wordweft`, `20-dreadkeep`, `22-brine-and-brass`, `23-vellum-oath`, `25-velvet-vault`, `26-ember-choir`, `27-junction-bloom`, `28-saffron-shift`.
- **Seeded Layout Only / Keep Native Physics (6 Games):**
  Keep native Matter.js / Three.js / continuous physics steppers intact, using `nullbound` only where seeded level/wind/course generation applies:
  `05-countercurrent`, `08-cairnfall`, `17-sunward-city`, `18-clockwork-house`, `21-ricochet-radio`, `24-switchback-links`.

### 2. Per-Game `nullbound` Implementation Standards
1. **Clean Dependency Wiring:** Link/install `nullbound` in `games/[XX]-*/package.json` so both `npm test` and the root `npm run build` succeed deterministically.
2. **Zero `Math.random()` in `src/sim/`:** Store the active `nullbound` RNG seed/state inside the serializable game state so saves, resumes, and retries remain deterministic.
3. **Fairness & Anti-Deadlock Guarantees:**
   - Validate generated boards, puzzle layouts, or opening hands against `nullbound` seeds so the player never starts in an unwinnable or deadlocked state[cite: 2].
   - Ensure state transitions `(State, Action) => NextState` remain pure and reproducible (powering existing **Undo** buttons cleanly)[cite: 1].
4. **Automated Determinism Test (`tests/determinism.spec.ts`):**
   - Assert that replaying identical `(seed, actionLog)` sequences twice produces identical final state snapshots[cite: 1].
   - Simulate 50+ turns across 10 distinct `nullbound` seeds in Vitest to confirm zero deadlocks, NaN values, or uncaught exceptions.

---

## Part 3: Execution Order & End-to-End Verification

Execute in two clean stages (1–2 games per agent session for Part 2 to prevent context drift):
1. **Stage A — Arcade Hub & Subpath PWA Audit:** Polish the root Hub (`/`), enforce subpath `base: './'`, scoped manifests/SWs, and standalone-aware `"← Arcade"` buttons across `01–28`, and verify `npm run build` produces a complete `dist/`.
2. **Stage B — `nullbound` Kernel Migration (`01–28`):** Migrate each eligible game's `src/sim/` to `nullbound` and add `tests/determinism.spec.ts`.
3. **Stage C — Full-Portfolio Playwright Smoke Gate (`tests/portfolio-smoke.spec.ts`):**
   Run Playwright on mobile portrait emulation (`440×956`, touch enabled) against the built `dist/` server to verify:
   - `/` loads with all 28 cards, working filters, and zero console errors.
   - All 28 `/games/<slug>/` routes boot cleanly, serve `200 OK` for `./manifest.webmanifest` and `./sw.js`, register their Service Worker under `/games/<slug>/`, and navigate back to `/` via `"← Arcade"`.