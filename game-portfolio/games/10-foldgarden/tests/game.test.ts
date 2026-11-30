import { describe, it, expect } from 'vitest';
import {
  GARDENS,
  createGarden,
  turnGarden,
  liftGarden,
  follow,
  releaseSeed,
  restoreGarden,
  medal,
  neighbor,
} from '../src/game';
import { solveVisible } from './solver';
describe('six spatial puzzle disciplines', () => {
  it('constructs 960 distinct affordable arrangements with working portals, gates and hinges', () => {
    const signatures = new Set<string>();
    for (let level = 0; level < GARDENS; level++)
      for (let seed = 0; seed < 20; seed++) {
        let g = createGarden(level, level * 100 + seed);
        const route = follow({ ...g, directions: g.solution, heights: g.solutionHeights });
        expect(route.won, `level ${level} seed ${seed}`).toBe(true);
        const done = new Set<number>();
        for (const i of route.path) {
          if (g.locked[i] || done.has(i)) continue;
          const group = g.links.find((p) => p.includes(i)) ?? [i];
          group.forEach((j) => done.add(j));
          let n = 0;
          while (g.directions[i] !== g.solution[i] && n++ < 4) g = turnGarden(g, i);
        }
        for (const i of g.lifts) {
          let n = 0;
          while (g.heights[i] !== g.solutionHeights[i] && n++ < 4) g = liftGarden(g, i);
        }
        expect(releaseSeed(g).status).toBe('won');
        expect(g.moves).toBeLessThanOrEqual(g.budget);
        signatures.add(
          JSON.stringify([
            g.start,
            g.end,
            g.solution,
            g.solutionHeights,
            g.trees,
            g.portals,
            g.keys,
            g.links,
          ]),
        );
      }
    expect(signatures.size).toBe(960);
  });
  it('solves all campaign gardens using only visible rules', () => {
    for (let level = 0; level < GARDENS; level++) {
      let g = createGarden(level);
      const result = solveVisible({ ...g, solution: [], solutionHeights: [] });
      expect(result.moves, `garden ${level}, ${result.nodes} nodes`).not.toBeNull();
      for (const m of result.moves!)
        g = m.kind === 'turn' ? turnGarden(g, m.tile) : liftGarden(g, m.tile);
      expect(releaseSeed(g).status).toBe('won');
    }
  }, 30000);
  it('introduces actual portal travel, key order, height and coupled-turn constraints', () => {
    const portal = createGarden(8);
    expect(portal.portals).toHaveLength(1);
    const [a, b] = portal.portals[0];
    expect([0, 1, 2, 3].some((d) => neighbor(a, d, portal.size) === b)).toBe(false);
    let gate = createGarden(16);
    gate = { ...gate, directions: gate.solution, heights: gate.solutionHeights };
    expect(follow(gate).won).toBe(true);
    gate.keys = [];
    expect(follow(gate).reason).toContain('Gate');
    let lifts = createGarden(24);
    lifts = { ...lifts, directions: lifts.solution, heights: lifts.solutionHeights };
    expect(follow(lifts).won).toBe(true);
    const path = follow(lifts).path,
      index = path.findIndex((i) => lifts.lifts.includes(i));
    lifts.heights = [...lifts.heights];
    lifts.heights[path[index]] = lifts.heights[path[index - 1]] >= 2 ? 0 : 3;
    expect(follow(lifts).won).toBe(false);
    const linked = createGarden(32),
      [x, y] = linked.links[0],
      turned = turnGarden(linked, x);
    expect(turned.directions[y]).toBe((linked.directions[y] + 1) % 4);
    const all = createGarden(47);
    expect(all.trees).toHaveLength(5);
    expect(
      all.portals.length + all.keys.length + all.lifts.length + all.links.length,
    ).toBeGreaterThan(8);
  });
  it('restores legal moves and rejects forged terrain or unpaired hinges', () => {
    let g = createGarden(40);
    g = turnGarden(liftGarden(g, g.lifts[0]), g.links[0][0]);
    expect(restoreGarden(JSON.parse(JSON.stringify(g)))).toEqual(g);
    expect(restoreGarden({ ...g, status: 'won' })).toBeNull();
    expect(restoreGarden({ ...g, moves: 999 })).toBeNull();
    const bad = { ...g, directions: [...g.directions] };
    bad.directions[g.links[0][0]] = (bad.directions[g.links[0][0]] + 1) % 4;
    expect(restoreGarden(bad)).toBeNull();
    const changed = { ...g, heights: [...g.heights] };
    changed.heights[g.start] = (changed.heights[g.start] + 1) % 4;
    expect(restoreGarden(changed)).toBeNull();
  });
  it('retains deterministic dailies and terminal loss', () => {
    expect(createGarden(47, 20261130, true)).toEqual(createGarden(47, 20261130, true));
    let g = createGarden(0);
    g.directions = Array(g.directions.length).fill(0);
    g = releaseSeed(releaseSeed(releaseSeed(g)));
    expect(g.status).toBe('lost');
    expect(turnGarden(g, g.start)).toBe(g);
    expect(medal(g)).toBe(0);
  });
});
