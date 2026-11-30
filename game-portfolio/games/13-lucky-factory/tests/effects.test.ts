import { it, expect } from 'vitest';
import { SYMBOLS, MACHINES, starter, payout, type Factory } from '../src/factory';
function fixture(id = 'coin-0') {
  const f = starter();
  const family = id.split('-')[0];
  f.bag = [
    id,
    `${family}-0`,
    'power-0',
    'crate-0',
    `${family}-0`,
    'fruit-0',
    'ore-0',
    'worker-0',
    'gear-0',
    'seed-0',
    'animal-0',
    'tool-0',
  ].map((id, uid) => ({ uid, id, age: 1, stored: 3 }));
  f.board = f.bag.map((p) => p.uid);
  f.stock = { fruit: 5, power: 5, ore: 5 };
  return f;
}
function outcomes(f: Factory) {
  const rows = [];
  for (let i = 0; i < 6; i++) {
    const r = payout(f);
    rows.push({
      coins: r.amount,
      stock: { ...f.stock },
      pieces: f.bag.map((p) => p.id),
      destroyed: f.destroyed,
    });
    f.spins++;
  }
  return rows;
}
it('all72symbolrecipes have an observable production effect and each of six variants changes its family behavior', () => {
  for (const family of [...new Set(SYMBOLS.map((s) => s.family))]) {
    const profiles = [];
    for (const d of SYMBOLS.filter((s) => s.family === family)) {
      const active = fixture(d.id),
        without = structuredClone(active);
      without.bag = without.bag.filter((p) => p.uid !== 0);
      expect(outcomes(active), d.name).not.toEqual(outcomes(without));
      profiles.push(JSON.stringify(outcomes(fixture(d.id))));
    }
    expect(new Set(profiles).size, family).toBe(6);
  }
});
it('all40machine recipes change production, consumption, maturation or retirement against the same factory', () => {
  for (const m of MACHINES) {
    const f = fixture(
      m.effect === 'press'
        ? 'coin-0'
        : m.effect === 'belt'
          ? 'gear-0'
          : m.effect === 'dyno'
            ? 'power-0'
            : m.effect === 'harvester'
              ? 'fruit-0'
              : m.effect === 'foundry'
                ? 'ore-0'
                : m.effect === 'accelerator'
                  ? 'crate-0'
                  : m.effect === 'canteen'
                    ? 'worker-0'
                    : 'coin-5',
    );
    const base = structuredClone(f);
    f.machines = [m.id];
    expect(outcomes(f), `${m.id}: ${m.description}`).not.toEqual(outcomes(base));
  }
});
it('scoped machinery respects the left column rather than granting a global scalar bonus', () => {
  const left = fixture('coin-0'),
    right = fixture('coin-0');
  left.machines = right.machines = ['press-1'];
  right.board = [1, 0, 2, 3, 5, 4, 6, 7, 8, 9, 10, 11];
  expect(payout(left).amount).toBeGreaterThan(payout(right).amount);
});
