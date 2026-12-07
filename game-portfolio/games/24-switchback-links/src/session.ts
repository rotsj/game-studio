import { DeterministicPRNG } from '@nullbound/core';

export type Mode = 'career' | 'daily';
export type SavedBall = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  strokes: number;
  wet: boolean;
  holed: boolean;
  skips: number;
  waterPass: boolean;
  last: string;
  resting: boolean;
};
export type ActiveRun = {
  mode: Mode;
  hole: number;
  daily: string;
  dailyIndex: number;
  bag: string[];
  strokes: number;
  startedAt: number;
  ball?: SavedBall;
  clock: number;
  tech: string;
  alt: boolean;
  dailyTotal: number;
};
export type SessionSave = {
  v: 2;
  coins: number;
  unlocked: string[];
  holes: number[];
  bag: string[];
  equipped: number;
  medals: number[];
  medalGrades: number[];
  altMedalGrades: number[];
  scores: number[];
  altScores: number[];
  alt: boolean;
  audio: boolean;
  music: boolean;
  reduced: boolean;
  active?: ActiveRun;
  dailyBest: Record<string, number>;
  stats: { shots: number; holes: number; wins: number };
  streak?: number;
  bestStreak?: number;
};
export const techniques = ['draw', 'punch', 'skip', 'brake', 'bank', 'windcut'];
export const freshSession = (): SessionSave => ({
  v: 2,
  coins: 0,
  unlocked: ['draw', 'punch', 'bank'],
  holes: [0],
  bag: ['draw', 'punch', 'bank'],
  equipped: 0,
  medals: [],
  medalGrades: Array(48).fill(0),
  altMedalGrades: Array(48).fill(0),
  scores: Array(48).fill(0),
  altScores: Array(48).fill(0),
  alt: false,
  audio: true,
  music: true,
  reduced: false,
  dailyBest: {},
  stats: { shots: 0, holes: 0, wins: 0 },
  streak: 0,
  bestStreak: 0,
});
export const validSession = (x: unknown): x is SessionSave => {
  if (!x || typeof x !== 'object') return false;
  const s = x as SessionSave,
    score = (a: unknown) =>
      Array.isArray(a) &&
      a.length === 48 &&
      a.every((n) => Number.isInteger(n) && n >= 0 && n <= 99),
    grades = (a: unknown) =>
      Array.isArray(a) &&
      a.length === 48 &&
      a.every((n) => Number.isInteger(n) && n >= 0 && n <= 3),
    tech = (t: unknown) => typeof t === 'string' && techniques.includes(t),
    finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n),
    ball = (b: unknown) => {
      const q = b as SavedBall;
      return (
        !!q &&
        [q.x, q.y, q.vx, q.vy].every(finite) &&
        Number.isInteger(q.strokes) &&
        q.strokes >= 0 &&
        q.strokes <= 99 &&
        typeof q.wet === 'boolean' &&
        typeof q.holed === 'boolean' &&
        Number.isInteger(q.skips) &&
        q.skips >= 0 &&
        q.skips <= 1 &&
        typeof q.waterPass === 'boolean' &&
        (tech(q.last) || q.last === 'gate') &&
        typeof q.resting === 'boolean'
      );
    };
  const a = s.active;
  return (
    !!s &&
    s.v === 2 &&
    Number.isInteger(s.coins) &&
    s.coins >= 0 &&
    Array.isArray(s.unlocked) &&
    new Set(s.unlocked).size === s.unlocked.length &&
    s.unlocked.every(tech) &&
    Array.isArray(s.holes) &&
    s.holes.length > 0 &&
    new Set(s.holes).size === s.holes.length &&
    s.holes.every((n) => Number.isInteger(n) && n >= 0 && n < 48) &&
    Array.isArray(s.bag) &&
    s.bag.length === 3 &&
    new Set(s.bag).size === 3 &&
    s.bag.every((t) => tech(t) && s.unlocked.includes(t)) &&
    Number.isInteger(s.equipped) &&
    s.equipped >= 0 &&
    s.equipped < 3 &&
    score(s.scores) &&
    score(s.altScores) &&
    grades(s.medalGrades) &&
    grades(s.altMedalGrades) &&
    Array.isArray(s.medals) &&
    new Set(s.medals).size === s.medals.length &&
    s.medals.every((n) => Number.isInteger(n) && n >= 0 && n < 48) &&
    typeof s.alt === 'boolean' &&
    typeof s.audio === 'boolean' &&
    typeof s.music === 'boolean' &&
    typeof s.reduced === 'boolean' &&
    !!s.dailyBest &&
    Object.entries(s.dailyBest).every(
      ([d, n]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isInteger(n) && n >= 0 && n <= 999,
    ) &&
    !!s.stats &&
    ['shots', 'holes', 'wins'].every(
      (k) =>
        Number.isInteger(s.stats[k as keyof typeof s.stats]) &&
        s.stats[k as keyof typeof s.stats] >= 0,
    ) &&
    (s.streak === undefined || (Number.isInteger(s.streak) && s.streak >= 0)) &&
    (s.bestStreak === undefined || (Number.isInteger(s.bestStreak) && s.bestStreak >= 0)) &&
    (!a ||
      ((a.mode === 'career' || a.mode === 'daily') &&
        Number.isInteger(a.hole) &&
        a.hole >= 0 &&
        a.hole < 48 &&
        /^\d{4}-\d{2}-\d{2}$/.test(a.daily) &&
        Number.isInteger(a.dailyIndex) &&
        a.dailyIndex >= 0 &&
        a.dailyIndex < 6 &&
        Array.isArray(a.bag) &&
        a.bag.length === 3 &&
        new Set(a.bag).size === 3 &&
        a.bag.every((t) => tech(t) && s.unlocked.includes(t)) &&
        tech(a.tech) &&
        a.bag.includes(a.tech) &&
        typeof a.alt === 'boolean' &&
        Number.isInteger(a.clock) &&
        a.clock >= 0 &&
        Number.isInteger(a.dailyTotal) &&
        a.dailyTotal >= 0 &&
        (!a.ball || ball(a.ball)) &&
        Number.isInteger(a.strokes) &&
        a.strokes >= 0 &&
        Number.isFinite(a.startedAt) &&
        a.startedAt > 0))
  );
};
export const dailyHoles = (utc: string): number[] => {
  let seed = 2166136261;
  for (const c of utc) {
    seed ^= c.charCodeAt(0);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  const rng = new DeterministicPRNG(seed || 1);
  const picked: number[] = [];
  while (picked.length < 6) {
    const candidate = rng.nextInt(0, 47);
    if (!picked.includes(candidate)) picked.push(candidate);
  }
  return picked;
};
export const unlockHole = (save: SessionSave, hole: number) => {
  save.holes.push(Math.min(47, hole + 1));
  save.holes = [...new Set(save.holes)];
};
export const bankScore = (
  save: SessionSave,
  hole: number,
  strokes: number,
  par: number,
  alt: boolean,
) => {
  const list = alt ? save.altScores : save.scores,
    grades = alt ? save.altMedalGrades : save.medalGrades,
    rank = strokes <= par ? 3 : strokes === par + 1 ? 2 : 1,
    grade = rank === 3 ? 'gold' : rank === 2 ? 'silver' : 'clay',
    before = grades[hole];
  if (!list[hole] || strokes < list[hole]) list[hole] = strokes;
  if (rank > before) {
    grades[hole] = rank;
    save.coins += rank - before;
  }
  if (strokes <= par) {
    save.streak = (save.streak ?? 0) + 1;
    save.bestStreak = Math.max(save.bestStreak ?? 0, save.streak);
  } else {
    save.streak = 0;
  }
  if (!save.medals.includes(hole)) save.medals.push(hole);
  save.stats.holes++;
  save.stats.wins++;
  unlockHole(save, hole);
  return grade;
};
export const buy = (save: SessionSave, tech: string, _cost?: number) => {
  const cost: Record<string, number> = {
    draw: 0,
    punch: 0,
    bank: 0,
    skip: 18,
    brake: 26,
    windcut: 34,
  };
  if (!techniques.includes(tech) || save.unlocked.includes(tech) || save.coins < cost[tech])
    return false;
  save.coins -= cost[tech];
  save.unlocked.push(tech);
  return true;
};
export const equip = (save: SessionSave, slot: number, tech: string) => {
  if (
    slot < 0 ||
    slot > 2 ||
    !save.unlocked.includes(tech) ||
    (save.bag.includes(tech) && save.bag[slot] !== tech)
  )
    return false;
  save.bag[slot] = tech;
  return true;
};
