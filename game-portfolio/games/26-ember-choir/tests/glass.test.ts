import { describe, expect, it } from 'vitest';
import { fresh } from '../src/session';
import { makeRun, createEmberChoirHost } from '../src/sim/kernel';
import { settlePlan } from '../src/window';
import { resolve, STAGES } from '../src/rules';

describe('column settlement follows the authoritative compaction', () => {
  for (const [len, hp] of [
    [2, 2],
    [3, 1],
  ])
    it(`armor after a ${len}-voice chain`, () => {
      const a = makeRun(fresh(), 12, 'career', '2026-12-01');
      for (const i of [12, 13, 14]) a.cells[i] = { hue: 'pink', kind: 'choir' };
      a.cells[12] = { hue: 'pink', kind: 'armor', hp: 2 };
      a.path = [12, 13, 14].slice(0, len);
      const plan = settlePlan(a),
        result = resolve({ ...STAGES[12], cells: a.cells }, a.cells, a.path, []);
      const to = [...plan.moves].find(([, src]) => src === 12)![0];
      expect(result.cells[to]).toEqual({ hue: 'pink', kind: 'armor', hp });
      expect(plan.damaged.has(12)).toBe(len === 3);
      for (const [target, source] of plan.moves) {
        expect(a.cells[target]).not.toBeNull();
        if (source !== null) {
          expect(source % 6).toBe(target % 6);
          expect(source).toBeLessThanOrEqual(target);
        }
      }
    });
  it('a wild bridge damages the boss, changes its hue, and carries a resonance credit', () => {
    const s = fresh(),
      a = makeRun(s, 48, 'career', '2026-12-01');
    a.cells[12] = { hue: 'pink', kind: 'choir' };
    a.cells[13] = { hue: 'wild', kind: 'choir' };
    a.cells[14] = { hue: 'wild', kind: 'boss', hp: 3 };
    a.path = [12, 13, 14];
    a.resonance = 2;
    s.active = a;
    const host = createEmberChoirHost();
    host.dispatch({ type: 'HYDRATE_SAVE', payload: { save: s, view: 'play' } });
    const result = host.dispatch({ type: 'COMMIT_CHAIN', payload: {} });
    const after = host.getState().entities.save.active!;
    expect(after.cells.find((c) => c?.kind === 'boss')).toMatchObject({ hp: 2, hue: 'gold' });
    expect(after.objectives.boss).toBe(1);
    expect(after.turns).toBe(1);
    expect(after.bonusTurns).toBe(1);
    expect(after.resonance).toBe(0);
    expect(result.events.some((e) => e.type === 'SURGE_TRIGGERED')).toBe(true);
  });
});
