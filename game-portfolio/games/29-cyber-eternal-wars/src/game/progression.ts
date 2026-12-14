import { heroIds } from './types';
import { gear, gearIds, validLoadouts } from './gear';
import { awardSalvage, collected, rewardPlan, salvageCost, unlockStage } from './salvage';
import type { Battle, GearId, GearSlot, HeroId, Levels, Loadouts, Progress } from './types';

export const MAX_LEVEL = 5;

export function freshProgress(): Progress {
  return {
    version: 2,
    seen: 0,
    gear: [],
    salvage: 0,
    loadouts: {},
    shards: 0,
    cores: 0,
    levels: {
      aegis: 1,
      volt: 1,
      bastion: 1,
      rex: 1,
      nightwing: 1,
      scrapjaw: 1,
      aurora: 1,
      quarry: 1,
      vesper: 1,
    },
    cleared: 0,
    bestWave: 0,
    bestScore: 0,
    squad: ['aegis', 'volt', 'bastion'],
    music: true,
    sfx: true,
  };
}

export function validSquad(value: unknown): value is HeroId[] {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    new Set(value).size === 3 &&
    value.every((id) => heroIds.includes(id))
  );
}
export function validLevels(value: unknown): value is Levels {
  const levels = value as Levels;
  return (
    !!levels &&
    heroIds.every(
      (id) => Number.isInteger(levels[id]) && levels[id] >= 1 && levels[id] <= MAX_LEVEL,
    )
  );
}
export function isUnlocked(p: Progress, id: HeroId) {
  return heroIds.includes(id) && p.cleared >= unlockStage(id);
}

export function ownsLoadouts(p: Progress, loadouts: Loadouts) {
  return (
    validLoadouts(loadouts) &&
    Object.entries(loadouts).every(
      ([id, slots]) =>
        isUnlocked(p, id as HeroId) && Object.values(slots).every((item) => p.gear.includes(item)),
    )
  );
}

export function equip(p: Progress, id: HeroId, slot: GearSlot, item?: GearId): Progress {
  if (
    !isUnlocked(p, id) ||
    (item !== undefined && (!p.gear.includes(item) || gear[item].slot !== slot))
  )
    return p;
  const loadouts = { ...p.loadouts };
  const slots = { ...loadouts[id] };
  if (item) slots[slot] = item;
  else delete slots[slot];
  if (Object.keys(slots).length) loadouts[id] = slots;
  else delete loadouts[id];
  return { ...p, loadouts };
}

export function validProgress(input: unknown): input is Progress {
  const p = input as Progress;
  return (
    !!p &&
    p.version === 2 &&
    validSquad(p.squad) &&
    validLevels(p.levels) &&
    heroIds.every((id) => isUnlocked(p, id) || p.levels[id] === 1) &&
    p.squad.every((id) => isUnlocked(p, id)) &&
    Array.isArray(p.gear) &&
    p.gear.every((id) => gearIds.includes(id)) &&
    new Set(p.gear).size === p.gear.length &&
    ownsLoadouts(p, p.loadouts) &&
    Number.isInteger(p.salvage) &&
    p.salvage >= 0 &&
    p.salvage < salvageCost &&
    Number.isInteger(p.seen) &&
    p.seen >= 0 &&
    p.seen <= collected(p) &&
    [p.shards, p.cores, p.cleared, p.bestWave, p.bestScore].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) &&
    p.cleared <= 15 &&
    typeof p.sfx === 'boolean' &&
    typeof p.music === 'boolean'
  );
}

export function migrateLevels(value: unknown): Levels {
  const ids = heroIds.filter((id) => !unlockStage(id));
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).length !== ids.length ||
    !ids.every((id) => Object.hasOwn(value, id))
  )
    throw Error('Missing original levels');
  const levels = { ...freshProgress().levels, ...value };
  if (!validLevels(levels)) throw Error('Invalid original levels');
  return levels;
}

// Backfill first-clear rewards once. Identical v1 backups always receive identical items.
export function migrateProgress(value: unknown): Progress {
  const old = value as Omit<Progress, 'version' | 'gear' | 'salvage' | 'seen' | 'loadouts'> & {
    version: 1;
  };
  if (!old || old.version !== 1) throw Error('Unknown save format');
  const { squad, cleared, shards, cores, bestScore, bestWave, music, sfx } = old;
  let p: Progress = {
    ...freshProgress(),
    squad,
    cleared,
    shards,
    cores,
    bestScore,
    bestWave,
    music,
    sfx,
    levels: migrateLevels(old.levels),
  };
  if (!validProgress(p) || squad.some((id) => unlockStage(id)))
    throw Error('Invalid original progress');
  for (let stage = 1; stage <= cleared; stage++) {
    const plan = rewardPlan({ ...p, cleared: stage - 1 }, 'campaign', stage, 'standard');
    p = awardSalvage(p, plan, 0x43455700 + stage);
  }
  return p;
}

export function upgradeCost(level: number) {
  return { shards: level * 20, cores: level };
}

export function upgrade(progress: Progress, id: HeroId): Progress {
  const level = progress.levels[id];
  const { shards, cores } = upgradeCost(level);
  if (
    !isUnlocked(progress, id) ||
    level >= MAX_LEVEL ||
    progress.shards < shards ||
    progress.cores < cores
  )
    return progress;
  return {
    ...progress,
    shards: progress.shards - shards,
    cores: progress.cores - cores,
    levels: { ...progress.levels, [id]: level + 1 },
  };
}

// Commit once on entry to a result phase, including between gauntlet waves.
export function reward(progress: Progress, battle: Battle, seed: number): Progress {
  const { phase, stage, mode, wave, score, difficulty } = battle;
  if (phase === 'player' || phase === 'enemy') return progress;
  const result = { ...progress };
  if (mode === 'gauntlet') {
    result.bestWave = Math.max(progress.bestWave, wave);
    result.bestScore = Math.max(progress.bestScore, score);
  }
  if (phase !== 'lost') {
    const multiplier =
      mode === 'campaign'
        ? Math.ceil(stage / 5)
        : mode === 'skirmish'
          ? { standard: 1, veteran: 2, prime: 3 }[difficulty]
          : Math.min(wave, 3);
    result.shards += multiplier * 30;
    result.cores += multiplier * 2;
    if (mode === 'campaign') result.cleared = Math.max(progress.cleared, stage);
    return awardSalvage(result, rewardPlan(progress, mode, stage, difficulty), seed);
  }
  return result;
}
