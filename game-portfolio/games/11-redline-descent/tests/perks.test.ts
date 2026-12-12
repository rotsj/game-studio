import { describe, expect, it } from 'vitest';
import { fresh, perks, step, weapons, type Perk, type Run } from '../src/game';

const landing = (perk?: Perk, extra: Partial<Run> = {}) => {
  const r = fresh(31);
  return {
    ...r,
    ...extra,
    perks: perk ? [perk] : [],
    x: r.rooms[0].platforms[0],
    y: 33,
    vy: 2,
    ammo: 0,
  };
};
const firing = (perk?: Perk, extra: Partial<Run> = {}) => ({
  ...fresh(31),
  ...extra,
  perks: perk ? [perk] : [],
  y: 43,
  x: 50,
  ammo: 1,
});
describe('every advertised module changes the real descent simulation', () => {
  it('exercises every perk in a differential scenario', () => {
    const check: Record<Perk, () => boolean> = {
      reserve: () => step(landing('reserve'), 0).ammo > step(landing(), 0).ammo,
      magnet: () => step(landing('magnet', { x: landing().x + 14 }), 0).landings > 0,
      stabilizer: () => step(firing('stabilizer'), 0, true).vy > step(firing(), 0, true).vy,
      interest: () =>
        step(landing('interest', { gems: 24 }), 0).gems >
        step(landing(undefined, { gems: 24 }), 0).gems,
      overclock: () => step(firing('overclock'), 0, true).vy < step(firing(), 0, true).vy,
      plating: () => step(landing('plating'), 0).armor > 0,
      saver: () => step(firing('saver'), 0, true).ammo === 1,
      fracture: () => {
        const a = firing(undefined, {
            rooms: [
              {
                ...fresh().rooms[0],
                enemies: [{ x: 50, y: 44, hp: 3, kind: 'drone', cool: 0, stun: 0 }],
              },
            ],
          }),
          b = { ...a, perks: ['fracture'] as Perk[] };
        return step(b, 0, true).kills > step(a, 0, true).kills;
      },
      anchor: () =>
        step(firing('anchor', { y: 70, vy: 6 }), 0).vy <
        step(firing(undefined, { y: 70, vy: 6 }), 0).vy,
      vault: () => step(landing('vault'), 0).ammo > step(landing(), 0).ammo,
      shock: () => {
        const a = firing('shock', {
          weapon: 'pulse',
          rooms: [
            {
              ...fresh().rooms[0],
              enemies: [{ x: 50, y: 44, hp: 9, kind: 'drone', cool: 0, stun: 0 }],
            },
          ],
        });
        return step(a, 0, true).rooms[0].enemies[0].stun > 0;
      },
      scavenge: () => {
        const a = firing(undefined, {
            rooms: [
              {
                ...fresh().rooms[0],
                enemies: [{ x: 50, y: 44, hp: 1, kind: 'drone', cool: 0, stun: 0 }],
              },
            ],
          }),
          b = { ...a, perks: ['scavenge'] as Perk[] };
        return step(b, 0, true).gems > step(a, 0, true).gems;
      },
      echo: () =>
        step(firing('echo', { shots: 3, ammo: 2 }), 0, true).ammo >
        step(firing(undefined, { shots: 3, ammo: 2 }), 0, true).ammo,
      tension: () =>
        step(firing('tension', { vx: 3 }), 0).vx < step(firing(undefined, { vx: 3 }), 0).vx,
      cascade: () => {
        const base = firing(undefined, {
          rooms: [
            {
              ...fresh().rooms[0],
              enemies: [{ x: 50, y: 44, hp: 1, kind: 'drone', cool: 0, stun: 0 }],
            },
          ],
        });
        return step({ ...base, perks: ['cascade'] }, 0, true).gems > step(base, 0, true).gems;
      },
      focus: () => {
        const base = firing(undefined, {
          rooms: [
            {
              ...fresh().rooms[0],
              enemies: [{ x: 50, y: 44, hp: 8, kind: 'drone', cool: 0, stun: 0 }],
            },
          ],
        });
        return (
          step({ ...base, perks: ['focus'] }, 0, true).rooms[0].enemies[0].hp <
          step(base, 0, true).rooms[0].enemies[0].hp
        );
      },
      afterburn: () => step(firing('afterburn'), 0, true).heat > step(firing(), 0, true).heat,
      repair: () =>
        step(landing('repair', { hp: 3 }), 0).hp > step(landing(undefined, { hp: 3 }), 0).hp,
      lucky: () =>
        Array.from(
          { length: 20 },
          (_, seed) =>
            step(landing('lucky', { seed }), 0).gems > step(landing(undefined, { seed }), 0).gems,
        ).some(Boolean),
      coolant: () =>
        step(firing('coolant', { heat: 3 }), 0).heat < step(firing(undefined, { heat: 3 }), 0).heat,
      lure: () => {
        const base = firing(undefined, {
          rooms: [
            {
              ...fresh().rooms[0],
              enemies: [{ x: 10, y: 90, hp: 5, kind: 'mite', cool: 0, stun: 0 }],
            },
          ],
        });
        return (
          step({ ...base, perks: ['lure'] }, 0).rooms[0].enemies[0].x >
          step(base, 0).rooms[0].enemies[0].x
        );
      },
      ledger: () =>
        step(firing('ledger', { shots: 4 }), 0, true).gems >
        step(firing(undefined, { shots: 4 }), 0, true).gems,
      recycler: () => step(landing('recycler'), 0).gems > step(landing(), 0).gems,
      spike: () => {
        const base = firing(undefined, {
          chain: 4,
          rooms: [
            {
              ...fresh().rooms[0],
              enemies: [{ x: 50, y: 44, hp: 8, kind: 'drone', cool: 0, stun: 0 }],
            },
          ],
        });
        return (
          step({ ...base, perks: ['spike'] }, 0, true).rooms[0].enemies[0].hp <
          step(base, 0, true).rooms[0].enemies[0].hp
        );
      },
    };
    expect(Object.keys(check).sort()).toEqual([...perks].sort());
    for (const perk of perks) expect(check[perk](), perk).toBe(true);
  });
  it('gives every weapon a different firing signature', () => {
    const signatures = weapons.map((weapon) => {
      const r = firing(undefined, {
        weapon,
        chain: 4,
        rooms: [
          {
            ...fresh().rooms[0],
            enemies: [
              { x: 50, y: 44, hp: 9, kind: 'wisp', cool: 0, stun: 0 },
              { x: 56, y: 45, hp: 9, kind: 'drone', cool: 0, stun: 0 },
            ],
          },
        ],
      });
      const n = step(r, 0, true);
      return JSON.stringify([
        n.vy,
        n.ammo,
        n.hp,
        n.gems,
        n.heat,
        n.armor,
        n.rooms[0].enemies.map((e) => [e.hp, e.stun, e.y]),
      ]);
    });
    expect(new Set(signatures).size).toBe(12);
  });
});

it('assigns every legal workshop choice exactly one stamped cell', async () => {
  const { readFile } = await import('node:fs/promises');
  const index = JSON.parse(await readFile('public/mine/equipment.json', 'utf8'));
  expect(index.weapons).toEqual(weapons);
  expect(index.modules).toEqual(perks);
  expect(index.suits).toEqual(['brake', 'scout', 'drill']);
  expect(new Set([...index.weapons, ...index.modules]).size).toBe(index.cols ** 2);
});
