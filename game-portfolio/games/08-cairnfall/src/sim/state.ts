export type Shape = 'slab' | 'pillar' | 'keystone' | 'wedge';
export type Objective = 'stack' | 'span' | 'offset' | 'lean' | 'shelter';
export type BodySave = {
  id?: number;
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  av: number;
  w: number;
  h: number;
  shape: Shape;
};
export type Trial = {
  v: 4;
  trial: number;
  stones: number;
  stable: number;
  target: number;
  gust: number;
  score: number;
  combo?: number;
  maxCombo?: number;
  spareBonus?: number;
  plinth: number;
  bodies: BodySave[];
  unlocked: number;
  medals: number[];
  objective: Objective;
  ended?: 'won' | 'lost';
};
export type PhysicsEvent = {
  type: 'settle' | 'fall' | 'impact' | 'win' | 'loss';
  x: number;
  y: number;
  combo?: number;
  points?: number;
};
export type TrialConfig = {
  title: string;
  objective: Objective;
  target: number;
  stones: number;
  gust: number;
  plinth: number;
  shapes: Shape[];
  note: string;
};
// Authored families make the objective change, not just the target count. Shape order is a constraint.
export const trials: TrialConfig[] = [
  ['First Rest', 'stack', 2, 5, 0, 300, ['slab', 'slab'], 'Find the centre of the broad footing.'],
  ['Tall Tale', 'stack', 3, 6, 0, 300, ['pillar', 'slab'], 'Lay a slab across tall stones.'],
  [
    'West Mark',
    'offset',
    2,
    5,
    0,
    280,
    ['slab', 'wedge'],
    'Keep all resting stones left of the orange line.',
  ],
  [
    'The Gap',
    'span',
    3,
    6,
    0,
    300,
    ['pillar', 'pillar', 'slab'],
    'Two uprights and a cap cross the target gap.',
  ],
  ['Counterweight', 'lean', 3, 7, 0, 260, ['wedge', 'pillar', 'slab'], 'Hold a deliberate lean.'],
  ['East Wind', 'stack', 3, 7, 1, 280, ['slab', 'pillar'], 'A broad base survives the breeze.'],
  [
    'Shelter One',
    'shelter',
    3,
    7,
    0,
    300,
    ['pillar', 'pillar', 'keystone'],
    'Leave clear air beneath a roof.',
  ],
  [
    'Twin Span',
    'span',
    3,
    8,
    -1,
    280,
    ['pillar', 'pillar', 'slab', 'wedge'],
    'Cap both banks through wind.',
  ],
  [
    'Far Cairn',
    'offset',
    3,
    7,
    0,
    240,
    ['slab', 'wedge', 'pillar'],
    'Keep all resting stones beyond the orange line.',
  ],
  ['Wind Brace', 'lean', 3, 8, 2, 260, ['wedge', 'slab', 'pillar'], 'Brace against a gust.'],
  [
    'Quiet Door',
    'shelter',
    4,
    9,
    1,
    300,
    ['pillar', 'pillar', 'keystone', 'slab'],
    'Keep an opening under the roof.',
  ],
  [
    'Long Answer',
    'span',
    4,
    10,
    -2,
    320,
    ['pillar', 'pillar', 'slab', 'wedge'],
    'A five-part bridge.',
  ],
  ['Redoubt', 'stack', 4, 9, 2, 220, ['wedge', 'pillar', 'slab'], 'Compact and interlocked.'],
  [
    'Split Footing',
    'span',
    4,
    10,
    1,
    300,
    ['pillar', 'pillar', 'slab', 'wedge'],
    'A second cap steadies the first.',
  ],
  [
    'Moon Offset',
    'offset',
    4,
    9,
    -1,
    250,
    ['wedge', 'slab', 'pillar'],
    'Keep every resting load on the left side.',
  ],
  [
    'Three Winds',
    'lean',
    4,
    10,
    3,
    280,
    ['wedge', 'pillar', 'slab', 'keystone'],
    'Plan for the gust.',
  ],
  [
    'Cairn Gate',
    'shelter',
    4,
    10,
    2,
    300,
    ['pillar', 'pillar', 'slab', 'keystone'],
    'Build a stable gate.',
  ],
  [
    'Double Arch',
    'shelter',
    5,
    11,
    -1,
    320,
    ['pillar', 'pillar', 'keystone', 'pillar'],
    'Two openings, one roof.',
  ],
  [
    'Needle Span',
    'span',
    5,
    11,
    3,
    240,
    ['pillar', 'pillar', 'slab', 'keystone'],
    'Use every shape.',
  ],
  [
    'Last Marker',
    'offset',
    5,
    11,
    -2,
    230,
    ['wedge', 'slab', 'pillar', 'keystone'],
    'Keep every resting load on the right side.',
  ],
  [
    'Sanctuary',
    'shelter',
    5,
    12,
    3,
    300,
    ['pillar', 'pillar', 'slab', 'keystone', 'slab'],
    'Complete shelter through wind.',
  ],
  [
    'Crown Bridge',
    'span',
    5,
    12,
    -3,
    340,
    ['pillar', 'pillar', 'slab', 'wedge', 'keystone'],
    'Final bridge.',
  ],
  [
    'Cairnfall',
    'lean',
    6,
    12,
    3,
    280,
    ['wedge', 'pillar', 'slab', 'pillar', 'keystone'],
    'A six-stone held lean.',
  ],
  [
    'Open Horizon',
    'shelter',
    6,
    12,
    -2,
    300,
    ['pillar', 'pillar', 'slab', 'keystone', 'slab', 'slab'],
    'Raise a final shelter with a clear doorway',
  ],
].map(([title, objective, target, stones, gust, plinth, shapes, note]) => ({
  title: title as string,
  objective: objective as Objective,
  target: target as number,
  stones: stones as number,
  gust: gust as number,
  plinth: plinth as number,
  shapes: shapes as Shape[],
  note: note as string,
}));
export const config = (trial: number) =>
  trials[Math.max(0, Math.min(trials.length - 1, trial - 1))];
export const chapter = (trial: number) => {
  if (trial <= 6) return { index: 1, name: 'BASALT FOOTING' };
  if (trial <= 12) return { index: 2, name: 'CROSSWIND RIDGE' };
  if (trial <= 18) return { index: 3, name: 'CANTILEVER PASS' };
  return { index: 4, name: 'SUMMIT SPIRE' };
};
// A deterministic QA plan, expressed in player inputs, proves every authored family has a
// concrete solution route. It is not shown to players and does not alter simulation rules.
export const adaptedPlan = (trial: number): [number, number][] => {
  const c = config(trial),
    count = c.target;
  if (c.objective === 'span')
    return [
      [160, 0],
      [260, 0],
      [210, 0],
      [210, 0],
      [210, 0],
      [210, 0],
    ].slice(0, count + 1) as [number, number][];
  if (c.objective === 'offset')
    return Array.from({ length: count }, () => [trial % 2 ? 145 : 275, 0] as [number, number]);
  if (c.objective === 'lean')
    return Array.from(
      { length: Math.min(c.stones, count + 3) },
      (_, i) => [210 + (i % 2 ? 4 : -4), 0] as [number, number],
    );
  if (c.objective === 'shelter')
    return [
      [170, 0],
      [250, 0],
      [210, 0],
      [210, 0],
      [210, 0],
      [210, 0],
      [210, 0],
      [210, 0],
    ].slice(0, Math.min(c.stones, count + 3)) as [number, number][];
  return Array.from({ length: Math.min(c.stones, count + 2) }, () => [210, 0] as [number, number]);
};
export const fresh = (trial = 1): Trial => {
  const c = config(trial);
  return {
    v: 4,
    trial,
    stones: c.stones,
    stable: 0,
    target: c.target,
    gust: c.gust,
    score: 0,
    combo: 0,
    maxCombo: 0,
    spareBonus: 0,
    plinth: c.plinth,
    bodies: [],
    unlocked: trial,
    medals: [],
    objective: c.objective,
  };
};
export function valid(value: unknown): value is Trial {
  if (!value || typeof value !== 'object') return false;
  const s = value as Trial;
  if (s.v !== 4 || !Number.isInteger(s.trial) || s.trial < 1 || s.trial > trials.length)
    return false;
  const c = config(s.trial);
  return (
    s.target === c.target &&
    s.gust === c.gust &&
    s.plinth === c.plinth &&
    s.objective === c.objective &&
    Number.isInteger(s.stones) &&
    s.stones >= 0 &&
    s.stones <= c.stones &&
    Number.isInteger(s.stable) &&
    s.stable >= 0 &&
    s.stable <= c.stones &&
    Number.isInteger(s.score) &&
    s.score >= 0 &&
    s.score <= c.stones * 250 &&
    (s.combo === undefined || (Number.isInteger(s.combo) && s.combo >= 0)) &&
    (s.maxCombo === undefined || (Number.isInteger(s.maxCombo) && s.maxCombo >= 0)) &&
    (s.spareBonus === undefined || (Number.isInteger(s.spareBonus) && s.spareBonus >= 0)) &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= s.trial &&
    s.unlocked <= trials.length &&
    Array.isArray(s.medals) &&
    new Set(s.medals).size === s.medals.length &&
    s.medals.every((n) => Number.isInteger(n) && n >= 1 && n <= trials.length) &&
    Array.isArray(s.bodies) &&
    s.bodies.length <= c.stones &&
    s.bodies.every(
      (b) =>
        b &&
        (b.id === undefined || (Number.isSafeInteger(b.id) && b.id >= 1 && b.id <= c.stones)) &&
        ['x', 'y', 'a', 'vx', 'vy', 'av', 'w', 'h'].every((k) =>
          Number.isFinite(b[k as keyof BodySave]),
        ) &&
        Math.abs(b.x) < 2000 &&
        Math.abs(b.y) < 2000 &&
        Math.abs(b.vx) < 100 &&
        Math.abs(b.vy) < 100 &&
        Math.abs(b.av) < 10 &&
        b.w > 0 &&
        b.h > 0 &&
        b.w <= 130 &&
        b.h <= 90 &&
        ['slab', 'pillar', 'keystone', 'wedge'].includes(b.shape),
    ) &&
    new Set(s.bodies.map((b, i) => b.id ?? i + 1)).size === s.bodies.length &&
    (!s.ended || ['won', 'lost'].includes(s.ended))
  );
}
