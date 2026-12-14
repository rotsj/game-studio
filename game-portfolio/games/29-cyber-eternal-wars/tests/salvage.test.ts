import { describe, expect, it } from 'vitest';
import { createBattle } from '../src/game/combat';
import { gear, gearIds } from '../src/game/gear';
import {
  equip,
  freshProgress,
  isUnlocked,
  reward,
  upgrade,
  validProgress,
} from '../src/game/progression';
import { collected, collectionSize, newUnlock, rewardPlan } from '../src/game/salvage';
import type { Battle, Progress } from '../src/game/types';

const { levels, squad } = freshProgress();
const opening = createBattle({ mode: 'campaign', stage: 1, levels, squad }, 91).getState().entities;
function victory(changes: Partial<Battle> = {}): Battle {
  return { ...opening, phase: 'won', ...changes };
}

describe('salvage and campaign rewards', () => {
  it('reproduces the first weapon from the battle seed and varies drops across seeds', () => {
    const before = freshProgress();
    const seeds = Array.from({ length: 32 }, (_, i) => i + 1);
    const drops = seeds.map((seed) => reward(before, victory(), seed).gear[0]);
    expect(new Set(drops).size).toBeGreaterThan(1);
    expect(drops.every((id) => gear[id].slot === 'weapon')).toBe(true);
    for (const seed of seeds.reverse()) {
      const after = reward(before, victory({ turn: 8, score: 2000 }), seed);
      expect(after).toMatchObject({
        cleared: 1,
        shards: 30,
        cores: 2,
        salvage: 0,
        gear: [drops[seed - 1]],
      });
      expect(newUnlock(before, after)).toEqual({ kind: 'gear', id: drops[seed - 1] });
    }
    expect(before).toEqual(freshProgress());
  });

  it('matches campaign previews, grants recruits on boss clears and preserves partial salvage', () => {
    const units = { 5: 'aurora', 10: 'quarry', 15: 'vesper' } as const;
    let progress = { ...freshProgress(), salvage: 2 };
    for (let stage = 1; stage <= 15; stage++) {
      const plan = rewardPlan(progress, 'campaign', stage, 'standard');
      const next = reward(progress, victory({ stage }), stage);
      if (stage === 5 || stage === 10 || stage === 15) {
        const id = units[stage];
        expect(plan).toEqual({ kind: 'unit', id });
        expect(newUnlock(progress, next)).toEqual(plan);
        expect(isUnlocked(progress, id)).toBe(false);
        expect(isUnlocked(next, id)).toBe(true);
        expect(next.gear).toEqual(progress.gear);
      } else {
        const slot = progress.gear.length % 2 === 0 ? 'weapon' : 'ability';
        expect(plan).toEqual({ kind: 'gear', slot, points: 3 });
        expect(gear[next.gear.at(-1)!].slot).toBe(slot);
      }
      expect(next.salvage).toBe(2);
      expect(collected(next)).toBe(stage);
      expect(validProgress(next)).toBe(true);
      progress = next;
    }
  });

  it('combines repeat clears and skirmish tiers, spending three points per unlock and carrying over excess', () => {
    const first = reward(freshProgress(), victory(), 51);
    const repeat = reward(first, victory(), 51);
    expect(repeat.salvage).toBe(1);
    expect(newUnlock(first, repeat)).toBeNull();
    const standard = reward(repeat, victory({ mode: 'skirmish' }), 52);
    expect(standard.salvage).toBe(2);
    const veteran = reward(standard, victory({ mode: 'skirmish', difficulty: 'veteran' }), 53);
    expect(veteran.salvage).toBe(1);
    expect(veteran.gear).toHaveLength(2);
    expect(gear[veteran.gear[1]].slot).toBe('ability');
    const prime = reward(veteran, victory({ mode: 'skirmish', difficulty: 'prime' }), 54);
    expect(prime.salvage).toBe(1);
    expect(prime.gear).toHaveLength(3);
    expect(prime.cleared).toBe(1);
  });

  it('awards salvage per cleared wave and updates bests without loot on defeat', () => {
    let p = freshProgress();
    for (let wave = 1; wave <= 3; wave++) {
      const b = victory({ mode: 'gauntlet', wave, score: wave * 1000, phase: 'relic' });
      for (const phase of ['player', 'enemy'] as const)
        expect(reward(p, { ...b, phase }, 87)).toBe(p);
      p = reward(p, b, 87);
      expect(p.salvage).toBe(wave % 3);
      expect(p.gear).toHaveLength(wave === 3 ? 1 : 0);
    }
    const defeat = reward(
      p,
      victory({ mode: 'gauntlet', phase: 'lost', wave: 4, score: 3200 }),
      87,
    );
    expect(defeat).toEqual({ ...p, bestWave: 4, bestScore: 3200 });
    expect(reward(p, victory({ phase: 'lost' }), 87)).toEqual(p);
  });

  it('exhausts the entire gear pool without duplicates and still grants recruits and currency', () => {
    let p = { ...freshProgress(), salvage: 1 };
    const prime = victory({ mode: 'skirmish', difficulty: 'prime' });
    for (let i = 0; i < gearIds.length; i++) p = reward(p, prime, 77);
    expect(p.gear).toHaveLength(gearIds.length);
    expect(new Set(p.gear)).toEqual(new Set(gearIds));
    expect(p.salvage).toBe(0);
    expect(rewardPlan(p, 'skirmish', 1, 'prime')).toEqual({ kind: 'complete' });
    const extra = reward(p, prime, 77);
    expect(extra).toEqual({ ...p, shards: p.shards + 90, cores: p.cores + 6 });
    expect(newUnlock(p, extra)).toBeNull();
    for (let stage = 1; stage <= 15; stage++) p = reward(p, victory({ stage }), 77);
    expect(collected(p)).toBe(collectionSize);
    expect(validProgress(p)).toBe(true);
  });

  it('lets a recruit upgrade and share owned items after unlocking, with independent unequip', () => {
    const p: Progress = {
      ...freshProgress(),
      cleared: 4,
      shards: 40,
      cores: 2,
      gear: ['flare', 'ward'],
    };
    expect(upgrade(p, 'aurora')).toBe(p);
    expect(equip(p, 'aurora', 'weapon', 'flare')).toBe(p);
    const recruited = reward(p, victory({ stage: 5 }), 99);
    const upgraded = upgrade(recruited, 'aurora');
    expect(upgraded.levels.aurora).toBe(2);
    expect(equip(upgraded, 'aurora', 'weapon', 'prism')).toBe(upgraded);
    expect(equip(upgraded, 'aurora', 'weapon', 'ward')).toBe(upgraded);
    const shared = equip(equip(upgraded, 'aegis', 'weapon', 'flare'), 'aurora', 'weapon', 'flare');
    const both = equip(shared, 'aurora', 'ability', 'ward');
    const one = equip(both, 'aurora', 'weapon');
    expect(both.loadouts.aurora).toEqual({ weapon: 'flare', ability: 'ward' });
    expect(one.loadouts.aurora).toEqual({ ability: 'ward' });
    const reset = equip(one, 'aurora', 'ability');
    expect(reset.loadouts).toEqual({ aegis: { weapon: 'flare' } });
    expect(reset.gear).toEqual(p.gear);
    expect(validProgress(reset)).toBe(true);
  });
});
