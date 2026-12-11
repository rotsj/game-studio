import { describe, it, expect } from 'vitest';
import { fallback, start, fishX, step, settle, turn, type Expedition } from '../src/rules';
import { restoreBrineHost } from '../src/sim/kernel';
import { sightings, positions, type View } from '../src/sea';
const view: View = {
  guided: false,
  pressed: false,
  preview: null,
  quiet: false,
  time: 150,
  fraction: 0.5,
  prior: null,
};
describe('naturalist window', () => {
  it('resolves Silt sonar independently from capture width and cosmetic interpolation', () => {
    const r = start(4, 4);
    r.depth = 42;
    r.line = 0.1;
    r.fish = [
      { id: 7, species: 24, depth: 56, x: 0.8, phase: 0, taken: false },
      { id: 8, species: 25, depth: 57.01, x: 0.1, phase: 0, taken: false },
    ];
    const old = structuredClone(r);
    old.depth -= 1;
    old.line = 0.3;
    expect(sightings(r).map((f) => f.id)).toEqual([7]);
    expect(Math.abs(fishX(r, r.fish[0]) - r.line)).toBeGreaterThan(r.gear.radius);
    expect(positions(r, { ...view, prior: old }).depth).toBe(41.5);
    expect(positions(r, { ...view, quiet: true, prior: old }).line).toBe(r.line);
    while (r.depth < 56) step(r);
    expect(r.catches).toEqual([]);
  });
  it('resumes a pre-chain hold with its saved fish positions through one damaged bank', () => {
    const old = fallback();
    old.seen = true;
    old.run = start(928, 3);
    const r = old.run;
    r.depth = 34;
    r.maxDepth = 34;
    r.integrity = 83;
    r.fish[4].x = 0.247;
    r.catches = [
      { species: 20, weight: 1, damaged: true },
      { species: 19, weight: 2, damaged: false, value: 137 },
    ];
    delete (r as Partial<Expedition>).catchCombo;
    delete (r as Partial<Expedition>).bestCatchCombo;
    const host = restoreBrineHost(old),
      direct = structuredClone(old);
    expect(host.getState().entities.run?.fish).toEqual(r.fish);
    host.dispatch({ type: 'SURFACE', payload: {} });
    turn(direct.run!);
    while (direct.run!.phase === 'ascent') {
      step(direct.run!, false);
      const next = host.dispatch({ type: 'STEP', payload: { hold: false } }).snapshot.entities.run;
      expect(next).toEqual(direct.run);
    }
    const earned = settle(direct, true, '2026-03-01');
    expect(host.dispatch({ type: 'BANK', payload: { day: '2026-03-01' } }).events[0].data).toEqual({
      earned,
    });
    expect(host.getState().entities.credits).toBe(direct.credits);
    expect(host.dispatch({ type: 'BANK', payload: { day: '2026-03-01' } }).events).toEqual([]);
  });
});
