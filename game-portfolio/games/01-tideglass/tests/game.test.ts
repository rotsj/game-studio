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
  suggestedTurn,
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
    const almostOut = makeChart(48);
    almostOut.budget = 1;
    const lost = turn(almostOut, almostOut.pairs[0][0]);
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
  it('opens with a visible three-step surge, then resolves the clutch turn automatically', () => {
    let c = makeChart(0);
    expect(c.tiles.filter(Boolean)).toHaveLength(5);
    expect(suggestedTurn(c)).toBe(11);
    c = turn(c, 11);
    expect(trace(c).wet).toEqual(expect.arrayContaining([10, 11]));
    expect(c.combo).toBe(1);
    expect(c.status).toBe('playing');
    c = turn(c, 12);
    expect(c.combo).toBe(2);
    expect(c.status).toBe('playing');
    c = turn(c, 13);
    expect(c.status).toBe('won');
    expect(c.bestCombo).toBe(3);
    expect(c.score).toBeGreaterThan(0);
    expect(c.lastGain).toBeGreaterThan(0);
  });
  it('rewards reading the live route over filling pipes in an arbitrary order', () => {
    const play = (moves: number[]) => moves.reduce((chart, i) => turn(chart, i), makeChart(0));
    const flowing = play([11, 12, 13]);
    const backwards = play([13, 12, 11]);
    expect(flowing.status).toBe('won');
    expect(backwards.status).toBe('won');
    expect(flowing.score).toBe(975);
    expect(backwards.score).toBe(475);
    expect(stars(flowing)).toBe(3);
    expect(stars(backwards)).toBe(2);
  });
  it('resets a surge on dry preparation and caps it at five', () => {
    const c = makeChart(0);
    const dry = turn(c, 12);
    expect(dry.combo).toBe(0);
    const synthetic = { ...c, combo: 5, bestCombo: 5 };
    const capped = turn(synthetic, 11);
    expect(capped.combo).toBeLessThanOrEqual(5);
  });
  it('does not reward disconnecting and reconnecting the same water', () => {
    const opening = { ...makeChart(0), budget: 6 };
    const released = turn(opening, 11);
    const firstScore = released.score;
    const disconnected = turn(released, 11);
    expect(disconnected.score).toBe(firstScore);
    const reconnected = turn(disconnected, 11);
    expect(reconnected.score).toBe(firstScore);
    expect(reconnected.rewarded).toEqual(expect.arrayContaining([10, 11]));
  });
  it('repairs incomplete restored reward history with live water', () => {
    const live = turn(makeChart(0), 11);
    const restored = restore({ ...live, rewarded: [10] });
    expect(restored?.rewarded).toEqual(expect.arrayContaining([10, 11]));
  });
  it('allows one forgiving turn, then reports a true one-tile near-miss loss', () => {
    let c = makeChart(0);
    c = turn(c, 11);
    c = turn(c, 11);
    c = turn(c, 11);
    c = turn(c, 12);
    expect(c.used).toBe(c.budget);
    expect(c.status).toBe('lost');
    expect(trace(c).wet).toEqual(expect.arrayContaining([10, 11, 12]));
    expect(trace(c).wet).not.toContain(13);
  });
});
