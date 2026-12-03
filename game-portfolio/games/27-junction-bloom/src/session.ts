import { stage, validBoard, type Board } from './rules';
import { defaultAudio } from './platform';
export type Mode = 'career' | 'daily' | 'endless';
export type Active = {
  stage: number;
  mode: Mode;
  board: Board;
  day: string;
  index: number;
  streak: number;
  total: number;
};
export type Save = {
  v: 2;
  unlocked: number;
  wins: number;
  best: number[];
  scores?: number[];
  badges: string[];
  music: boolean;
  sfx: boolean;
  reduced: boolean;
  daily: Record<string, number>;
  endlessBest: number;
  active?: Active;
};
export const fresh = (): Save => ({
  v: 2,
  unlocked: 0,
  wins: 0,
  best: Array(48).fill(0),
  scores: Array(48).fill(0),
  badges: [],
  music: true,
  sfx: true,
  reduced: defaultAudio().reducedMotion,
  daily: {},
  endlessBest: 0,
});
const n = (x: unknown, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(x) && (x as number) >= 0 && (x as number) <= max;
export function valid(x: unknown): x is Save {
  if (!x || typeof x !== 'object') return false;
  const s = x as Save;
  if (
    s.v !== 2 ||
    !n(s.unlocked, 47) ||
    !n(s.wins, 48) ||
    !Array.isArray(s.best) ||
    s.best.length !== 48 ||
    !s.best.every((x) => n(x, 100)) ||
    (s.scores !== undefined &&
      (!Array.isArray(s.scores) || s.scores.length !== 48 || !s.scores.every((x) => n(x)))) ||
    !Array.isArray(s.badges) ||
    !s.badges.every(
      (x) =>
        typeof x === 'string' &&
        ['crossing', 'order', 'bridge', 'depot', 'branch', 'turns'].includes(x),
    ) ||
    new Set(s.badges).size !== s.badges.length ||
    typeof s.music !== 'boolean' ||
    typeof s.sfx !== 'boolean' ||
    typeof s.reduced !== 'boolean' ||
    !s.daily ||
    typeof s.daily !== 'object' ||
    !Object.entries(s.daily).every(([d, v]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && n(v, 500)) ||
    !n(s.endlessBest)
  )
    return false;
  if (!s.active) return true;
  const a = s.active;
  return (
    n(a.stage, 47) &&
    ['career', 'daily', 'endless'].includes(a.mode) &&
    validBoard(stage(a.stage), a.board) &&
    /^\d{4}-\d{2}-\d{2}$/.test(a.day) &&
    n(a.index, 3) &&
    n(a.streak) &&
    n(a.total, 500)
  );
}
