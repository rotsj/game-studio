import { describe, expect, it } from 'vitest';
import { RECIPES, SHIFTS, act, create, legalActions, validState } from '../src/rules';
import { play } from './helpers/policy';

describe('Saffron Shift rules', () => {
  it('has 12 recipes, 48 career shifts, and six mechanic families', () => {
    expect(RECIPES).toHaveLength(12);
    expect(new Set(RECIPES.map((r) => r.station))).toEqual(new Set(['grill', 'oven', 'pot']));
    expect(SHIFTS).toHaveLength(48);
    expect(new Set(SHIFTS.map((s) => s.family))).toHaveLength(6);
  });
  it('is deterministic, bounded and immutable on invalid moves', () => {
    const a = create(1, 77),
      b = create(1, 77);
    expect(a).toEqual(b);
    expect(validState(a)).toBe(true);
    expect(act(a, { type: 'serve', station: 'grill' })).toBe(a);
    expect(a.turn).toBe(0);
    const next = act(a, { type: 'wait' });
    expect(next.turn).toBe(1);
    expect(a.turn).toBe(0);
    expect(validState(next)).toBe(true);
  });
  it('only valid actions advance the kitchen clock', () => {
    let s = create(1, 4);
    const start = legalActions(s).find((a) => a.type === 'start')!;
    s = act(s, start);
    expect(s.turn).toBe(1);
    expect(act(s, { type: 'start', order: start.order })).toBe(s);
  });
  it('supports explicit cleaning and rejects allergy cooking on dirty stations', () => {
    const s = create(25, 3),
      allergy = s.orders.find((o) => o.allergy)!;
    const station = RECIPES.find((r) => r.id === allergy.recipe)!.station;
    const dirty = { ...s, dirty: { ...s.dirty, [station]: true } };
    expect(legalActions(dirty).some((a) => a.type === 'start' && a.order === allergy.id)).toBe(
      false,
    );
    expect(legalActions(dirty).some((a) => a.type === 'clean' && a.station === station)).toBe(true);
  });
  it('handles deterministic endless streams and validates hostile payloads', () => {
    expect(create(1, 'tonight', [], 'endless')).toEqual(create(1, 'tonight', [], 'endless'));
    expect(validState({ ...create(1), turn: NaN })).toBe(false);
    expect(validState({ ...create(1), orders: [] })).toBe(false);
  });
  it('applies every equipment effect and preserves a fully failed save', () => {
    const base = create(1, 12),
      sharp = create(1, 12, ['sharp']),
      warm = create(1, 12, ['warming']),
      bell = create(1, 12, ['bell']);
    const first = legalActions(base).find((a) => a.type === 'start')!;
    const b = act(base, first),
      sh = act(sharp, first),
      wa = act(warm, first);
    const station = b.orders[first.order].station!;
    expect(sh.jobs[station]!.readyAt).toBe(b.jobs[station]!.readyAt - 1);
    expect(wa.jobs[station]!.burnAt).toBe(b.jobs[station]!.burnAt + 2);
    expect(bell.orders[0].deadline).toBe(base.orders[0].deadline + 2);
    let failed = create(1, 12);
    for (let i = 0; i < 40 && failed.status === 'playing'; i++)
      failed = act(failed, { type: 'wait' });
    expect(failed.status).toBe('lost');
    expect(failed.lives).toBe(0);
    expect(validState(failed)).toBe(true);
  });
  it('policy clears all career shifts with base equipment and beats naive play', () => {
    const smart = SHIFTS.map((x) => play(create(x.id, x.id * 991)));
    const naive = SHIFTS.map((x) => play(create(x.id, x.id * 991), true));
    expect(smart.every((s) => s.status === 'won')).toBe(true);
    expect(smart.reduce((n, s) => n + s.served, 0)).toBeGreaterThan(
      naive.reduce((n, s) => n + s.served, 0),
    );
  });
  it('clears canonical, varied career, and endless seed campaigns', () => {
    const canonical = SHIFTS.map((x) => play(create(x.id, x.id)));
    const varied = Array.from({ length: 10 }, (_, n) =>
      SHIFTS.map((x) => play(create(x.id, (n + 1) * 100_003 + x.id * 977))),
    );
    const endless = Array.from({ length: 80 }, (_, seed) =>
      play(create(1, seed + 1, [], 'endless')),
    );
    expect(canonical.every((s) => s.status === 'won')).toBe(true);
    expect(varied.flat().every((s) => s.status === 'won')).toBe(true);
    expect(endless.every((s) => s.status === 'won')).toBe(true);
  });
});
