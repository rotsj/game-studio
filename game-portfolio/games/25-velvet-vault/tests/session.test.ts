import { it, expect, vi, beforeEach } from 'vitest';
import { career, recordContract, recordFinish, setEquipped } from '../src/session';
import { attempt, initial, reroll, toggle } from '../src/rules';
import { chooseAction } from './helpers/policy';
beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
  });
});
it('earned contracts unlock real starting kits and stage recording is idempotent', () => {
  for (let seed = 1; seed <= 240 && career().secured.length < 48; seed++) {
    let g = initial(seed);
    while (g.status === 'playing') {
      const a = chooseAction(g),
        before = g;
      g =
        a.type === 'toggle'
          ? toggle(g, a.index)
          : a.type === 'reroll'
            ? reroll(g)
            : a.type === 'attempt'
              ? attempt(g, a.index)
              : g;
      if (g.stage > before.stage) {
        recordContract(before, g);
        const once = career();
        recordContract(before, g);
        expect(career()).toEqual(once);
      }
    }
    recordFinish(g);
    const once = career();
    recordFinish(g);
    expect(career()).toEqual(once);
  }
  const c = career();
  expect(c.secured).toHaveLength(48);
  expect(c.unlocked).toHaveLength(4);
  setEquipped('wireCutter');
  setEquipped('falseBadge');
  expect(career().equipped).toEqual(['wireCutter', 'falseBadge']);
  expect(initial(99, 'run', career().equipped).tools).toEqual(['wireCutter', 'falseBadge']);
  expect(c.history.length).toBeLessThanOrEqual(20);
});
