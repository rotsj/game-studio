import { DeterministicPRNG } from '@nullbound/core';
import { boardTopology } from './topology.ts';

export type Direction = 'up' | 'right' | 'down' | 'left';
export const DIRECTIONS: Direction[] = ['up', 'right', 'down', 'left'];
export const FAMILIES = [
  'First friends',
  'Stay a while',
  'Glass gardens',
  'Wild company',
  'Rush hour',
  'Turntables',
];
export type Puzzle = {
  id: number;
  name: string;
  family: number;
  w: number;
  h: number;
  board: number[];
  target: number;
  budget: number;
  par: number;
  need: { glass: number; anchors: number; wild: number };
};
export type State = {
  version: 1;
  mode: 'campaign' | 'daily' | 'endless';
  seed: number;
  puzzle: Puzzle;
  board: number[];
  phase: number;
  moves: number;
  score: number;
  glass: number;
  anchors: number;
  wild: number;
  status: 'active' | 'won' | 'lost';
  difficulty: 0 | 1 | 2;
  next: number;
  history: {
    board: number[];
    phase: number;
    moves: number;
    score: number;
    glass: number;
    anchors: number;
    wild: number;
    seed: number;
    next: number;
  }[];
  last: { from: number; to: number; value: number; merged?: boolean }[];
};
export const WILD = 9999,
  ANCHOR = 10000;
export const value = (n: number) => (n > ANCHOR ? n - ANCHOR : n === WILD ? 0 : Math.max(0, n));
export function newGame(
  p: Puzzle,
  mode: State['mode'] = 'campaign',
  seed = 7391,
  difficulty: State['difficulty'] = 0,
): State {
  return {
    version: 1,
    mode,
    seed,
    puzzle: structuredClone(p),
    board: [...p.board],
    phase: 0,
    moves: 0,
    score: 0,
    glass: 0,
    anchors: 0,
    wild: 0,
    status: 'active',
    difficulty,
    next: 1,
    history: [],
    last: [],
  };
}
export function merged(a: number, b: number) {
  if (a === WILD && b === WILD) return 6;
  if (a === WILD && value(b) >= 3) return value(b) * 2;
  if (b === WILD && value(a) >= 3) return value(a) * 2;
  const x = value(a),
    y = value(b);
  if ((x === 1 && y === 2) || (x === 2 && y === 1)) return 3;
  return x === y && x >= 3 ? x * 2 : 0;
}
export function won(s: State) {
  return (
    Math.max(...s.board.map(value)) >= s.puzzle.target &&
    s.glass >= s.puzzle.need.glass &&
    s.anchors >= s.puzzle.need.anchors &&
    s.wild >= s.puzzle.need.wild
  );
}
const delta = (d: Direction, w: number) =>
  d === 'up' ? -w : d === 'down' ? w : d === 'right' ? 1 : -1;
export function slide(
  s: State, input: Direction, record = true, finish = true,
  random?: DeterministicPRNG,
) {
  if (s.status !== 'active') return false;
  const w = s.puzzle.w,
    h = s.puzzle.h,
    f = s.puzzle.family,
    topology = boardTopology(w, h),
    d = DIRECTIONS[(DIRECTIONS.indexOf(input) + (f === 5 ? s.phase % 4 : 0)) % 4],
    indices = Array.from({ length: w * h }, (_, i) => i).sort((a, b) =>
      d === 'up'
        ? a - b
        : d === 'down'
          ? b - a
          : d === 'left'
            ? (a % w) - (b % w)
            : (b % w) - (a % w),
    );
  const old = {
      board: [...s.board],
      phase: s.phase,
      moves: s.moves,
      score: s.score,
      glass: s.glass,
      anchors: s.anchors,
      wild: s.wild,
      seed: s.seed,
      next: s.next,
    },
    locked = f === 4 ? s.phase % h : -1,
    used = new Set<number>();
  let changed = false;
  s.last = [];
  for (const i of indices) {
    const a = s.board[i];
    if (a <= 0 || a > ANCHOR) continue;
    if ((d === 'left' || d === 'right') && Math.floor(i / w) === locked) continue;
    const j = i + delta(d, w);
    if (!topology.adjacency.get(String(i))!.includes(String(j))) continue;
    const b = s.board[j];
    if (b < 0) continue;
    if (b === 0) {
      s.board[j] = a;
      s.board[i] = 0;
      changed = true;
      s.last.push({ from: i, to: j, value: a });
      continue;
    }
    if (used.has(j)) continue;
    const result = merged(a, b);
    if (!result) continue;
    s.board[j] = result;
    s.board[i] = 0;
    s.score += result;
    s.anchors += b > ANCHOR ? 1 : 0;
    s.wild += (a === WILD ? 1 : 0) + (b === WILD ? 1 : 0);
    used.add(j);
    changed = true;
    s.last.push({ from: i, to: j, value: result, merged: true });
    for (const at of [i, j])
      for (const neighbor of topology.adjacency.get(String(at))!) {
        const k = Number(neighbor);
        if (s.board[k] === -2) {
          s.board[k] = 0;
          s.glass++;
        }
      }
  }
  if (!changed) return false;
  if (record) {
    s.history.push(old);
    if (s.history.length > 60) s.history.shift();
  }
  s.moves++;
  s.phase++;
  if (s.mode === 'endless') {
    const empty = s.board.flatMap((n, i) => (n === 0 ? [i] : []));
    if (empty.length) {
      // The legacy seed field is the saved Endless random stream. Probes and
      // solver branches get an isolated PRNG; live moves receive the host PRNG.
      const prng = random ?? new DeterministicPRNG(s.seed);
      prng.setState(s.seed);
      s.board[empty[prng.nextInt(0, empty.length - 1)]] = s.next;
      s.next = [1, 2, 3, 1, 2, 3, 6][prng.nextInt(0, s.difficulty === 2 ? 6 : s.difficulty === 1 ? 5 : 4)];
      s.seed = prng.getState();
    }
  } else if (won(s)) s.status = 'won';
  if (finish && s.status === 'active') {
    if (s.mode !== 'endless' && s.moves >= s.puzzle.budget) s.status = 'lost';
    else if (
      !DIRECTIONS.some((dir) => {
        const copy = clone(s);
        return slide(copy, dir, false, false);
      })
    )
      s.status = 'lost';
  }
  return true;
}
export function clone(s: State): State {
  return { ...s, board: [...s.board], history: [], last: [] };
}
export function previewSlide(s: State, input: Direction) {
  const copy = clone(s);
  const changed = slide(copy, input, false, false);
  return {
    changed,
    moves: copy.last.map((m) => ({ ...m, merged: Boolean(m.merged) })),
  };
}
export function undo(s: State) {
  const old = s.history.pop();
  if (!old) return false;
  Object.assign(s, old);
  s.status = 'active';
  s.last = [];
  return true;
}
const key = (s: State) =>
  `${s.board.join(',')}|${s.puzzle.family >= 4 ? s.phase % (s.puzzle.family === 4 ? s.puzzle.h : 4) : 0}|${s.glass},${s.anchors},${s.wild}`;
export function solve(initial: State, limit = 70000): Direction[] | null {
  if (won(initial)) return [];
  const q: [State, number, Direction | null][] = [[clone(initial), -1, null]],
    seen = new Set([key(initial)]);
  for (let index = 0; index < q.length && index < limit; index++) {
    const state = q[index][0];
    if (state.moves >= state.puzzle.budget) continue;
    for (const d of DIRECTIONS) {
      const child = clone(state);
      if (!slide(child, d, false, false)) continue;
      const k = key(child);
      if (seen.has(k)) continue;
      seen.add(k);
      q.push([child, index, d]);
      if (won(child)) {
        const result: Direction[] = [];
        let i = q.length - 1;
        while (q[i][1] >= 0) {
          result.push(q[i][2]!);
          i = q[i][1];
        }
        return result.reverse();
      }
    }
  }
  return null;
}
export function validState(v: unknown): v is State {
  if (!v || typeof v !== 'object') return false;
  const s = v as State,
    p = s.puzzle;
  const validTile = (n: number) =>
    Number.isInteger(n) &&
    (n === -2 ||
      n === -1 ||
      n === 0 ||
      n === 1 ||
      n === 2 ||
      n === WILD ||
      (value(n) >= 3 && Number.isInteger(Math.log2(value(n) / 3)) && value(n) <= 49152));
  return (
    s.version === 1 &&
    ['campaign', 'daily', 'endless'].includes(s.mode) &&
    Number.isInteger(s.seed) &&
    !!p &&
    Number.isInteger(p.id) &&
    p.id >= 0 &&
    p.id < 48 &&
    p.w >= 3 &&
    p.w <= 5 &&
    p.h >= 3 &&
    p.h <= 5 &&
    p.family >= 0 &&
    p.family < 6 &&
    Array.isArray(p.board) &&
    p.board.length === p.w * p.h &&
    p.board.every(validTile) &&
    typeof p.name === 'string' &&
    Number.isFinite(p.target) &&
    Number.isFinite(p.budget) &&
    !!p.need &&
    Object.values(p.need).every((n) => Number.isInteger(n) && n >= 0) &&
    Array.isArray(s.board) &&
    s.board.length === p.w * p.h &&
    s.board.every(validTile) &&
    ['active', 'won', 'lost'].includes(s.status) &&
    ['phase', 'moves', 'score', 'glass', 'anchors', 'wild', 'next'].every(
      (k) => Number.isInteger(s[k as keyof State]) && Number(s[k as keyof State]) >= 0,
    ) &&
    [0, 1, 2].includes(s.difficulty) &&
    Array.isArray(s.history) &&
    s.history.length <= 60 &&
    s.history.every(
      (x) =>
        Array.isArray(x.board) &&
        x.board.length === s.board.length &&
        x.board.every(validTile) &&
        ['phase', 'moves', 'score', 'glass', 'anchors', 'wild', 'seed', 'next'].every((k) =>
          Number.isFinite(x[k as keyof typeof x]),
        ),
    ) &&
    Array.isArray(s.last)
  );
}
export function endlessGame(seed = 7391, difficulty: State['difficulty'] = 0) {
  const p: Puzzle = {
    id: 0,
    name: 'The long table',
    family: 0,
    w: 4,
    h: 4,
    board: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2, 0, 3, 0, 0, 0],
    target: 49152,
    budget: 999999,
    par: 0,
    need: { glass: 0, anchors: 0, wild: 0 },
  };
  if (difficulty === 2) p.board[5] = -1;
  return newGame(p, 'endless', seed, difficulty);
}
export function endlessPolicy(s: State, depth = 3): Direction | null {
  const evaluate = (x: State) => {
    if (x.status === 'lost') return -1e7;
    let score =
      x.board.filter((n) => n === 0).length * 24 +
      Math.log2(Math.max(...x.board.map(value)) + 1) * 12;
    for (let i = 0; i < x.board.length; i++) {
      const a = value(x.board[i]);
      if (!a) continue;
      for (const j of [i + x.puzzle.w, i % 4 < 3 ? i + 1 : -1])
        if (j >= 0 && j < x.board.length) {
          const b = value(x.board[j]);
          if (merged(x.board[i], x.board[j])) score += 9;
          score -= Math.abs(Math.log2(a + 1) - Math.log2(b + 1)) * 1.4;
        }
    }
    const max = Math.max(...x.board.map(value));
    if ([0, 3, 12, 15].some((i) => value(x.board[i]) === max)) score += 20;
    return score + x.score * 0.04;
  };
  const walk = (x: State, n: number): number => {
    if (n === 0 || x.status !== 'active') return evaluate(x);
    let best = -1e8;
    for (const dir of DIRECTIONS) {
      const c = clone(x);
      if (slide(c, dir, false)) best = Math.max(best, walk(c, n - 1));
    }
    return best;
  };
  let best = -Infinity,
    result: Direction | null = null;
  for (const d of DIRECTIONS) {
    const c = clone(s);
    if (slide(c, d, false)) {
      const score = walk(c, depth - 1);
      if (score > best) {
        best = score;
        result = d;
      }
    }
  }
  return result;
}
