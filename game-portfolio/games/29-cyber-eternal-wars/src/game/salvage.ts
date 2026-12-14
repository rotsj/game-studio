import { DeterministicPRNG } from '@nullbound/core';
import { gear, gearIds } from './gear';
import type { Difficulty, GearId, GearSlot, HeroId, Mode, Progress } from './types';

export const recruits = [
  { stage: 5, id: 'aurora' },
  { stage: 10, id: 'quarry' },
  { stage: 15, id: 'vesper' },
] as const;
export type Recruit = (typeof recruits)[number];
export type Unlock = { kind: 'unit'; id: HeroId } | { kind: 'gear'; id: GearId };
export const salvageCost = 3;
export const collectionSize = gearIds.length + recruits.length;

export function unlockStage(id: HeroId) {
  return recruits.find((r) => r.id === id)?.stage ?? 0;
}
export function collected(p: Progress) {
  return p.gear.length + recruits.filter((r) => p.cleared >= r.stage).length;
}

export type RewardPlan =
  | { kind: 'unit'; id: HeroId }
  | { kind: 'salvage'; points: number }
  | { kind: 'gear'; slot: GearSlot; points: number }
  | { kind: 'complete' };

// The map and the grant use the same rules. First clears never consume partial salvage.
export function rewardPlan(
  p: Progress,
  mode: Mode,
  stage: number,
  difficulty: Difficulty,
): RewardPlan {
  const firstClear = mode === 'campaign' && stage > p.cleared;
  if (firstClear) {
    const recruit = recruits.find((r) => r.stage === stage);
    if (recruit) return { kind: 'unit', id: recruit.id };
  }
  if (p.gear.length === gearIds.length) return { kind: 'complete' };
  const points = firstClear
    ? salvageCost
    : mode === 'skirmish'
      ? { standard: 1, veteran: 2, prime: 3 }[difficulty]
      : 1;
  if (p.salvage + points < salvageCost) return { kind: 'salvage', points };
  const weapons = p.gear.filter((id) => gear[id].slot === 'weapon').length;
  return { kind: 'gear', slot: weapons * 2 <= p.gear.length ? 'weapon' : 'ability', points };
}

export function awardSalvage(p: Progress, plan: RewardPlan, seed: number) {
  if (plan.kind === 'salvage') return { ...p, salvage: p.salvage + plan.points };
  if (plan.kind !== 'gear') return p;
  const pool = gearIds.filter((id) => gear[id].slot === plan.slot && !p.gear.includes(id));
  // Fork a separate root. Forking the combat stream directly would perturb future waves.
  const rng = new DeterministicPRNG(seed).fork('salvage-v1/' + p.gear.length);
  const item = pool[rng.nextInt(0, pool.length - 1)];
  const owned = [...p.gear, item];
  return {
    ...p,
    gear: owned,
    salvage: owned.length === gearIds.length ? 0 : p.salvage + plan.points - salvageCost,
  };
}

export function newUnlock(before: Progress, after: Progress): Unlock | null {
  const unit = recruits.find((r) => before.cleared < r.stage && after.cleared >= r.stage);
  if (unit) return { kind: 'unit', id: unit.id };
  const item = after.gear[before.gear.length];
  return item ? { kind: 'gear', id: item } : null;
}
