import { it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import {
  fresh,
  act,
  choose,
  commissions,
  recipeNeeds,
  weather,
  type State,
  type Specialty,
} from '../src/rules';
function policy(s: State, specialty: Specialty) {
  if (s.season === 0 && s.day === 1 && specialty !== 'none') return act(s, specialty);
  const available = s.market.filter((i) => !s.completed[i]);
  if (!available.length) return act(s, 'dig');
  const value = (i: number) => {
    const c = commissions[i],
      n = recipeNeeds(c),
      clay = Math.max(0, Math.ceil((c.clay - s.clay) / (s.kiln === 'press' ? 5 : 3))),
      glaze = Math.max(0, Math.ceil((n.glaze - s.glaze) / 3)),
      heat = s.heat >= n.heat + 3 ? 1 : s.heat >= n.heat ? 0 : Math.ceil((n.heat - s.heat) / 3);
    return clay + glaze + heat - (c.renown + (c.recipe === 'bright' ? 1 : 0)) * 0.05;
  };
  const id = available.sort((a, b) => value(a) - value(b))[0];
  s = choose(s, id);
  const c = commissions[id],
    n = recipeNeeds(c);
  return act(
    s,
    s.clay < c.clay
      ? 'dig'
      : s.glaze < n.glaze
        ? 'glaze'
        : s.heat >= n.heat + 3
          ? 'cool'
          : s.heat >= n.heat
            ? 'fire'
            : s.fuel < 1
              ? 'split'
              : 'stoke',
  );
}
it('compares finite demand and specialty choices over thirty seeded years', () => {
  const rows = [];
  for (let n = 0; n < 30; n++)
    for (const specialty of ['none', 'flue', 'press'] as Specialty[]) {
      let s = fresh(83491 + n * 977);
      for (let a = 0; a < 80 && !s.ended; a++) s = policy(s, specialty);
      rows.push({
        seed: s.seed,
        specialty,
        result: s.ended ?? 'stalled',
        fired: s.fired,
        renown: s.renown,
        families: new Set(s.families).size,
        contracts: s.completed.reduce((a, b) => a + b, 0),
      });
    }
  writeFileSync('evidence/depth-policy.json', JSON.stringify(rows, null, 2));
  for (const specialty of ['none', 'flue', 'press'])
    expect(rows.some((r) => r.specialty === specialty && r.result === 'won')).toBe(true);
});
it('one contract cannot be fired twice, and flue and press have distinct effects', () => {
  let s = fresh();
  const c = commissions[s.order];
  s = { ...s, heat: c.heat };
  const first = act(s, 'fire'),
    again = act(first, 'fire');
  expect(again.fired).toBe(first.fired);
  expect(again.day).toBe(first.day);
  expect(again.clay).toBe(first.clay);
  const flue = act(fresh(), 'flue'),
    press = act(fresh(), 'press');
  expect(act(flue, 'press').kiln).toBe('flue');
  expect(act(press, 'flue').kiln).toBe('press');
  expect(act(press, 'dig').clay - press.clay).toBe(5);
  const base = weather(flue) === 'rain' ? 2 : weather(flue) === 'sun' ? 4 : 3;
  expect(act(flue, 'stoke').heat - flue.heat).toBe(base + 1);
});
