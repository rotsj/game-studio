import { it, expect } from 'vitest';
import {
  SYMBOLS,
  MACHINES,
  starter,
  payout,
  type Factory,
} from '../src/factory';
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
    expect(outcomes(f), `${m.id}: ${m.description}`).not.toEqual(
      outcomes(base),
    );
  }
});
it('scoped machinery respects the left column rather than granting a global scalar bonus', () => {
  const left = fixture('coin-0'),
    right = fixture('coin-0');
  left.machines = right.machines = ['press-1'];
  right.board = [1, 0, 2, 3, 5, 4, 6, 7, 8, 9, 10, 11];
  expect(payout(left).amount).toBeGreaterThan(payout(right).amount);
});

it('prints storage, supply, canteen wages and furnace conversion in rule order', () => {
  const f = starter();
  f.bag = ['crate-0', 'fruit-0', 'worker-0', 'ore-0', 'power-0'].map(
    (id, uid) => ({ id, uid, age: 1, stored: 0 }),
  );
  f.board = f.bag.map((p) => p.uid);
  f.machines = ['canteen-0', 'furnace-0'];
  const records: import('../src/factory').ProductionRecord[] = [];
  const result = payout(f, records);
  expect(records.map((r) => [r.kind, r.label, r.coins])).toEqual([
    ['draw', 'Bag draw', 0],
    ['supply', 'Cherry', 0],
    ['supply', 'Copper', 0],
    ['supply', 'Spark', 0],
    ['machine', 'Standard Canteen', 0],
    ['part', 'Box', 0],
    ['part', 'Cherry', 1],
    ['part', 'Apprentice', 7],
    ['part', 'Copper', 1],
    ['part', 'Spark', 1],
    ['machine', 'Standard Canteen', 7],
    ['machine', 'Standard Blast Furnace', 12],
  ]);
  expect(records[5].detail).toContain('2 coins stored');
  expect(records.at(-1)?.detail).toContain('-1 charge');
  expect(records.reduce((n, r) => n + r.coins, 0)).toBe(result.amount);
});

it('assigns every part, machine, starter and charter an original catalogue plate', async () => {
  const { readFile } = await import('node:fs/promises');
  const svg = await readFile('public/workshop/catalogue.svg', 'utf8');
  const ids = [...svg.matchAll(/<symbol id="([^"]+)"/g)].map(
    (match) => match[1],
  );
  const expected = [...SYMBOLS, ...MACHINES].map((def) => def.id);
  for (let i = 0; i < 6; i++) expected.push('starter-' + i);
  for (let i = 0; i < 12; i++) expected.push('charter-' + i);
  expect(ids.sort()).toEqual(expected.sort());
});
