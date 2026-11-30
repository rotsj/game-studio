import { describe, it, expect } from 'vitest';
import {
  CHARTS,
  makeChart,
  turn,
  trace,
  release,
  rotate,
  restore,
  stars,
  neighbor,
} from '../src/game';
import { solveVisible } from './solver';
describe('six different water-network disciplines', () => {
  it('generates affordable sealed networks over all 60 charts and 1,200 seeds', () => {
    const signatures = new Set<string>();
    for (let level = 0; level < CHARTS; level++)
      for (let seed = 0; seed < 20; seed++) {
        let c = makeChart(level, level * 100 + seed);
        const network = trace({ ...c, tiles: c.solution, valves: c.solutionValves }).wet;
        const used = new Set<number>();
        for (const i of network) {
          if (c.locked[i] || used.has(i)) continue;
          const group = c.pairs.find((p) => p.includes(i)) ?? [i];
          group.forEach((j) => used.add(j));
          let n = 0;
          while (
            group.some(
              (j) => c.tiles[j] !== c.solution[j] || c.valves[j] !== c.solutionValves[j],
            ) &&
            n++ < 4
          )
            c = turn(c, i);
        }
        expect(trace(c).connected, `chart ${level}, seed ${seed}`).toBe(true);
        expect(c.used).toBeLessThanOrEqual(c.budget);
        expect(release(c).status).toBe('won');
        signatures.add(
          JSON.stringify([c.source, c.ends, c.solution, c.required, c.solutionValves, c.pairs]),
        );
      }
    expect(signatures.size).toBe(1200);
  });
  it('can be solved from visible information, without the stored answer', () => {
    for (let level = 0; level < CHARTS; level++) {
      let c = makeChart(level);
      const answer = solveVisible({ ...c, solution: [], solutionValves: [], rotations: [] });
      expect(answer.moves, `chart ${level}, nodes ${answer.nodes}`).not.toBeNull();
      for (const i of answer.moves!) c = turn(c, i);
      expect(release(c).status).toBe('won');
    }
  }, 30000);
  it('has genuine delivery, direction, branching and coupling constraints', () => {
    for (let level = 0; level < 60; level++) {
      const c = makeChart(level),
        pack = Math.floor(level / 10);
      expect(c.size).toBe(pack >= 3 ? 6 : 5);
      if (pack === 1 || pack === 5) expect(c.required.length).toBe(2);
      if (pack === 2 || pack === 5) expect(c.valves.filter(Boolean).length).toBeGreaterThan(0);
      if (pack === 3 || pack === 5) expect(c.ends.length).toBeGreaterThan(1);
      if (pack >= 4) {
        expect(c.pairs.length).toBe(3);
        const [a, b] = c.pairs[0],
          m = turn(c, a);
        expect(m.tiles[b]).toBe(rotate(c.tiles[b]));
      }
    }
    const arrow = makeChart(20);
    arrow.tiles = [...arrow.solution];
    arrow.valves = [...arrow.solutionValves];
    expect(trace(arrow).connected).toBe(true);
    const i = arrow.valves.findIndex(Boolean),
      out = arrow.valves[i];
    arrow.valves[i] = arrow.tiles[i] ^ out;
    expect(trace(arrow).connected).toBe(false);
    const delivery = makeChart(10);
    delivery.tiles = [...delivery.solution];
    delivery.valves = [...delivery.solutionValves];
    delivery.required.push(delivery.tiles.findIndex((_, i) => !trace(delivery).wet.includes(i)));
    expect(trace(delivery).connected).toBe(false);
  });
  it('preserves endpoints, boundaries, loss and safe save restoration', () => {
    const c = makeChart(48);
    expect(turn(c, c.source)).toBe(c);
    expect(neighbor(0, 0, 5)).toBe(-1);
    expect(turn(c, -1)).toBe(c);
    expect(restore(JSON.parse(JSON.stringify(turn(c, c.pairs[0][0]))))).not.toBeNull();
    expect(restore({ ...c, rotations: [3] })).toBeNull();
    expect(restore({ ...c, used: 999 })).toBeNull();
    expect(restore({ ...c, status: 'won' })).toBeNull();
    const bad = { ...c, rotations: [...c.rotations] };
    bad.rotations[c.pairs[0][0]] = (bad.rotations[c.pairs[0][0]] + 1) % 4;
    expect(restore(bad)).toBeNull();
    c.tiles = Array(c.tiles.length).fill(1);
    const lost = release(release(release(c)));
    expect(lost.status).toBe('lost');
    expect(turn(lost, 1)).toBe(lost);
    expect(stars(lost)).toBe(0);
  });
  it('repeats daily seeds and distinguishes remixes', () => {
    expect(makeChart(57, 20261130, true)).toEqual(makeChart(57, 20261130, true));
    expect(makeChart(57, 20261131, true).solution).not.toEqual(
      makeChart(57, 20261130, true).solution,
    );
  });
});
