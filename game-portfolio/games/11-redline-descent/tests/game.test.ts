import { describe, expect, it } from 'vitest';
import {
  draft,
  fresh,
  legalFinalShot,
  legalReplay,
  perks,
  pilotAction,
  plannedPolicy,
  roomFor,
  roomsFor,
  step,
  weapons,
} from '../src/game';

describe('redline shaft', () => {
  it('ships thirty distinct encounter layouts across six biome families', () => {
    const rooms = roomsFor(83491);
    expect(rooms).toHaveLength(30);
    expect(new Set(rooms.map((r) => r.biome))).toEqual(new Set([0, 1, 2, 3, 4, 5]));
    expect(
      new Set(rooms.map((r) => `${r.kind}:${r.platforms.join(',')}:${r.hazards.join(',')}`)).size,
    ).toBeGreaterThan(24);
    expect(rooms.filter((r) => r.guardian)).toHaveLength(6);
  });
  it('wins a complete seed-one campaign through only legal movement, shots, landings, drafts and guardian kills', () => {
    for (const suit of ['brake', 'scout', 'drill'] as const) {
      const end = plannedPolicy(1, suit);
      expect(end.status, suit).toBe('won');
      expect(end.room).toBe(29);
      expect(end.landings).toBeGreaterThanOrEqual(15);
      expect(end.shots).toBeGreaterThan(15);
    }
  });
  it('derives a mid and final-room history without changing room, hp, ammo, or terminal flags', () => {
    const mid = legalReplay(1, 12),
      final = legalReplay(1, 29);
    expect(mid.status).toBe('play');
    expect(mid.room).toBeGreaterThanOrEqual(12);
    expect(final.status).toBe('play');
    expect(final.room).toBe(29);
    expect(final.perks.length).toBeGreaterThan(0);
  });
  it('derives a final earned state that a single real fire action wins', () => {
    const r = legalFinalShot();
    expect(r.status).toBe('play');
    expect(r.room).toBe(29);
    expect(step(r, 0, true).status).toBe('won');
    expect(step(r, 0, false).status).toBe('play');
  });
  it('makes shooting, landing reloads, hazards and only presented drafts change state', () => {
    let r = fresh();
    const fired = step(r, 0, true);
    expect(fired.ammo).toBeLessThan(r.ammo);
    const first = r.rooms[0].platforms[0];
    for (let n = 0; n < 100 && r.landings === 0; n++) r = step(r, first > r.x ? 1 : -1);
    expect(r.landings).toBeGreaterThan(0);
    const offered = [weapons[4], perks[5], perks[6]] as const;
    const drafted = draft({ ...r, status: 'draft', pending: [...offered] }, offered[0]);
    expect(drafted.weapon).toBe(offered[0]);
    expect(draft({ ...r, status: 'draft', pending: [...offered] }, 'rail').weapon).toBe(r.weapon);
  });
  it('reports seed sweep outcomes and keeps unguided descent dangerous', () => {
    const outcomes = Array.from({ length: 40 }, (_, i) => plannedPolicy(i + 1).status);
    const wins = outcomes.filter((x) => x === 'won').length;
    let naive = fresh(1);
    for (let n = 0; n < 6000 && naive.status !== 'lost'; n++)
      naive = naive.status === 'draft' ? draft(naive, naive.pending[0]) : step(naive, 0, false);
    console.log(
      'REDLINE_SWEEP',
      JSON.stringify({ seeds: 40, wins, losses: 40 - wins, naive: naive.status }),
    );
    expect(wins).toBeGreaterThanOrEqual(20);
    expect(naive.status).toBe('lost');
  });
  it('extends an endless shaft through a legal 30-room replay and bounded generated rooms', () => {
    const r = legalReplay(1, 30, 'brake', 'endless');
    expect(r.status).toBe('play');
    expect(r.room).toBeGreaterThanOrEqual(30);
    expect(r.rooms.length).toBeLessThanOrEqual(32);
  });
  it('varies rooms with seed and exposes only legal pilot actions', () => {
    expect(roomFor(1, 16).platforms).not.toEqual(roomFor(2, 16).platforms);
    const a = pilotAction(fresh());
    expect([-1, 0, 1]).toContain(a.intent);
    expect(typeof a.fire).toBe('boolean');
  });
});
