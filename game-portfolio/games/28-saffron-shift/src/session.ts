import { DeterministicPRNG } from '@nullbound/core';
import { type State, validState } from './rules';
import { defaultAudio, readStored, writeStored, type AudioSettings } from './platform';
export const GEAR = ['warming', 'bell', 'sharp', 'backup'] as const;
export type Gear = (typeof GEAR)[number];
export type Active = {
  game: State;
  mode: 'career' | 'daily' | 'endless';
  day: string;
  index: number;
  total: number;
  chain: number;
  credited: boolean;
};
export type Save = {
  v: 1;
  unlocked: number;
  cleared: number[];
  best: number[];
  owned: Gear[];
  equipped: Gear[];
  daily: Record<string, number>;
  endless: number;
  settings: AudioSettings;
  active?: Active;
  recipes: number[];
};
export const fresh = (): Save => ({
  v: 1,
  unlocked: 0,
  cleared: [],
  best: Array(48).fill(0),
  owned: [],
  equipped: [],
  daily: {},
  endless: 0,
  settings: defaultAudio(),
  recipes: Array(12).fill(0),
});
const n = (x: unknown) => Number.isSafeInteger(x) && (x as number) >= 0;
const ids = (x: unknown, max: number): x is number[] =>
  Array.isArray(x) && x.every((v) => n(v) && v <= max) && new Set(x).size === x.length;
const gears = (x: unknown): x is Gear[] =>
  Array.isArray(x) && x.every((v) => GEAR.includes(v)) && new Set(x).size === x.length;
export function valid(x: unknown): x is Save {
  if (!x || typeof x !== 'object') return false;
  const s = x as Save;
  if (
    s.v !== 1 ||
    !n(s.unlocked) ||
    s.unlocked > 47 ||
    !ids(s.cleared, 47) ||
    !Array.isArray(s.best) ||
    s.best.length !== 48 ||
    !s.best.every(n) ||
    !gears(s.owned) ||
    !gears(s.equipped) ||
    s.equipped.length > 2 ||
    !s.equipped.every((v) => s.owned.includes(v)) ||
    !s.daily ||
    typeof s.daily !== 'object' ||
    !Object.entries(s.daily).every(([d, v]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && n(v)) ||
    !n(s.endless) ||
    !s.settings ||
    !['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof (s.settings as unknown as Record<string, unknown>)[k] === 'boolean',
    ) ||
    !Array.isArray(s.recipes) ||
    s.recipes.length !== 12 ||
    !s.recipes.every(n)
  )
    return false;
  if (!s.active) return true;
  const a = s.active;
  return (
    validState(a.game) &&
    (a.mode === 'endless' ? a.game.mode === 'endless' : a.game.mode === 'career') &&
    ['career', 'daily', 'endless'].includes(a.mode) &&
    /^\d{4}-\d{2}-\d{2}$/.test(a.day) &&
    n(a.index) &&
    a.index < 3 &&
    n(a.total) &&
    n(a.chain) &&
    typeof a.credited === 'boolean'
  );
}
const KEY = 'saffron-shift-save';
export const load = () => readStored<Save>(KEY, fresh, valid);
export const persist = (s: Save) => writeStored(KEY, s);
export function earn(s: Save, id: number, score: number) {
  if (!s.cleared.includes(id)) s.cleared.push(id);
  s.best[id] = Math.max(s.best[id], score);
  s.unlocked = Math.max(s.unlocked, Math.min(47, id + 1));
  for (const [i, g] of GEAR.entries())
    if (s.cleared.length >= [8, 16, 24, 32][i] && !s.owned.includes(g)) s.owned.push(g);
}
export function equip(s: Save, g: Gear) {
  if (!s.owned.includes(g)) return;
  if (s.equipped.includes(g)) s.equipped = s.equipped.filter((v) => v !== g);
  else if (s.equipped.length < 2) s.equipped.push(g);
}
export const daySeed = (day: string) => {
  let x = 2166136261;
  for (const c of day) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return x >>> 0;
};
export const dailyShifts = (day: string) => {
  const rng = new DeterministicPRNG(daySeed(day));
  const picks: number[] = [];
  while (picks.length < 3) {
    const id = rng.nextInt(0, 47);
    if (!picks.includes(id)) picks.push(id);
  }
  return picks;
};
