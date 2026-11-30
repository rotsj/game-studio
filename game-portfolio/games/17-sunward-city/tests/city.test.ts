import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  SCENARIOS,
  advance,
  act,
  build,
  connected,
  demolish,
  fresh,
  policyRoute,
  research,
  runPolicy,
  stats,
} from '../src/city';
describe('city rules', () => {
  it('ships 36 distinct terrain charters and 24 buildings', () => {
    expect(SCENARIOS).toHaveLength(36);
    expect(BUILDINGS).toHaveLength(24);
    expect(new Set(SCENARIOS.map((s) => s.terrainCells.join(','))).size).toBe(36);
  });
  it('requires the named entrance and connected road extension', () => {
    let c = fresh();
    expect(build(c, 0, 'road').cells[0].kind).toBeUndefined();
    c = build(c, 30, 'road');
    expect(connected(c)).toEqual(new Set([30]));
    c = build(c, 24, 'road');
    expect(connected(c).size).toBe(2);
    expect(build(c, 0, 'home').cells[0].kind).toBeUndefined();
    expect(build(c, 18, 'home').cells[18].kind).toBe('home');
  });
  it('makes tax reduce happiness and migration while connected utilities enable growth', () => {
    let c = fresh();
    for (const a of policyRoute(0).slice(0, 16))
      c =
        a.type === 'build'
          ? build(c, a.index!, a.kind!)
          : a.type === 'tax'
            ? { ...c, tax: a.value! }
            : c;
    const low = advance({ ...c, tax: 6 }),
      high = advance({ ...c, tax: 16 });
    expect(low.happiness!).toBeGreaterThan(high.happiness!);
    expect(low.population!).toBeGreaterThanOrEqual(high.population!);
  });
  it('requires an operating lab for research and makes policy effects causal', () => {
    let c = fresh();
    expect(research(c, 0)).toBe(c);
    for (const a of policyRoute(0)) {
      if (a.type === 'build') c = build(c, a.index!, a.kind!);
      if (c.cells.some((x) => x.kind === 'lab')) break;
    }
    const before = stats(c),
      after = stats(research(c, 0));
    expect(after.power).toBeGreaterThan(before.power);
    expect(research(c, 0).research).toContain(0);
  });
  it('produces public legal action routes rather than resource fixtures', () => {
    for (const s of SCENARIOS) {
      const route = policyRoute(s.id);
      expect(route[0]).toEqual({ type: 'tax', value: 9 });
      expect(
        route.some((a) => a.type === 'build' && a.index === s.entrance && a.kind === 'road'),
      ).toBe(true);
      const end = runPolicy(s.id);
      expect(end.month).toBeGreaterThanOrEqual(s.days);
    }
  });
  it('applies a real flood consequence when legal services are demolished', () => {
    let c = fresh(5);
    for (const action of policyRoute(5)) {
      c = act(c, action);
      if (c.month >= 5) break;
    }
    for (let i = 0; i < c.cells.length; i++)
      if (['fire', 'police', 'shelter', 'dam'].includes(c.cells[i].kind ?? '')) c = demolish(c, i);
    const beforeCash = c.cash;
    c = advance(c);
    expect(c.disaster).toContain('High water');
    expect(c.cash).toBeLessThan(beforeCash);
  });
});
