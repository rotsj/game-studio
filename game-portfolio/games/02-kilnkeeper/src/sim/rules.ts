export type Glaze = 'ochre' | 'jade' | 'chalk';
export type Shape = 'cup' | 'vase' | 'bowl';
export type Pot = { id: number; glaze: Glaze; shape: Shape; heat: number };
export type Stage = {
  name: string;
  subtitle: string;
  goal: number;
  moves: number;
  heat: number;
  stoke: number;
  cooling: number;
  pots: Pot[];
};
export type Last = Readonly<{
  points: number;
  chain: number;
  perfect: boolean;
  cracked: readonly number[];
  fired: readonly number[];
  label: string;
}>;
export type State = Readonly<{
  version: 5;
  stage: number;
  heat: number;
  moves: number;
  score: number;
  chain: number;
  bestChain: number;
  selected: readonly number[];
  remaining: readonly number[];
  fired: readonly number[];
  cracked: readonly number[];
  turn: number;
  status: 'playing' | 'won' | 'lost';
  last: Last | null;
  bonus: number;
}>;
export type Action = 'stoke' | 'vent' | 'fire';
const p = (id: number, glaze: Glaze, shape: Shape, heat: number): Pot => ({
  id,
  glaze,
  shape,
  heat,
});
const board = (heat: number, layout: [Glaze, Shape, number?][]) =>
  layout.map(([g, sh, h], id) => p(id, g, sh, h ?? heat));
const pairs = (heat: number, a: Glaze, b: Glaze, c: Glaze, delta = 0) =>
  board(heat, [
    [a, 'cup'],
    [a, 'bowl'],
    [b, 'vase', heat - 1],
    [b, 'cup', heat - 1],
    [c, 'bowl', heat + 1 + delta],
    [c, 'vase', heat + 1 + delta],
  ]);
export const stages: Stage[] = [
  {
    name: 'First shelf',
    subtitle: 'Cooling · −1',
    goal: 19,
    moves: 5,
    heat: 5,
    stoke: 2,
    cooling: 1,
    pots: board(5, [
      ['ochre', 'cup'],
      ['ochre', 'bowl'],
      ['jade', 'vase', 4],
      ['jade', 'cup', 4],
      ['chalk', 'bowl', 6],
      ['chalk', 'vase', 6],
    ]),
  },
  {
    name: 'Green window',
    subtitle: 'Cooling · −1',
    goal: 19,
    moves: 5,
    heat: 6,
    stoke: 2,
    cooling: 1,
    pots: pairs(6, 'jade', 'ochre', 'chalk', -2),
  },
  {
    name: 'White ash',
    subtitle: 'Porcelain trio',
    goal: 18,
    moves: 4,
    heat: 4,
    stoke: 2,
    cooling: 1,
    pots: board(4, [
      ['chalk', 'cup'],
      ['chalk', 'bowl'],
      ['chalk', 'vase'],
      ['ochre', 'cup', 5],
      ['ochre', 'bowl', 5],
      ['jade', 'vase', 6],
    ]),
  },
  {
    name: 'Cinder turn',
    subtitle: 'Double cooling · −2',
    goal: 30,
    moves: 5,
    heat: 9,
    stoke: 2,
    cooling: 2,
    pots: board(7, [
      ['ochre', 'cup'],
      ['ochre', 'vase'],
      ['jade', 'bowl', 5],
      ['jade', 'cup', 5],
      ['chalk', 'vase', 3],
      ['chalk', 'bowl', 3],
    ]),
  },
  {
    name: 'Raku breath',
    subtitle: 'Banked heat · 0',
    goal: 30,
    moves: 6,
    heat: 0,
    stoke: 3,
    cooling: 0,
    pots: board(3, [
      ['jade', 'cup'],
      ['jade', 'vase'],
      ['ochre', 'bowl', 6],
      ['ochre', 'cup', 6],
      ['chalk', 'vase', 9],
      ['chalk', 'bowl', 9],
    ]),
  },
  {
    name: 'Maker’s wager',
    subtitle: 'Cool hand · −1',
    goal: 30,
    moves: 4,
    heat: 6,
    stoke: 2,
    cooling: 1,
    pots: board(5, [
      ['ochre', 'cup'],
      ['ochre', 'vase'],
      ['jade', 'bowl', 4],
      ['jade', 'cup', 4],
      ['chalk', 'vase', 3],
      ['chalk', 'bowl', 3],
    ]),
  },
  {
    name: 'Night market',
    subtitle: 'Cooling · −1',
    goal: 30,
    moves: 8,
    heat: 4,
    stoke: 2,
    cooling: 1,
    pots: pairs(4, 'jade', 'ochre', 'chalk'),
  },
  {
    name: 'Banked coals',
    subtitle: 'Strong draft · +3',
    goal: 29,
    moves: 7,
    heat: 2,
    stoke: 3,
    cooling: 1,
    pots: board(2, [
      ['chalk', 'cup'],
      ['chalk', 'bowl'],
      ['jade', 'vase', 4],
      ['jade', 'cup', 4],
      ['ochre', 'bowl', 6],
      ['ochre', 'vase', 6],
    ]),
  },
  {
    name: 'Cobalt run',
    subtitle: 'Strong draft · +3',
    goal: 33,
    moves: 7,
    heat: 0,
    stoke: 3,
    cooling: 2,
    pots: board(8, [
      ['jade', 'cup'],
      ['jade', 'bowl'],
      ['jade', 'vase'],
      ['ochre', 'cup', 6],
      ['ochre', 'vase', 6],
      ['chalk', 'bowl', 4],
    ]),
  },
  {
    name: 'Kiln song',
    subtitle: 'Banked heat · 0',
    goal: 30,
    moves: 7,
    heat: 1,
    stoke: 2,
    cooling: 0,
    pots: board(3, [
      ['ochre', 'cup'],
      ['ochre', 'bowl'],
      ['jade', 'vase', 5],
      ['jade', 'cup', 5],
      ['chalk', 'bowl', 7],
      ['chalk', 'vase', 7],
    ]),
  },
  {
    name: 'Last firing',
    subtitle: 'Double cooling · −2',
    goal: 30,
    moves: 5,
    heat: 9,
    stoke: 2,
    cooling: 2,
    pots: board(7, [
      ['chalk', 'cup'],
      ['chalk', 'bowl'],
      ['jade', 'cup', 5],
      ['jade', 'bowl', 5],
      ['ochre', 'vase', 3],
      ['ochre', 'cup', 3],
    ]),
  },
  {
    name: 'The keeper’s mark',
    subtitle: 'Final draft · +3',
    goal: 33,
    moves: 7,
    heat: 0,
    stoke: 3,
    cooling: 2,
    pots: board(8, [
      ['jade', 'cup'],
      ['jade', 'bowl'],
      ['jade', 'vase'],
      ['ochre', 'vase', 6],
      ['ochre', 'cup', 6],
      ['chalk', 'bowl', 4],
    ]),
  },
];
const stage = (s: State) => stages[s.stage];
const empty = (): Last => ({
  points: 0,
  chain: 0,
  perfect: false,
  cracked: [],
  fired: [],
  label: 'Choose vessels for the shelf.',
});
export const fresh = (stageNumber = 0): State => {
  const stage = Math.max(0, Math.min(stages.length - 1, Math.floor(stageNumber)));
  const b = stages[stage];
  return {
    version: 5,
    stage,
    heat: b.heat,
    moves: b.moves,
    score: 0,
    chain: 0,
    bestChain: 0,
    selected: [],
    remaining: b.pots.map((x) => x.id),
    fired: [],
    cracked: [],
    turn: 0,
    status: 'playing',
    last: null,
    bonus: 0,
  };
};
export const select = (s: State, id: number): State => {
  if (s.status !== 'playing' || !s.remaining.includes(id)) return s;
  const selected = s.selected.includes(id)
    ? s.selected.filter((x) => x !== id)
    : s.selected.length < 3
      ? [...s.selected, id]
      : s.selected;
  return { ...s, selected, last: null };
};
export function preview(s: State): Last & { synergy: number } {
  const b = stage(s),
    ps = b.pots.filter((x) => s.selected.includes(x.id));
  if (!ps.length) return { ...empty(), synergy: 0 };
  const fired = ps.filter((x) => Math.abs(x.heat - s.heat) <= 1).map((x) => x.id),
    cracked = ps.filter((x) => Math.abs(x.heat - s.heat) > 1).map((x) => x.id),
    perfect = fired.length === ps.length && ps.every((x) => x.heat === s.heat),
    same =
      cracked.length === 0 &&
      fired.length >= 2 &&
      new Set(fired.map((id) => b.pots[id].glaze)).size === 1,
    synergy = same ? (fired.length === 3 ? 9 : 3) : 0,
    chain = perfect ? Math.min(4, s.chain + 1) : 0,
    combo = perfect && s.chain > 0 ? s.chain : 0,
    points = fired.reduce((n, id) => n + (b.pots[id].heat === s.heat ? 3 : 2), 0) + synergy + combo;
  return {
    points,
    chain,
    perfect,
    cracked,
    fired,
    label: cracked.length
      ? cracked.length + (cracked.length === 1 ? ' piece cracks' : ' pieces crack')
      : perfect
        ? same
          ? fired.length === 3
            ? 'Perfect trio'
            : 'Perfect pair'
          : 'Perfect firing'
        : 'Near firing',
    synergy,
  };
}
const finish = (s: State): State =>
  s.score >= stage(s).goal
    ? { ...s, status: 'won', bonus: s.moves * 2 }
    : s.moves <= 0 || !s.remaining.length
      ? { ...s, status: 'lost' }
      : s;
export function act(s: State, action: Action): State {
  if (s.status !== 'playing') return s;
  const b = stage(s);
  if (action === 'stoke') {
    if (s.heat === 9) return s;
    return finish({
      ...s,
      heat: Math.min(9, s.heat + b.stoke),
      moves: s.moves - 1,
      turn: s.turn + 1,
      last: null,
    });
  }
  if (action === 'vent') {
    if (s.heat === 0) return s;
    return finish({ ...s, heat: s.heat - 1, moves: s.moves - 1, turn: s.turn + 1, last: null });
  }
  if (!s.selected.length) return s;
  const o = preview(s),
    gone = new Set([...o.fired, ...o.cracked]);
  return finish({
    ...s,
    heat: Math.max(0, s.heat - b.cooling),
    moves: s.moves - 1,
    score: s.score + o.points,
    chain: o.chain,
    bestChain: Math.max(s.bestChain, o.chain),
    selected: [],
    remaining: s.remaining.filter((id) => !gone.has(id)),
    fired: [...s.fired, ...o.fired],
    cracked: [...s.cracked, ...o.cracked],
    turn: s.turn + 1,
    last: o,
  });
}
const integer = (x: unknown, min: number, max: number) =>
  Number.isInteger(x) && Number(x) >= min && Number(x) <= max;
const ids = (x: unknown, allow: readonly number[]) =>
  Array.isArray(x) &&
  x.every((id) => integer(id, 0, 99) && allow.includes(id)) &&
  new Set(x).size === x.length;
export function valid(value: unknown): value is State {
  if (!value || typeof value !== 'object') return false;
  const s = value as State,
    b = stages[s.stage];
  if (
    !integer(s.stage, 0, stages.length - 1) ||
    !b ||
    s.version !== 5 ||
    !integer(s.heat, 0, 9) ||
    !integer(s.moves, 0, b.moves) ||
    !integer(s.score, 0, 999) ||
    !integer(s.chain, 0, 4) ||
    !integer(s.bestChain, s.chain, 4) ||
    !integer(s.turn, 0, b.moves) ||
    s.turn !== b.moves - s.moves ||
    !integer(s.bonus, 0, b.moves * 2) ||
    !['playing', 'won', 'lost'].includes(s.status)
  )
    return false;
  const all = b.pots.map((x) => x.id);
  if (
    !ids(s.remaining, all) ||
    !ids(s.fired, all) ||
    !ids(s.cracked, all) ||
    !ids(s.selected, s.remaining) ||
    s.selected.length > 3
  )
    return false;
  const combined = [...s.remaining, ...s.fired, ...s.cracked];
  if (
    combined.length !== all.length ||
    new Set(combined).size !== all.length ||
    !all.every((id) => combined.includes(id))
  )
    return false;
  if (
    s.status === 'playing' &&
    (s.moves === 0 || !s.remaining.length || s.score >= b.goal || s.bonus !== 0)
  )
    return false;
  if (s.status === 'won' && (s.score < b.goal || s.bonus !== s.moves * 2)) return false;
  if (
    s.status === 'lost' &&
    (s.score >= b.goal || (s.moves > 0 && s.remaining.length > 0) || s.bonus !== 0)
  )
    return false;
  if (
    s.last !== null &&
    (!s.last ||
      typeof s.last !== 'object' ||
      !integer(s.last.points, 0, 99) ||
      !integer(s.last.chain, 0, 4) ||
      typeof s.last.perfect !== 'boolean' ||
      typeof s.last.label !== 'string' ||
      !ids(s.last.fired, s.fired) ||
      !ids(s.last.cracked, s.cracked) ||
      new Set([...s.last.fired, ...s.last.cracked]).size !==
        s.last.fired.length + s.last.cracked.length)
  )
    return false;
  return true;
}

/** Marks reward a clear, an intact delivery, and a perfect combination finish. */
export function marksFor(s: State): number {
  if (s.status !== 'won') return 0;
  return (
    1 +
    Number(s.cracked.length === 0) +
    Number(
      s.cracked.length === 0 &&
        s.last?.perfect === true &&
        (s.bestChain >= 2 || s.last.fired.length === 3),
    )
  );
}
