# Sunward City — production design

Sunward City is a portrait, low-poly coastal civic builder. It uses original Three.js geometry and a blue-water, green-land, sun-yellow palette.

## Play

Each charter begins with an empty 6×6 grid, its own terrain map and entrance, tax at 10%, and a tier-scaled public treasury (¤178–¤218). Roads must extend from that entrance through a road-only breadth-first network; non-road buildings must touch that reachable network. Homes become viable only with connected water, power, food, and enough road reach. Advance months to collect tax, commerce, jobs, port, and tourism income, pay upkeep, and meet every charter objective. High tax can reduce happiness and growth. Debt, prolonged unserved settlement, or an empty late settlement loses; demolition refunds 35%.

There are 36 terrain-distinct charters in Harbor, Orchard, Foundry, Windward, Festival, and Floodplain families, with six tiers in each family. Every test route starts from the charter's declared treasury and uses public build, research, tax, demolition, and advance actions only—no resource grants. Family objectives differ: trade, food reserve, jobs plus pollution, renewables plus sites, tourism/appeal/safety, and flood safety/works. Floodplain storms can impose cash loss and evacuation when safety is inadequate.

## System model

The 24 buildings have distinct inputs or outputs: roads form the entrance-rooted BFS network; cottages/apartments create capacity; farms food; water towers water; solar/wind/tidal dams power; clinics/schools/libraries services; fire/police/shelters/dams safety; parks/recycling pollution control; workshops/quarries jobs and haze; shops/markets/harbors commerce; hotels/stadium tourism; and laboratories enable and discount policies. Terrain restrictions make farms, wind, harbor, quarry, dam, solar, and apartments situational rather than universal.

All 12 policies modify a real rule: solar output, clean filters, dense permits, clinic range, wind output, visitor output, fire coverage, water range, smart-street income, crop output, resilience safety, and civic dividend income. A connected laboratory is required; policy prices fall with operating laboratories. Taxes, upkeep, haze, food, power, water, safety, seasonal disasters, score, happiness, growth, and treasury are derived per month in `src/city.ts`.

## Touch and persistence

Tap a Three.js raycast lot to construct; use Clear to demolish. The shelf, policies, tax controls, pause screen, onboarding, credits, and independent music/SFX toggles are touch targets. Saves are local and validate their scenario terrain, building, policy, and settings data before restore; corrupt or denied storage recovers in memory. Backgrounding pauses the city. The deployed PWA's offline cache behavior is verified in hosted Chromium/WebKit automation; this is not a physical-phone claim.
