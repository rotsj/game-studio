# Sunward City

**Browser entry** `game-portfolio/games/17-sunward-city/index.html` → `game-portfolio/games/17-sunward-city/src/main.ts`.

## Identity and baseline

`17-sunward-city` is a portrait low-poly coastal city builder. `game-portfolio/games/17-sunward-city/src/main.ts` starts a 6×6 charter. Players tap raycast lots to construct, connect roads from an entrance, set taxes, research policies, demolish and advance months. Homes need road, water, power and food. Finance, pollution, happiness, growth, safety and seasonal disasters drive success or failure. 36 terrain-distinct charters across six families, 24 buildings and 12 policies form the campaign baseline. Debt, persistent unserved settlement or late empty settlement loses. Sources include `game-portfolio/games/17-sunward-city/src/city.ts`, `game-portfolio/games/17-sunward-city/src/city-view.ts`, `game-portfolio/games/17-sunward-city/GAME-DESIGN.md`.

## Implementation and presentation

Three.js 0.187.0 is actively used by `game-portfolio/games/17-sunward-city/src/city-view.ts` for a low-poly WebGL city, while `game-portfolio/games/17-sunward-city/src/canvas-city-view.ts` provides a fallback. State and month derivation are in `game-portfolio/games/17-sunward-city/src/city.ts`. `game-portfolio/games/17-sunward-city/src/sim/kernel.ts` handles deterministic integration. HTML/CSS manages build shelves and controls. `game-portfolio/games/17-sunward-city/src/platform.ts` gives localStorage validation and recovery, generated Web Audio and service-worker caching. Models, materials and effects are generated in source rather than loaded as external assets. Sources include `game-portfolio/games/17-sunward-city/src/city-view.ts`, `game-portfolio/games/17-sunward-city/src/canvas-city-view.ts`, `game-portfolio/games/17-sunward-city/src/city.ts`, `game-portfolio/games/17-sunward-city/src/platform.ts`, `game-portfolio/games/17-sunward-city/package.json`.

Campaign and daily charters require the scenario goals. Sandbox has no charter victory and still applies the failure rules. Negative cash, an empty settlement after month five or absence of service from month four can lose a month transition. Press previews a proposed building and release raycasts the chosen parcel. The rotating orthographic camera, hemispheric and directional lights, generated meshes and a DPR cap of two drive the 3D view. Its animation clock is independent of the explicit Advance month action. The 2D route implements its own projected parcel selection. Small entrance-road links are easy to miss behind a building or HUD shelf. `game-portfolio/games/17-sunward-city/src/city.ts`, `game-portfolio/games/17-sunward-city/src/city-view.ts`, `game-portfolio/games/17-sunward-city/src/canvas-city-view.ts`, `game-portfolio/games/17-sunward-city/src/main.ts`.

## Runtime observation

Tapping the projected entrance lot changed parcel 30 to a road. The HUD confirmed that it joined the entrance road network. Both browsers used WebGL2. The projected map appeared beneath the objectives and build overlays. The fallback view was not exercised in these sessions. This opening action registered in Chromium and WebKit, and both served the game document from its service worker offline. `game-portfolio/arcade/tests/startup.spec.ts`. [Runtime conditions](../AUDIT.md#evidence-and-bounds)

## Assessment and decision

Retain and improve the TypeScript/Vite/Three.js implementation. Three is actively providing the 3D camera and lot interaction, and the fallback protects unsupported WebGL. Procedural low-poly geometry limits detailed civic animation, material richness and environmental effects. Renderer load and UI/view synchronization are the major risks. Complexity is **Very High** relative to the portfolio because it combines a rule-rich city model, 3D rendering, fallback and 36 scenario variants. Using the proposed Babylon profile here would require revalidating parcel projection and tap targeting in two views for the same monthly simulation.

**Static footprint.** The built game contains 12 files totaling 630.5 KiB. Its application JavaScript accounts for 576.7 KiB before compression. [Measurement method](../TECHNOLOGY-ASSESSMENT.md#measured-distribution)
