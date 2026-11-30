import { describe, it, expect } from 'vitest';
import { fresh, act, choose, valid, commissions, recipeNeeds, marketFor } from '../src/rules';
describe('pottery economy', () => {
  it('supports a complete multi-market strategy and rejects a single-contract policy', () => {
    let s = fresh();
    for (let n = 0; n < 40 && !s.ended; n++) {
      const id =
        s.market
          .filter((id) => !s.completed[id])
          .sort(
            (a, b) =>
              commissions[a].clay +
              commissions[a].glaze -
              commissions[b].clay -
              commissions[b].glaze,
          )[0] ?? s.market[0];
      s = choose(s, id);
      const order = commissions[s.order];
      s = act(
        s,
        s.clay < order.clay
          ? 'dig'
          : s.glaze < order.glaze
            ? 'glaze'
            : s.fuel < 1
              ? 'split'
              : s.heat < order.heat
                ? 'stoke'
                : s.heat > order.heat + 3
                  ? 'cool'
                  : 'fire',
      );
    }
    expect(s.ended).toBe('won');
    expect(s.renown).toBeGreaterThanOrEqual(34);
    expect(s.fired).toBeGreaterThanOrEqual(8);
    expect(new Set(s.families).size).toBeGreaterThanOrEqual(3);
  });
  it('cannot overspend resources even on repeated invalid actions', () => {
    let s = fresh();
    for (let i = 0; i < 100; i++) {
      s = act(s, (['fire', 'upgrade', 'glaze', 'stoke'] as const)[i % 4]);
      expect(valid(s)).toBe(true);
    }
  });
  it('ends four markets on gathering and fails an unproductive year', () => {
    let s = fresh();
    for (let i = 0; i < 40; i++) s = act(s, 'dig');
    expect(s.ended).toBe('lost');
    expect(s.season).toBe(4);
  });
  it('requires correct heat, uses commission quantities and cracks overfired pots', () => {
    let s = { ...fresh(), heat: 12 };
    const n = act(s, 'fire');
    expect(n.fired).toBe(0);
    expect(n.clay).toBe(s.clay - commissions[s.order].clay);
    expect(n.renown).toBe(0);
    expect(act(fresh(), 'fire').day).toBe(1);
  });
  it('rotates four finite seeded contracts per market and validates saves', () => {
    const s = fresh(99);
    expect(s.market).toHaveLength(4);
    expect(choose(s, s.market[2]).order).toBe(s.market[2]);
    expect(choose(s, 23).order).toBe(s.order);
    expect(valid({ ...fresh(), clay: -1 })).toBe(false);
    expect(valid({ ...fresh(), completed: [] })).toBe(false);
    expect(marketFor(99, 2)).toEqual(marketFor(99, 2));
    expect(marketFor(99, 2)).not.toEqual(marketFor(100, 2));
    expect(recipeNeeds({ ...commissions[1], recipe: 'smoke' }).glaze).toBe(
      commissions[1].glaze - 1,
    );
  });
  it('contains 24 contracts across four craft families, so a cup-only plan cannot cover a year', () => {
    expect(commissions).toHaveLength(24);
    expect(new Set(commissions.map((c) => c.family)).size).toBe(4);
    const s = fresh(77);
    expect(s.market.every((id) => commissions[id].family === 'table')).toBe(true);
    let next = s;
    for (let i = 0; i < 10; i++) next = act(next, 'dig');
    expect(next.market.some((id) => commissions[id].family !== 'table')).toBe(true);
  });
});
