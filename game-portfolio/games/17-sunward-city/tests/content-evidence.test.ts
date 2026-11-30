import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  type City,
  type Kind,
  RESEARCH,
  SCENARIOS,
  act,
  advance,
  build,
  fresh,
  objectiveStatus,
  policyRoute,
  research,
  runPolicy,
  stats,
} from '../src/city';
describe('charter evidence', () => {
  it('runs every charter only from its declared initial budget and public actions', () => {
    for (const s of SCENARIOS) {
      const route = policyRoute(s.id);
      expect(
        route.every((a) => ['build', 'advance', 'research', 'tax', 'demolish'].includes(a.type)),
      ).toBe(true);
      const end = runPolicy(s.id);
      expect(end.status, `${s.id}: ${JSON.stringify(objectiveStatus(end))}`).toBe('won');
      expect(end.month).toBeGreaterThanOrEqual(s.days);
      expect(objectiveStatus(end).every((x) => x.met)).toBe(true);
    }
  });
  it('gives every building its named causal effect in controlled metric fixtures', () => {
    // These deliberately controlled unit fixtures isolate a building's effect;
    // the preceding charter test separately proves legal fresh-budget play.
    const roads = [0, 1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34];
    const fixture = (...entries: [number, Kind][]): City => {
      const c = fresh(0);
      const kinds = new Map<number, Kind>(roads.map((i) => [i, 'road'] as [number, Kind]));
      for (const [i, kind] of entries) kinds.set(i, kind);
      return {
        ...c,
        population: 8,
        cells: c.cells.map((cell, i) => ({ ...cell, kind: kinds.get(i) })),
      };
    };
    const homes: [number, Kind][] = [
      [3, 'home'],
      [7, 'home'],
    ];
    const effect = (kind: Kind, support: [number, Kind][] = []) =>
      stats(fixture(...homes, ...support, [9, kind]));
    expect(BUILDINGS).toHaveLength(24);
    expect(stats(fixture(...homes)).connected).toBeLessThan(
      stats(fixture(...homes, [9, 'road'])).connected,
    );
    expect(effect('home').homes).toBeGreaterThan(stats(fixture(...homes)).homes);
    expect(effect('tower').homes).toBeGreaterThan(stats(fixture(...homes)).homes);
    expect(effect('water').water).toBeGreaterThan(0);
    expect(effect('solar').power).toBeGreaterThan(0);
    expect(effect('wind').power).toBeGreaterThan(0);
    expect(effect('dam').power).toBeGreaterThan(0);
    expect(effect('farm').food).toBeGreaterThan(0);
    expect(effect('shop').commerce).toBeGreaterThan(0);
    expect(effect('market').commerce).toBeGreaterThan(0);
    expect(effect('factory').jobs).toBeGreaterThan(0);
    expect(effect('mine').jobs).toBeGreaterThan(0);
    expect(effect('port').jobs).toBeGreaterThan(0);
    expect(effect('park', [[15, 'factory']]).pollution).toBeLessThan(
      stats(fixture(...homes, [15, 'factory'])).pollution,
    );
    expect(effect('recycle', [[15, 'factory']]).pollution).toBeLessThan(
      stats(fixture(...homes, [15, 'factory'])).pollution,
    );
    expect(effect('clinic').health).toBeGreaterThan(0);
    expect(effect('fire').safety).toBeGreaterThan(0);
    expect(effect('police').safety).toBeGreaterThan(0);
    expect(effect('shelter').safety).toBeGreaterThan(0);
    expect(effect('school').education).toBeGreaterThan(0);
    expect(effect('library').education).toBeGreaterThan(0);
    const visitors = [[15, 'park'] as [number, Kind], [19, 'fire'] as [number, Kind]];
    expect(effect('hotel', visitors).tourism).toBeGreaterThan(0);
    expect(effect('stadium', visitors).tourism).toBeGreaterThan(0);
    const lab = fixture(...homes, [9, 'lab']);
    expect(research(lab, 0).research).toContain(0);
    expect(build(fixture(...homes), 9, 'tower').cells[9].kind).toBeUndefined();
  });
  it('makes every research policy causally alter its supported rule', () => {
    const at = (scenario: number, required: string) => {
      let c = fresh(scenario);
      for (const action of policyRoute(scenario)) {
        c = act(c, action);
        if (c.cells.some((x) => x.kind === 'lab') && c.cells.some((x) => x.kind === required))
          return c;
      }
      throw new Error(`missing legal ${required} setup`);
    };
    const metricCases: [number, number, string, keyof ReturnType<typeof stats>][] = [
      [0, 0, 'solar', 'power'],
      [1, 2, 'factory', 'pollution'],
      [4, 3, 'wind', 'power'],
      [5, 4, 'hotel', 'tourism'],
      [6, 0, 'fire', 'safety'],
      [7, 0, 'water', 'water'],
      [9, 0, 'farm', 'food'],
      [10, 5, 'shelter', 'safety'],
    ];
    for (const [id, scenario, building, metric] of metricCases) {
      const c = at(scenario, building),
        after = research(c, id);
      expect(after.research.includes(id), RESEARCH[id]).toBe(true);
      expect(stats(after)[metric], RESEARCH[id]).not.toBe(stats(c)[metric]);
    }
    // Dense permits changes buildability; smart streets and civic dividend change revenue.
    let tower = at(0, 'solar');
    const permitted = research(tower, 2);
    expect(permitted.research).toContain(2);
    expect(
      Array.from({ length: 36 }, (_, i) => build(permitted, i, 'tower')).some(
        (n, i) => n.cells[i]?.kind === 'tower',
      ),
    ).toBe(true);
    for (const id of [8, 11]) {
      const c = advance(at(0, 'shop')),
        after = research(c, id);
      expect(advance(after).cash - after.cash, RESEARCH[id]).toBeGreaterThan(
        advance(c).cash - c.cash,
      );
    }
    // Clinic network increases the coverage radius on an actual legal clinic parcel.
    let clinic = at(0, 'shop');
    for (let i = 0; i < 36; i++) {
      const n = build(clinic, i, 'clinic');
      if (!clinic.cells[i].kind && n.cells[i]?.kind === 'clinic') {
        clinic = n;
        break;
      }
    }
    expect(stats(research(clinic, 3)).health).toBeGreaterThan(stats(clinic).health);
  });
});
