import {
  DeterministicPRNG,
  EngineHost,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';

export const N = 1,
  E = 2,
  S = 4,
  W = 8;
export const CHARTS = 60;
export const districts = [
  {
    name: 'Harbour lines',
    color: '#d6a64d',
    rule: 'Turn the brass channels until the lighthouse water reaches each harbour.',
  },
  {
    name: 'Island deliveries',
    color: '#72c7b7',
    rule: 'Carry sea-glass water through every diamond island and harbour.',
  },
  {
    name: 'One-way water',
    color: '#9ac6cf',
    rule: 'Set every brass valve to carry the tide out from the lighthouse.',
  },
  {
    name: 'Split the supply',
    color: '#d87958',
    rule: 'Split the tide through the manifold without spilling a single channel.',
  },
  {
    name: 'Linked machinery',
    color: '#bf8a54',
    rule: 'Linked brass rotaries turn together; line up both ends before releasing water.',
  },
  {
    name: 'The whole network',
    color: '#e1bd72',
    rule: 'Bind islands, valves, manifolds and rotaries into one sealed tideglass.',
  },
];
export type Chart = {
  level: number;
  seed: number;
  size: number;
  source: number;
  ends: number[];
  required: number[];
  tiles: number[];
  solution: number[];
  valves: number[];
  solutionValves: number[];
  locked: boolean[];
  pairs: [number, number][];
  rotations: number[];
  budget: number;
  used: number;
  tides: number;
  status: 'playing' | 'won' | 'lost';
  daily: boolean;
  /** Consecutive turns that visibly extend the live water network. */
  combo: number;
  bestCombo: number;
  score: number;
  /** Points awarded by the latest turn, used only for transient UI feedback. */
  lastGain: number;
  /** Waterworks already rewarded this chart; prevents disconnect/reconnect farming. */
  rewarded: number[];
  version: 4;
};
export function random(seed: number) {
  const rng = new DeterministicPRNG(seed);
  return () => rng.nextFloat();
}
export function rotate(mask: number, n = 1) {
  for (let i = 0; i < n % 4; i++) mask = ((mask << 1) & 15) | (mask >> 3);
  return mask;
}
export function neighbor(i: number, d: number, size: number) {
  const x = i % size,
    y = Math.floor(i / size),
    nx = x + [0, 1, 0, -1][d],
    ny = y + [-1, 0, 1, 0][d];
  return nx < 0 || ny < 0 || nx >= size || ny >= size ? -1 : ny * size + nx;
}
const bitBetween = (a: number, b: number, n: number) =>
  b === a - n ? N : b === a + 1 ? E : b === a + n ? S : W;

/** The first three campaign charts are composed, rather than generated, so the
 * first touch always makes the water visibly travel.  Alternate seeds retain
 * procedural variety for remixes and solver coverage. */
function openingChart(level: number, seed: number): Chart | null {
  if (level > 2 || seed !== 83471 + level * 97) return null;
  const size = 5,
    total = size * size;
  const source = 10,
    ends = [14];
  const solution = Array<number>(total).fill(0);
  solution[10] = E;
  solution[11] = E | W;
  solution[12] = E | W;
  solution[13] = E | W;
  solution[14] = W;
  // Charts two and three add a bend and a dry pre-build: the player can set a
  // downstream elbow before water reaches it, then cash in a longer release.
  if (level === 1) {
    solution[12] = S | W;
    solution[17] = N | E;
    solution[18] = E | W;
    solution[19] = W;
    ends[0] = 19;
    solution[13] = 0;
    solution[14] = 0;
  }
  if (level === 2) {
    solution[12] = S | W;
    solution[17] = N | E;
    solution[18] = S | W;
    solution[23] = N | E;
    solution[24] = W;
    ends[0] = 24;
    solution[13] = 0;
    solution[14] = 0;
    solution[19] = 0;
  }
  const rotations = Array<number>(total).fill(0);
  // First action is always a single clockwise rotation and releases a visible segment.
  rotations[11] = 3;
  rotations[12] = level === 0 ? 3 : 2;
  if (level === 0) rotations[13] = 3;
  if (level === 1) rotations[18] = 3;
  if (level === 2) rotations[18] = 2;
  const editable = level === 0 ? [11, 12, 13] : level === 1 ? [11, 12, 18] : [11, 12, 18];
  const locked = solution.map((_, i) => !editable.includes(i));
  const tiles = solution.map((v, i) => rotate(v, rotations[i]));
  return {
    version: 4,
    level,
    seed,
    size,
    source,
    ends,
    required: [],
    tiles,
    solution,
    valves: Array(total).fill(0),
    solutionValves: Array(total).fill(0),
    locked,
    pairs: [],
    rotations,
    budget: level === 0 ? 4 : level === 1 ? 5 : 6,
    used: 0,
    tides: 3,
    status: 'playing',
    daily: false,
    combo: 0,
    bestCombo: 0,
    score: 0,
    lastGain: 0,
    rewarded: [source],
  };
}
export function makeChart(level: number, seed = 83471 + level * 97, daily = false): Chart {
  const opening = !daily && openingChart(level, seed);
  if (opening) return opening;
  const pack = Math.floor(level / 10),
    rng = new DeterministicPRNG(seed),
    size = pack >= 3 ? 6 : 5,
    total = size * size;
  const edge = Array.from({ length: total }, (_, i) => i).filter(
    (i) => i % size === 0 || i % size === size - 1 || i < size || i >= total - size,
  );
  const source = edge[rng.nextInt(0, edge.length - 1)];
  const length = Math.min(total - 5, 8 + pack * 2 + (level % 5)),
    path: number[] = [];
  let visits = 0;
  function walk(i: number): boolean {
    path.push(i);
    if (path.length >= length) return true;
    if (++visits > 15000) {
      path.pop();
      return false;
    }
    const options = [0, 1, 2, 3].map((d) => ({ d, r: rng.nextFloat() })).sort((a, b) => a.r - b.r);
    for (const { d } of options) {
      const j = neighbor(i, d, size);
      if (j >= 0 && !path.includes(j) && walk(j)) return true;
    }
    path.pop();
    return false;
  }
  if (!walk(source)) throw new Error('Unable to construct this chart');
  const edges: [number, number][] = path.slice(1).map((p, i) => [path[i], p]);
  const network = new Set(path),
    ends = [path.at(-1)!];
  if (pack === 3 || pack === 5) {
    const branches = pack === 5 ? 2 : 1;
    for (let branch = 0; branch < branches; branch++) {
      const roots = path
        .slice(2, -2)
        .map((i) => ({ i, r: rng.nextFloat() }))
        .sort((a, b) => a.r - b.r);
      let attached = false;
      for (const { i: root } of roots) {
        let at = root;
        const line: number[] = [];
        for (let k = 0; k < 2 + (level % 3); k++) {
          const choices = [0, 1, 2, 3]
            .map((d) => neighbor(at, d, size))
            .filter((i) => i >= 0 && !network.has(i) && !line.includes(i));
          if (!choices.length) break;
          const next = choices[rng.nextInt(0, choices.length - 1)];
          line.push(next);
          at = next;
        }
        if (line.length) {
          at = root;
          for (const next of line) {
            edges.push([at, next]);
            network.add(next);
            at = next;
          }
          ends.push(at);
          attached = true;
          break;
        }
      }
      if (!attached) break;
    }
  }
  const solution = Array.from({ length: total }, () =>
    rotate(rng.nextFloat() > 0.5 ? 5 : 3, rng.nextInt(0, 3)),
  );
  for (const i of network) solution[i] = 0;
  for (const [a, b] of edges) {
    solution[a] |= bitBetween(a, b, size);
    solution[b] |= bitBetween(b, a, size);
  }
  const locked = solution.map((_, i) => i === source || ends.includes(i));
  const required = pack === 1 || pack === 5 ? [path[3], path[Math.floor(path.length * 0.65)]] : [];
  const solutionValves = Array(total).fill(0);
  if (pack === 2 || pack === 5) {
    for (const k of [3, Math.floor(path.length * 0.6)]) {
      const i = path[k];
      if (!ends.includes(i) && [3, 5, 6, 9, 10, 12].includes(solution[i]))
        solutionValves[i] = bitBetween(i, path[k + 1], size);
    }
  }
  const pairs: [number, number][] = [];
  if (pack >= 4) {
    const candidates = path.slice(1, -1).filter((i) => !required.includes(i));
    for (let n = 0; n < Math.min(3, Math.floor(candidates.length / 2)); n++)
      pairs.push([candidates[n], candidates[candidates.length - 1 - n]]);
  }
  const rotations = Array.from({ length: total }, (_, i) =>
    locked[i] ? 0 : rng.nextInt(0, 3),
  );
  for (const [a, b] of pairs) rotations[b] = rotations[a];
  const tiles = solution.map((v, i) => rotate(v, rotations[i])),
    valves = solutionValves.map((v, i) => rotate(v, rotations[i]));
  let cost = 0;
  const counted = new Set<number>();
  for (const i of network) {
    if (locked[i] || counted.has(i)) continue;
    const group = pairs.find((p) => p.includes(i)) ?? [i];
    group.forEach((j) => counted.add(j));
    let k = 0;
    while (
      k < 4 &&
      group.some(
        (j) =>
          network.has(j) &&
          (rotate(tiles[j], k) !== solution[j] || rotate(valves[j], k) !== solutionValves[j]),
      )
    )
      k++;
    cost += k;
  }
  const chart: Chart = {
    version: 4,
    level,
    seed,
    size,
    source,
    ends,
    required,
    tiles,
    solution,
    valves,
    solutionValves,
    locked,
    pairs,
    rotations,
    budget: cost + Math.max(2, 5 - pack),
    used: 0,
    tides: 3,
    status: 'playing',
    daily,
    combo: 0,
    bestCombo: 0,
    score: 0,
    lastGain: 0,
    rewarded: [],
  };
  // Generated charts can begin with a short correctly aligned inlet. It is
  // information, not a reward: only water newly released during play scores.
  chart.rewarded = trace(chart).wet;
  return chart;
}
export function turn(c: Chart, index: number): Chart {
  if (
    c.status !== 'playing' ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= c.tiles.length ||
    c.locked[index] ||
    c.used >= c.budget
  )
    return c;
  const tiles = [...c.tiles],
    valves = [...c.valves],
    rotations = [...c.rotations];
  for (const i of c.pairs.find((p) => p.includes(index)) ?? [index]) {
    tiles[i] = rotate(tiles[i]);
    valves[i] = rotate(valves[i]);
    rotations[i] = (rotations[i] + 1) % 4;
  }
  const moved = { ...c, tiles, valves, rotations, used: c.used + 1, lastGain: 0 };
  const after = trace(moved);
  const rewarded = new Set(c.rewarded);
  const fresh = after.wet.filter((i) => !rewarded.has(i));
  const combo = fresh.length ? Math.min(5, c.combo + 1) : 0;
  let lastGain = fresh.length * 100 * combo;
  let score = c.score + lastGain;
  // A sealed network resolves immediately.  It is deliberately checked before
  // the budget edge so a clutch last turn is always a win.
  let status: Chart['status'] = after.connected
    ? 'won'
    : c.used + 1 >= c.budget
      ? 'lost'
      : 'playing';
  if (status === 'won') {
    const spareBonus = Math.max(0, c.budget - (c.used + 1)) * 75;
    lastGain += spareBonus;
    score += spareBonus;
  }
  return {
    ...moved,
    combo,
    bestCombo: Math.max(c.bestCombo, combo),
    score,
    lastGain,
    status,
    rewarded: [...rewarded, ...fresh],
  };
}
/** A non-mutating prediction for the touch preview; it shares the exact rule path. */
export const previewTurn = turn;
/** Finds a first move from the visible board only; no stored solution is consulted. */
export function suggestedTurn(c: Chart) {
  const before = new Set(trace(c).wet);
  let best = -1,
    gain = -1;
  for (let i = 0; i < c.tiles.length; i++) {
    if (c.locked[i]) continue;
    const candidate = turn(c, i);
    const added = trace(candidate).wet.filter((j) => !before.has(j)).length;
    if (added > gain) {
      gain = added;
      best = i;
    }
  }
  return best;
}
export function trace(c: Chart) {
  const wet = new Set<number>([c.source]),
    queue = [c.source];
  let leaks = 0;
  const bits = [N, E, S, W];
  while (queue.length) {
    const i = queue.shift()!;
    for (let d = 0; d < 4; d++) {
      const bit = bits[d];
      if (!(c.tiles[i] & bit)) continue;
      const j = neighbor(i, d, c.size),
        opposite = bits[(d + 2) % 4];
      if (j < 0 || !(c.tiles[j] & opposite)) {
        leaks++;
        continue;
      }
      if (c.valves[i] && c.valves[i] !== bit) continue;
      if (c.valves[j] === opposite) continue;
      if (!wet.has(j)) {
        wet.add(j);
        queue.push(j);
      }
    }
  }
  const supplied = c.ends.filter((i) => wet.has(i)),
    delivered = c.required.filter((i) => wet.has(i));
  return {
    wet: [...wet],
    leaks,
    supplied,
    delivered,
    connected:
      supplied.length === c.ends.length && delivered.length === c.required.length && leaks === 0,
  };
}
export function release(c: Chart): Chart {
  // Retained for callers from the previous UI. Turns now resolve immediately.
  if (c.status !== 'playing') return c;
  return trace(c).connected
    ? { ...c, status: 'won' }
    : c.used >= c.budget
      ? { ...c, status: 'lost' }
      : c;
}
export function stars(c: Chart) {
  if (c.status !== 'won') return 0;
  const spare = c.budget - c.used >= 1;
  return c.bestCombo >= 2 && spare ? 3 : c.bestCombo >= 2 || spare ? 2 : 1;
}
export function restore(v: unknown): Chart | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Chart;
  const storedVersion = (s as { version?: number }).version;
  if (
    (storedVersion !== 3 && storedVersion !== 4) ||
    !Number.isInteger(s.level) ||
    s.level < 0 ||
    s.level >= CHARTS ||
    !Number.isInteger(s.seed) ||
    !Array.isArray(s.rotations) ||
    !s.rotations.every((n) => Number.isInteger(n) && n >= 0 && n < 4) ||
    !Number.isInteger(s.used) ||
    !Number.isInteger(s.tides) ||
    s.tides < 0 ||
    s.tides > 3 ||
    !['playing', 'won', 'lost'].includes(s.status)
  )
    return null;
  const c = makeChart(s.level, s.seed, s.daily === true);
  if (
    s.rotations.length !== c.tiles.length ||
    s.used < 0 ||
    s.used > c.budget ||
    c.locked.some((l, i) => l && s.rotations[i] !== 0) ||
    c.pairs.some(([a, b]) => s.rotations[a] !== s.rotations[b])
  )
    return null;
  c.rotations = s.rotations;
  c.tiles = c.solution.map((v, i) => rotate(v, c.rotations[i]));
  c.valves = c.solutionValves.map((v, i) => rotate(v, c.rotations[i]));
  c.used = s.used;
  c.tides = s.tides;
  c.status = s.status;
  c.combo =
    s.version === 4 && Number.isInteger(s.combo) && s.combo >= 0 && s.combo <= 5 ? s.combo : 0;
  c.bestCombo =
    s.version === 4 && Number.isInteger(s.bestCombo) && s.bestCombo >= c.combo
      ? s.bestCombo
      : c.combo;
  c.score = s.version === 4 && Number.isInteger(s.score) && s.score >= 0 ? s.score : 0;
  const incomingRewarded = (s as unknown as { rewarded?: unknown }).rewarded;
  const liveWater = trace(c).wet;
  // A partial, old, or hand-edited ledger may never make currently wet pipes
  // eligible again. Past disconnected pipes remain valid history.
  c.rewarded =
    Array.isArray(incomingRewarded) &&
    incomingRewarded.every((i) => Number.isInteger(i) && i >= 0 && i < c.tiles.length)
      ? [...new Set([...incomingRewarded, ...liveWater])]
      : liveWater;
  c.lastGain = 0;
  return (c.status === 'won' && !trace(c).connected) || (c.status === 'lost' && c.used < c.budget)
    ? null
    : c;
}

export type TideglassAction =
  | EngineAction<'START_CHART', { level: number; seed?: number; daily?: boolean }>
  | EngineAction<'TURN', { index: number }>
  | EngineAction<'RELEASE', Record<string, never>>;

export type TideglassState = EngineSnapshot<null, Chart>;

function chartFlags(chart: Chart): Record<string, boolean | number | string> {
  return {
    level: chart.level,
    status: chart.status,
    daily: chart.daily,
    used: chart.used,
    score: chart.score,
  };
}

/** Creates a `@nullbound/core` GameDefinition wrapping Tideglass's pure simulation rules. */
export function createTideglassDefinition(
  initial: { level?: number; seed?: number; daily?: boolean; chart?: Chart } = {},
): GameDefinition<TideglassAction, TideglassState> {
  const defaultSeed = initial.chart?.seed ?? initial.seed ?? 83471 + (initial.level ?? 0) * 97;
  return {
    id: 'tideglass',
    version: '4',
    defaultSeed,
    initialStateFactory: (seed) => {
      const chart = initial.chart
        ? { ...initial.chart }
        : makeChart(initial.level ?? 0, seed, initial.daily ?? false);
      return {
        seed: chart.seed,
        tick: 0,
        topology: null,
        flags: chartFlags(chart),
        entities: chart,
      };
    },
    registerHandlers(kernel) {
      kernel.registerHandler('START_CHART', (state, action) => {
        const nextSeed = action.payload.seed ?? 83471 + action.payload.level * 97;
        const chart = makeChart(action.payload.level, nextSeed, action.payload.daily ?? false);
        return {
          nextState: {
            ...state,
            seed: chart.seed,
            topology: null,
            flags: chartFlags(chart),
            entities: chart,
          },
          events: [
            {
              type: 'CHART_STARTED',
              data: { level: chart.level, seed: chart.seed, daily: chart.daily },
              tick: state.tick + 1,
            },
          ],
        };
      });
      kernel.registerHandler('TURN', (state, action) => {
        const next = turn(state.entities, action.payload.index);
        const events: EngineEvent[] = [
          {
            type: 'PIPE_TURNED',
            data: {
              index: action.payload.index,
              changed: next !== state.entities,
              used: next.used,
              combo: next.combo,
              lastGain: next.lastGain,
              status: next.status,
            },
            tick: state.tick + 1,
          },
        ];
        if (next.status === 'won' && state.entities.status !== 'won') {
          events.push({
            type: 'CHART_WON',
            data: { score: next.score, stars: stars(next) },
            tick: state.tick + 1,
          });
        } else if (next.status === 'lost' && state.entities.status !== 'lost') {
          events.push({
            type: 'CHART_LOST',
            data: { score: next.score },
            tick: state.tick + 1,
          });
        }
        return {
          nextState: {
            ...state,
            flags: chartFlags(next),
            entities: next,
          },
          events,
        };
      });
      kernel.registerHandler('RELEASE', (state) => {
        const next = release(state.entities);
        return {
          nextState: {
            ...state,
            flags: chartFlags(next),
            entities: next,
          },
          events: [
            {
              type: 'TIDE_RELEASED',
              data: { status: next.status },
              tick: state.tick + 1,
            },
          ],
        };
      });
    },
  };
}

/** Boots a `@nullbound/core` EngineHost for Tideglass. */
export function createTideglassHost(
  initial: { level?: number; seed?: number; daily?: boolean; chart?: Chart } = {},
): EngineHost<TideglassAction, TideglassState> {
  const host = new EngineHost(createTideglassDefinition(initial));
  host.boot(initial.chart?.seed ?? initial.seed);
  return host;
}
