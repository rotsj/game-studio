import { it, expect } from 'vitest';
import { createRun, freshCareer } from '../src/rules';
import { FACADES, CAPTIVES, defaultAppearance, wear, validAppearance } from '../src/wardrobe';
it('unlocks all twelve cosmetic looks from clears and untouched crowns without spending coins', () => {
  const c = freshCareer(),
    look = defaultAppearance();
  expect(wear(c, look, 'facade', 'moss')).toBe(false);
  expect(wear(c, look, 'captive', 'astral')).toBe(false);
  for (let i = 0; i < 90; i++) {
    c.medals[i] = 1;
    c.crowns[i] = true;
  }
  for (const s of FACADES) expect(wear(c, look, 'facade', s.id)).toBe(true);
  for (const s of CAPTIVES) expect(wear(c, look, 'captive', s.id)).toBe(true);
  expect(c.coins).toBe(0);
  expect(validAppearance(look)).toBe(true);
  expect(validAppearance({ facade: 'madeup', captive: 'regal' })).toBe(false);
});
it('daily opening fear and equipment are identical regardless of career relics', () => {
  const a = freshCareer(),
    b = freshCareer();
  b.equipment = ['ledger', 'crown', 'mask'];
  const x = createRun(a, 0, 'daily', 20261130),
    y = createRun(b, 0, 'daily', 20261130);
  expect(y).toEqual(x);
});
