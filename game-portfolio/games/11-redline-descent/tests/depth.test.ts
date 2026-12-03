import { it, expect } from 'vitest';
import {
  ammoCapacity,
  fresh,
  multiplier,
  step,
  roomFor,
  currentRoom,
  legalReplay,
  service,
  valid,
  type Run,
} from '../src/game';
const landing = (kind = 'shaft') => {
  const r = fresh();
  r.rooms[0] = {
    ...r.rooms[0],
    kind: kind as 'shaft',
    enemies: [],
    wind: 0,
    platforms: Array(8).fill(50),
  };
  return { ...r, x: 50, y: 33, vy: 2, ammo: 0 };
};
it('every platform and encounter sits above its room exit', () => {
  for (let seed = 1; seed <= 20; seed++)
    for (let i = 0; i < 90; i++) {
      const r = roomFor(seed, i);
      expect(r.biome).toBeLessThan(6);
      expect(r.platforms.length * 34).toBeLessThan(r.exit);
      expect(r.enemies.every((e) => e.y < r.exit)).toBe(true);
      expect(r.hazards.every((y) => y < r.exit)).toBe(true);
    }
});
it('enemy hits deal their full displayed model damage without global scaling', () => {
  const r = fresh();
  r.y = 50;
  r.rooms[0].enemies = [{ x: 50, y: 50, hp: 100, kind: 'turret', cool: 0, stun: 0 }];
  const hit = step(r, 0);
  expect(r.hp - hit.hp).toBeCloseTo(0.7);
  const plating = step({ ...r, perks: ['plating'] }, 0);
  expect(plating.hp).toBe(hit.hp);
});
it('Saver conserves some charges but cannot create infinite fire', () => {
  let r: Run = { ...fresh(), perks: ['saver'], ammo: 1 };
  for (let i = 0; i < 10; i++) r = step(r, 0, true);
  expect(r.shots).toBe(2);
  expect(r.ammo).toBe(0);
});
it('Anchor reduces rather than removes spike damage', () => {
  const r = fresh();
  r.y = 55;
  r.rooms[0].hazards = [56];
  r.rooms[0].enemies = [];
  const plain = step(r, 0),
    anchor = step({ ...r, perks: ['anchor'] }, 0);
  expect(plain.hp).toBeLessThan(anchor.hp);
  expect(anchor.hp).toBeLessThan(r.hp);
});
it('wind changes lateral control, crumble destroys a landing, and vaults reward ore detours', () => {
  const a = landing(),
    b = landing('crosswind');
  b.rooms[0].wind = 0.35;
  expect(step(b, 0).x).not.toBe(step(a, 0).x);
  const c = step(landing('crumble'), 0);
  expect(currentRoom(c).broken).toContain(0);
  const again = step({ ...c, y: 33, vy: 2 }, 0);
  expect(again.landings).toBe(c.landings);
  expect(step(landing('vault'), 0).gems).toBe(step(a, 0).gems + 2);
  const repeated = step({ ...step(a, 0), y: 33, vy: 2 }, 0);
  expect(repeated.gems).toBe(step(a, 0).gems);
});
it('six guardians combine armor, escorts, wind, regeneration and prism protection', () => {
  const rooms = Array.from({ length: 6 }, (_, b) => roomFor(1, b * 5 + 4));
  expect(rooms[2].enemies).toHaveLength(3);
  expect(rooms[3].wind).not.toBe(0);
  expect(rooms[5].enemies.filter((e) => e.kind === 'wisp')).toHaveLength(2);
  const shot = (biome: number, escorts = false) => {
    const r = fresh();
    r.y = 40;
    r.rooms[0] = {
      ...r.rooms[0],
      biome,
      guardian: true,
      enemies: [
        { x: 50, y: 44, hp: 10, kind: 'guard', cool: 0, stun: 0 },
        ...(escorts ? [{ x: 95, y: 20, hp: 5, kind: 'wisp' as const, cool: 0, stun: 0 }] : []),
      ],
    };
    return currentRoom(step(r, 0, true)).enemies[0].hp;
  };
  expect(shot(1)).toBeGreaterThan(shot(0));
  expect(shot(5, true)).toBeGreaterThan(shot(5));
  expect(shot(4)).toBeGreaterThan(shot(0));
});
it('chamber services spend earned ore, enforce one service, and reject unavailable tuning', () => {
  const r = legalReplay(1, 2);
  let chamber = { ...r, status: 'draft' as const, hp: 2, gems: 12, serviced: false };
  const repaired = service(chamber, 'repair');
  expect(repaired.gems).toBe(6);
  expect(repaired.hp).toBe(5);
  expect(service(repaired, 'hull')).toBe(repaired);
  expect(service({ ...chamber, status: 'play' }, 'repair').hp).toBe(2);
  expect(service({ ...chamber, gems: 5 }, 'repair').gems).toBe(5);
  expect(service({ ...chamber, tuned: 3 }, 'tune').tuned).toBe(3);
});
it('sixty endless rooms use a thirty-room memory window and remain valid', () => {
  const r = legalReplay(1, 60, 'brake', 'endless');
  expect(r.status).toBe('play');
  expect(r.room).toBe(60);
  expect(r.rooms).toHaveLength(30);
  expect(currentRoom(r).id).toBe(60);
  expect(valid(r)).toBe(true);
});
it('malformed nested saves are rejected without crashing', () => {
  for (const edit of [
    (r: any) => (r.rooms[0] = null),
    (r: any) => (r.rooms[0].enemies = [null]),
    (r: any) => (r.armor = NaN),
    (r: any) => (r.pending = null),
    (r: any) => (r.maxHp = -1),
  ]) {
    const bad = fresh();
    edit(bad);
    expect(() => valid(bad)).not.toThrow();
    expect(valid(bad)).toBe(false);
  }
});

it('uses a deterministic first target and shelf for the first recoil-and-land lesson', () => {
  const r = fresh(91),
    room = currentRoom(r);
  expect(room.kind).toBe('shaft');
  expect(room.wind).toBe(0);
  expect(room.hazards).toEqual([]);
  expect(room.platforms[0]).toBe(50);
  expect(room.enemies).toMatchObject([{ x: 50, y: 44, hp: 2, kind: 'drone' }]);
  expect(step(r, 0, true).kills).toBe(1);
});

it('banks only airborne combo bonus ore, then drops that exposure on a hull hit', () => {
  const r = fresh(7);
  r.y = 40;
  r.rooms[0] = {
    ...r.rooms[0],
    platforms: Array(8).fill(50),
    enemies: [{ x: 50, y: 44, hp: 1, kind: 'drone', cool: 0, stun: 0 }],
    hazards: [],
  };
  const comboKill = step({ ...r, combo: 3 }, 0, true);
  expect(multiplier(comboKill)).toBe(3);
  expect(comboKill.cargo).toBeGreaterThan(0);
  const banked = step({ ...comboKill, y: 33, vy: 2, ammo: 0 }, 0);
  expect(banked.lastBank).toBe(comboKill.cargo);
  expect(banked.cargo).toBe(0);
  const exposed = step(
    {
      ...comboKill,
      y: 55,
      rooms: comboKill.rooms.map((room, i) =>
        i
          ? room
          : { ...room, enemies: [{ x: 50, y: 55, hp: 100, kind: 'turret', cool: 0, stun: 0 }] },
      ),
    },
    0,
  );
  expect(exposed.hp).toBeLessThan(comboKill.hp);
  expect(exposed.combo).toBe(0);
  expect(exposed.cargo).toBe(0);
});

it('secures a clean-sector ammo bonus and keeps old v2 saves valid', () => {
  const r = fresh(9);
  r.y = r.rooms[0].exit - 1;
  r.vy = 3;
  r.ammo = ammoCapacity(r);
  r.cargo = 4;
  r.roomDamage = 0;
  r.rooms[0].enemies = [];
  const next = step(r, 0);
  expect(next.status).toBe('draft');
  expect(next.lastBank).toBe(4);
  expect(next.stageBonus).toBeGreaterThan(0);
  expect(next.gems).toBeGreaterThanOrEqual(4 + next.stageBonus!);
  const legacy = fresh();
  delete legacy.combo;
  delete legacy.cargo;
  delete legacy.peakCombo;
  delete legacy.lastBank;
  delete legacy.stageBonus;
  delete legacy.roomDamage;
  expect(valid(legacy)).toBe(true);
});

it('same-tick healing cannot hide a hull hit from cargo risk or the clean-sector bonus', () => {
  const r: Run = { ...fresh(), hp: 3, x: 50, y: 43, weapon: 'siphon', combo: 4, cargo: 5 };
  r.rooms[0].enemies = [{ x: 50, y: 44, hp: 9, kind: 'turret', cool: 0, stun: 0 }];
  const n = step(r, 0, true);
  expect(n.hp).toBeGreaterThan(r.hp);
  expect(n.roomDamage).toBeCloseTo(0.7);
  expect(n.combo).toBe(0);
  expect(n.cargo).toBe(0);
});
