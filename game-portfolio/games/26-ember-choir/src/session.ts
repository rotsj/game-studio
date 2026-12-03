import { validChain, type Cell, type Objectives } from './rules';
const relics = ['chorister', 'spark', 'candle', 'ward'] as const,
  kinds = ['choir', 'seal', 'armor', 'rescue', 'ember', 'boss', 'switch'],
  hues = ['pink', 'lime', 'gold', 'wild'];
type Mode = 'career' | 'daily' | 'endless';
export type Active = {
  stage: number;
  cells: (Cell | null)[];
  objectives: Objectives;
  turns: number;
  mode: Mode;
  loadout: string[];
  day: string;
  index: number;
  total: number;
  chain: number;
  path: number[];
  resonance?: number;
  bonusTurns?: number;
};
export type Save = {
  v: 2;
  unlocked: number;
  stars: number[];
  relics: string[];
  equipped: string[];
  wins: number;
  music: boolean;
  audio: boolean;
  reduced: boolean;
  dailyBest: Record<string, number>;
  bestChain: number;
  bestTurns: number[];
  crowns?: number[];
  totalScore?: number;
  active?: Active;
};
export const fresh = (): Save => ({
  v: 2,
  unlocked: 0,
  stars: [],
  relics: ['chorister'],
  equipped: ['chorister'],
  wins: 0,
  music: true,
  audio: true,
  reduced: false,
  dailyBest: {},
  bestChain: 0,
  bestTurns: Array(72).fill(0),
});
const objectives = (x: unknown): x is Objectives =>
  !!x &&
  typeof x === 'object' &&
  ['score', 'rescued', 'seals', 'armor', 'embers', 'boss', 'switches', 'pressure'].every(
    (k) =>
      Number.isInteger((x as Record<string, unknown>)[k]) && (x as Record<string, number>)[k] >= 0,
  );
const cell = (x: unknown) =>
  x === null ||
  (!!x &&
    typeof x === 'object' &&
    hues.includes((x as Cell).hue) &&
    kinds.includes((x as Cell).kind) &&
    ((x as Cell).hp === undefined ||
      (Number.isInteger((x as Cell).hp) && (x as Cell).hp! >= 1 && (x as Cell).hp! <= 9)));
const ids = (x: unknown, max: number) =>
  Array.isArray(x) &&
  x.every((n) => Number.isInteger(n) && n >= 0 && n <= max) &&
  new Set(x).size === x.length;
const owns = (x: unknown) =>
  Array.isArray(x) &&
  x.every((r) => typeof r === 'string' && (relics as readonly string[]).includes(r)) &&
  new Set(x).size === x.length;
export const valid = (x: unknown): x is Save => {
  if (!x || typeof x !== 'object') return false;
  const s = x as Save;
  if (
    s.v !== 2 ||
    !Number.isInteger(s.unlocked) ||
    s.unlocked < 0 ||
    s.unlocked > 71 ||
    !ids(s.stars, 71) ||
    !owns(s.relics) ||
    !owns(s.equipped) ||
    s.equipped.length > 3 ||
    !s.equipped.every((r) => s.relics.includes(r)) ||
    !Number.isInteger(s.wins) ||
    s.wins < 0 ||
    typeof s.music !== 'boolean' ||
    typeof s.audio !== 'boolean' ||
    typeof s.reduced !== 'boolean' ||
    !s.dailyBest ||
    typeof s.dailyBest !== 'object' ||
    !Object.values(s.dailyBest).every((n) => Number.isInteger(n) && n >= 0) ||
    !Number.isInteger(s.bestChain) ||
    s.bestChain < 0 ||
    !Array.isArray(s.bestTurns) ||
    s.bestTurns.length !== 72 ||
    !s.bestTurns.every((n) => Number.isInteger(n) && n >= 0) ||
    (s.crowns !== undefined &&
      (!Array.isArray(s.crowns) ||
        s.crowns.length !== 72 ||
        !s.crowns.every((n) => Number.isInteger(n) && n >= 0 && n <= 3))) ||
    (s.totalScore !== undefined && (!Number.isInteger(s.totalScore) || s.totalScore < 0))
  )
    return false;
  if (!s.active) return true;
  const a = s.active;
  return (
    Number.isInteger(a.stage) &&
    a.stage >= 0 &&
    a.stage < 72 &&
    Array.isArray(a.cells) &&
    a.cells.length === 42 &&
    a.cells.every(cell) &&
    objectives(a.objectives) &&
    Number.isInteger(a.turns) &&
    a.turns >= 0 &&
    ['career', 'daily', 'endless'].includes(a.mode) &&
    owns(a.loadout) &&
    a.loadout.length <= 3 &&
    a.loadout.every((r) => s.relics.includes(r)) &&
    Number.isInteger(a.index) &&
    a.index >= 0 &&
    a.index < 4 &&
    Number.isInteger(a.total) &&
    a.total >= 0 &&
    Number.isInteger(a.chain) &&
    a.chain >= 0 &&
    (a.resonance === undefined ||
      (Number.isInteger(a.resonance) && a.resonance >= 0 && a.resonance <= 3)) &&
    (a.bonusTurns === undefined || (Number.isInteger(a.bonusTurns) && a.bonusTurns >= 0)) &&
    Array.isArray(a.path) &&
    a.path.every((n) => Number.isInteger(n) && n >= 0 && n < 42 && a.cells[n] !== null) &&
    new Set(a.path).size === a.path.length &&
    (a.path.length < 2 || validChain(a.cells, a.path)) &&
    typeof a.day === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(a.day)
  );
};
