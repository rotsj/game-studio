import { it, expect } from 'vitest';
import { fresh, valid, earn, equip, daySeed, dailyShifts } from '../src/session';
import { create } from '../src/rules';
it('active saves enforce career/endless boundaries and valid kitchen state', () => {
  const s = fresh();
  s.active = {
    game: create(1),
    mode: 'career',
    day: '2026-11-30',
    index: 0,
    total: 0,
    chain: 0,
    credited: false,
  };
  expect(valid(s)).toBe(true);
  expect(valid({ ...s, active: { ...s.active, mode: 'endless' } })).toBe(false);
  expect(valid({ ...s, active: { ...s.active, game: { ...s.active.game, served: 99 } } })).toBe(
    false,
  );
  expect(valid({ ...s, daily: { invalid: 200 } })).toBe(false);
});
it('unique career rewards do not multiply on replay and locked equipment cannot be fitted', () => {
  const s = fresh();
  equip(s, 'backup');
  expect(s.equipped).toEqual([]);
  earn(s, 0, 500);
  earn(s, 0, 400);
  expect(s.cleared).toEqual([0]);
  expect(s.best[0]).toBe(500);
  expect(s.owned).toEqual([]);
  expect(dailyShifts('2026-11-30')).toHaveLength(3);
  expect(daySeed('2026-11-30')).not.toBe(daySeed('2026-12-30'));
});
