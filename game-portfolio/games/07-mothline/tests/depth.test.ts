import { it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { gardens, routeFor } from '../src/rules';
import { builds, simulate, bestBuild } from './policies';
it('compares actual build choices over all garden routes', () => {
  const rows = gardens.map((name, room) => ({
    garden: room + 1,
    name,
    route: routeFor(room),
    legacy: simulate(room, 'legacy').garden.status,
    builds: builds.map((build) => ({
      name: build.name,
      result: simulate(room, build).garden.status,
      health: simulate(room, build).garden.health,
    })),
    best: bestBuild(room).build.name,
  }));
  writeFileSync('evidence/depth-policy.json', JSON.stringify(rows, null, 2));
  for (const row of rows)
    expect(
      row.builds.some((b) => b.result === 'win'),
      `garden ${row.garden}`,
    ).toBe(true);
}, 30000);
