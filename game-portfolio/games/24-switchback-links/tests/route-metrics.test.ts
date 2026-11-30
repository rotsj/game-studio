import { describe, expect, it } from 'vitest';
import { HOLES, legalPlan } from '../src/rules';
describe('route certification metrics', () => {
  it('proves 96 starter-bag routes with real frame budgets', () => {
    const routes = HOLES.flatMap((h) =>
      [false, true].map((alt) => ({ h, alt, p: legalPlan(h, ['draw', 'punch', 'bank'], alt, 7) })),
    );
    expect(routes).toHaveLength(96);
    expect(routes.every((r) => r.p.won)).toBe(true);
    expect(routes.every((r) => r.p.shots.length > 0 && r.p.shots.length <= 7)).toBe(true);
    expect(routes.every((r) => r.p.shots.every((s) => s.frames > 0 && s.frames <= 1200))).toBe(
      true,
    );
    expect(new Set(routes.map((r) => r.h.terrain)).size).toBe(6);
  });
  it('keeps terrain and club mechanics materially distinct', () => {
    const fair = legalPlan(HOLES[0], ['draw', 'punch', 'bank'], false),
      ice = legalPlan(HOLES[24], ['draw', 'punch', 'bank'], false),
      bank = legalPlan(HOLES[32], ['draw', 'punch', 'bank'], false),
      wind = legalPlan(HOLES[40], ['draw', 'punch', 'bank'], false);
    expect(
      new Set([
        fair.shots[0].frames,
        ice.shots[0].frames,
        bank.shots[0].frames,
        wind.shots[0].frames,
      ]).size,
    ).toBeGreaterThan(1);
    expect(HOLES.slice(32).some((h) => h.gates.length > 0)).toBe(true);
  });
});
