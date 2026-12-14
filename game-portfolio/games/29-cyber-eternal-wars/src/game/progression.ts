import { heroIds } from './roster';
import type { Battle, HeroId, Levels, Progress } from './types';

export const MAX_LEVEL = 5;

export function freshProgress(): Progress {
  return {
    version: 1,
    shards: 0,
    cores: 0,
    levels: { aegis: 1, volt: 1, bastion: 1, rex: 1, nightwing: 1, scrapjaw: 1 },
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
export function validProgress(input: unknown): input is Progress {
  const p = input as Progress;
  return (
    !!p &&
    p.version === 1 &&
    validSquad(p.squad) &&
    validLevels(p.levels) &&
    [p.shards, p.cores, p.cleared, p.bestWave, p.bestScore].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) &&
    p.cleared <= 15 &&
    typeof p.sfx === 'boolean' &&
    typeof p.music === 'boolean'
  );
}

export function upgradeCost(level: number) {
  return { shards: level * 20, cores: level };
}

export function upgrade(progress: Progress, id: HeroId): Progress {
  const level = progress.levels[id];
  const { shards, cores } = upgradeCost(level);
  if (level >= MAX_LEVEL || progress.shards < shards || progress.cores < cores) return progress;
  return {
    ...progress,
    shards: progress.shards - shards,
    cores: progress.cores - cores,
    levels: { ...progress.levels, [id]: level + 1 },
  };
}

// Commit once on entry to a result phase, including between gauntlet waves.
export function reward(progress: Progress, battle: Battle): Progress {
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
  }
  return result;
}
