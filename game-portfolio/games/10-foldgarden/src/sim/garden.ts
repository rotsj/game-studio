import {
  DeterministicPRNG,
  isGraphSolvable,
  type TopologyEdge,
  type TopologyGraph,
  type TopologyNode,
} from '@nullbound/core';

export const GARDENS = 48;

export const chapters = [
  {
    name: 'The Washi Archipelago',
    rule: 'Wake every matcha tree, then guide the persimmon seed home.',
    sky: '#f6f1e7',
    stone: '#ebe2d0',
    side: '#d5cbb8',
    accent: '#5b8c5a',
  },
  {
    name: 'Paper Torii Gates',
    rule: 'Folded portal arches carry the seed straight to their matching landing.',
    sky: '#f6f1e7',
    stone: '#ebe2d0',
    side: '#d5cbb8',
    accent: '#5b8c5a',
  },
  {
    name: 'The Sealed Grove',
    rule: 'Gather each persimmon rune before passing through its numbered gate.',
    sky: '#f6f1e7',
    stone: '#ebe2d0',
    side: '#d5cbb8',
    accent: '#d65a47',
  },
  {
    name: 'Terrace Steps',
    rule: 'Raise marked terraces to bridge height gaps. Each lift uses one turn.',
    sky: '#f6f1e7',
    stone: '#ebe2d0',
    side: '#d5cbb8',
    accent: '#5b8c5a',
  },
  {
    name: 'Twin Origami Hinges',
    rule: 'Paired hinge letters fold together. Runes still unlock matching gates.',
    sky: '#f6f1e7',
    stone: '#ebe2d0',
    side: '#d5cbb8',
    accent: '#232621',
  },
  {
    name: 'The Grand Folding',
    rule: 'Portals, gates, lifts and paired hinges unite. Wake all five trees.',
    sky: '#f6f1e7',
    stone: '#ebe2d0',
    side: '#d5cbb8',
    accent: '#d65a47',
  },
];

export type Garden = {
  version: 3;
  level: number;
  seed: number;
  size: number;
  heights: number[];
  solutionHeights: number[];
  directions: number[];
  solution: number[];
  locked: boolean[];
  start: number;
  end: number;
  trees: number[];
  lifts: number[];
  portals: [number, number][];
  keys: [number, number][];
  gates: [number, number][];
  links: [number, number][];
  budget: number;
  moves: number;
  attempts: number;
  status: 'playing' | 'won' | 'lost';
  daily: boolean;
};

export const neighbor = (i: number, d: number, size = 4): number => {
  const x = i % size,
    y = Math.floor(i / size),
    nx = x + [0, 1, 0, -1][d],
    ny = y + [-1, 0, 1, 0][d];
  return nx < 0 || nx >= size || ny < 0 || ny >= size ? -1 : ny * size + nx;
};

/**
 * Builds a @nullbound/core TopologyGraph from either the active board state
 * or its solution configuration so solvability can be verified structurally.
 */
export function buildGardenTopology(g: Garden, useSolution = false): TopologyGraph {
  const dirs = useSolution ? g.solution : g.directions;
  const heights = useSolution ? g.solutionHeights : g.heights;
  const total = g.size * g.size;
  const nodes = new Map<string, TopologyNode>();
  const adjacency = new Map<string, string[]>();
  const edges: TopologyEdge[] = [];

  for (let i = 0; i < total; i++) {
    const id = String(i);
    const gate = g.gates.find(([idx]) => idx === i);
    const key = g.keys.find(([idx]) => idx === i);
    const isPortal = g.portals.some(([a]) => a === i);
    const kind =
      i === g.start
        ? 'ENTRANCE'
        : i === g.end
          ? 'TERMINAL'
          : isPortal || g.lifts.includes(i)
            ? 'CONDUIT'
            : 'CORRIDOR';
    nodes.set(id, {
      id,
      kind,
      depth: Math.floor(i / g.size),
      terminal: i === g.end,
      ...(gate ? { lockId: `gate-${gate[1]}` } : {}),
      properties: {
        x: i % g.size,
        y: Math.floor(i / g.size),
        height: heights[i],
        direction: dirs[i],
        ...(key ? { keyId: key[1] } : {}),
      },
    });

    const portal = g.portals.find(([a]) => a === i);
    const next = portal ? portal[1] : neighbor(i, dirs[i], g.size);
    const canStep =
      next >= 0 && (Boolean(portal) || Math.abs(heights[i] - heights[next]) <= 1);
    if (canStep) {
      const toId = String(next);
      adjacency.set(id, [toId]);
      edges.push({
        fromNodeId: id,
        toNodeId: toId,
        bidirectional: false,
        traversalCost: 1,
        isBreached: false,
      });
    } else {
      adjacency.set(id, []);
    }
  }

  return {
    nodes,
    adjacency,
    edges,
    entryNodeId: String(g.start),
    terminalNodeId: String(g.end),
    directed: true,
  };
}

export function createGarden(
  level: number,
  seed = 6103 + level * 59,
  daily = false,
  prng?: DeterministicPRNG,
): Garden {
  const rng = prng ?? new DeterministicPRNG(seed);
  const pack = Math.floor(level / 8),
    size = pack >= 3 ? 5 : 4,
    total = size * size,
    hasPortal = pack === 1 || pack === 5;
  const path: number[] = [],
    start = rng.nextInt(0, total - 1),
    target = (size === 4 ? 10 : 15) + (level % 4);
  let nodes = 0;
  function walk(i: number): boolean {
    path.push(i);
    if (path.length >= target) return true;
    if (++nodes > 100000) {
      path.pop();
      return false;
    }
    const options = (
      hasPortal && path.length === 5
        ? Array.from({ length: total }, (_, j) => j).filter(
            (j) =>
              Math.abs((j % size) - (i % size)) +
                Math.abs(Math.floor(j / size) - Math.floor(i / size)) >=
              3,
          )
        : [0, 1, 2, 3].map((d) => neighbor(i, d, size))
    )
      .filter((j) => j >= 0 && !path.includes(j))
      .map((j) => ({ j, r: rng.nextFloat() }))
      .sort((a, b) => a.r - b.r);
    for (const { j } of options) if (walk(j)) return true;
    path.pop();
    return false;
  }
  if (!walk(start)) throw new Error('Unable to construct this garden');
  const portals: [number, number][] = hasPortal ? [[path[4], path[5]]] : [];
  const solutionHeights = Array.from({ length: total }, () => rng.nextInt(0, 3));
  solutionHeights[start] = 1;
  for (let k = 1; k < path.length; k++)
    solutionHeights[path[k]] =
      hasPortal && k === 5
        ? rng.nextInt(0, 3)
        : Math.max(0, Math.min(3, solutionHeights[path[k - 1]] + (rng.nextFloat() > 0.5 ? 1 : -1)));
  const solution = Array.from({ length: total }, () => rng.nextInt(0, 3));
  for (let k = 0; k < path.length - 1; k++)
    if (!(hasPortal && k === 4))
      solution[path[k]] = [0, 1, 2, 3].find((d) => neighbor(path[k], d, size) === path[k + 1])!;
  const end = path.at(-1)!,
    locked = solution.map((_, i) => i === end || portals.some(([a]) => a === i));
  const keys: [number, number][] =
      pack === 2 || pack >= 4
        ? [
            [path[2], 1],
            [path[6], 2],
          ]
        : [],
    gates: [number, number][] = keys.length
      ? [
          [path[7], 1],
          [path[path.length - 2], 2],
        ]
      : [];
  const trees = [
    ...new Set(
      (pack === 5
        ? [1, 3, 8, 11, path.length - 2]
        : pack >= 3
          ? [2, 6, 10, path.length - 2]
          : [2, Math.floor(path.length / 2), path.length - 2]
      ).map((k) => path[k]),
    ),
  ];
  const lifts = pack === 3 || pack === 5 ? [path[3], path[8], path[11]] : [];
  const links: [number, number][] = [];
  if (pack >= 4) {
    const candidates = path.slice(1, -1).filter((i) => !locked[i]);
    for (let n = 0; n < 3; n++) links.push([candidates[n], candidates[candidates.length - 1 - n]]);
  }
  const offsets = solution.map((_, i) => (locked[i] ? 0 : rng.nextInt(0, 3)));
  for (const [a, b] of links) offsets[b] = offsets[a];
  const directions = solution.map((d, i) => (d + offsets[i]) % 4),
    heights = [...solutionHeights];
  for (const i of lifts) heights[i] = (heights[i] + rng.nextInt(1, 3)) % 4;
  let cost = 0;
  const counted = new Set<number>();
  for (const i of path.slice(0, -1)) {
    if (locked[i] || counted.has(i)) continue;
    const group = links.find((p) => p.includes(i)) ?? [i];
    group.forEach((j) => counted.add(j));
    cost += (solution[i] - directions[i] + 4) % 4;
  }
  for (const i of lifts) cost += (solutionHeights[i] - heights[i] + 4) % 4;

  const garden: Garden = {
    version: 3,
    level,
    seed,
    size,
    heights,
    solutionHeights,
    directions,
    solution,
    locked,
    start,
    end,
    trees,
    lifts,
    portals,
    keys,
    gates,
    links,
    budget: cost + Math.max(4, 9 - pack),
    moves: 0,
    attempts: 3,
    status: 'playing',
    daily,
  };

  if (!isGraphSolvable(buildGardenTopology(garden, true))) {
    throw new Error('Generated garden topology is not solvable');
  }

  return garden;
}

export function turnGarden(g: Garden, i: number): Garden {
  if (
    g.status !== 'playing' ||
    g.moves >= g.budget ||
    !Number.isInteger(i) ||
    i < 0 ||
    i >= g.directions.length ||
    g.locked[i]
  )
    return g;
  const directions = [...g.directions];
  for (const j of g.links.find((p) => p.includes(i)) ?? [i])
    directions[j] = (directions[j] + 1) % 4;
  return { ...g, directions, moves: g.moves + 1 };
}

export function liftGarden(g: Garden, i: number): Garden {
  if (g.status !== 'playing' || g.moves >= g.budget || !g.lifts.includes(i)) return g;
  const heights = [...g.heights];
  heights[i] = (heights[i] + 1) % 4;
  return { ...g, heights, moves: g.moves + 1 };
}

export function follow(g: Garden) {
  const path = [g.start],
    collected = new Set<number>();
  let at = g.start;
  const result = (reason: string, won = false) => ({
    path,
    reason,
    won,
    collected: [...collected],
  });
  while (at !== g.end) {
    const key = g.keys.find(([i]) => i === at);
    if (key) collected.add(key[1]);
    const portal = g.portals.find(([i]) => i === at);
    const next = portal ? portal[1] : neighbor(at, g.directions[at], g.size);
    if (next < 0) return result('The bridge ends over open sky.');
    if (!portal && Math.abs(g.heights[at] - g.heights[next]) > 1)
      return result('That step is too high. Raise a marked terrace or choose a gentler path.');
    const gate = g.gates.find(([i]) => i === next);
    if (gate && !collected.has(gate[1]))
      return result(`Gate ${gate[1]} is closed. Collect its matching rune first.`);
    if (path.includes(next)) return result('The seed has returned to its own footsteps.');
    path.push(next);
    at = next;
  }
  const won = g.trees.every((i) => path.includes(i));
  return result(
    won ? 'Every tree has woken.' : 'Home is within reach, but a tree is still asleep.',
    won,
  );
}

export function releaseSeed(g: Garden): Garden {
  if (g.status !== 'playing') return g;
  return follow(g).won
    ? { ...g, status: 'won' }
    : { ...g, attempts: g.attempts - 1, status: g.attempts <= 1 ? 'lost' : 'playing' };
}

export function medal(g: Garden) {
  return g.status === 'won'
    ? g.attempts === 3 && g.budget - g.moves >= 4
      ? 3
      : g.attempts >= 2
        ? 2
        : 1
    : 0;
}

export function restoreGarden(value: unknown): Garden | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Garden;
  if (
    v.version !== 3 ||
    !Number.isInteger(v.level) ||
    v.level < 0 ||
    v.level >= GARDENS ||
    !Number.isInteger(v.seed) ||
    !Array.isArray(v.directions) ||
    !v.directions.every((n) => Number.isInteger(n) && n >= 0 && n < 4) ||
    !Array.isArray(v.heights) ||
    !v.heights.every((n) => Number.isInteger(n) && n >= 0 && n < 4) ||
    !Number.isInteger(v.moves) ||
    !Number.isInteger(v.attempts) ||
    v.attempts < 0 ||
    v.attempts > 3 ||
    !['playing', 'won', 'lost'].includes(v.status)
  )
    return null;
  const g = createGarden(v.level, v.seed, v.daily === true);
  if (
    v.directions.length !== g.directions.length ||
    v.heights.length !== g.heights.length ||
    v.moves < 0 ||
    v.moves > g.budget ||
    g.locked.some((l, i) => l && v.directions[i] !== g.solution[i]) ||
    g.heights.some((h, i) => !g.lifts.includes(i) && v.heights[i] !== h) ||
    g.links.some(
      ([a, b]) =>
        (v.directions[a] - g.solution[a] + 4) % 4 !== (v.directions[b] - g.solution[b] + 4) % 4,
    )
  )
    return null;
  g.directions = v.directions;
  g.heights = v.heights;
  g.moves = v.moves;
  g.attempts = v.attempts;
  g.status = v.status;
  return g.status === 'won' && !follow(g).won ? null : g;
}

export function findHintMove(g: Garden): { tile: number; kind: 'turn' | 'lift' } | null {
  if (g.status !== 'playing' || g.moves >= g.budget) return null;
  const route = follow(g);
  const frontier = route.path[route.path.length - 1];
  if (
    frontier !== undefined &&
    frontier !== g.end &&
    !g.locked[frontier] &&
    g.directions[frontier] !== g.solution[frontier]
  ) {
    return { tile: frontier, kind: 'turn' };
  }
  if (frontier !== undefined) {
    const portal = g.portals.find(([i]) => i === frontier);
    const next = portal ? portal[1] : neighbor(frontier, g.directions[frontier], g.size);
    if (
      next >= 0 &&
      g.lifts.includes(next) &&
      g.heights[next] !== g.solutionHeights[next]
    ) {
      return { tile: next, kind: 'lift' };
    }
    if (g.lifts.includes(frontier) && g.heights[frontier] !== g.solutionHeights[frontier]) {
      return { tile: frontier, kind: 'lift' };
    }
  }
  for (let i = 0; i < g.directions.length; i++) {
    if (!g.locked[i] && g.directions[i] !== g.solution[i]) return { tile: i, kind: 'turn' };
  }
  for (const i of g.lifts) {
    if (g.heights[i] !== g.solutionHeights[i]) return { tile: i, kind: 'lift' };
  }
  return null;
}
