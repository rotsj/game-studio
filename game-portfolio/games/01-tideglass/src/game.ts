export const N = 1,
  E = 2,
  S = 4,
  W = 8;
export const CHARTS = 60;
export const districts = [
  {
    name: 'Harbour lines',
    color: '#1672dc',
    rule: 'Seal a route from the blue pump to every red harbour.',
  },
  {
    name: 'Island deliveries',
    color: '#f4b91e',
    rule: 'Supply every numbered island as well as the harbour.',
  },
  {
    name: 'One-way water',
    color: '#04a88a',
    rule: 'Arrow valves carry water in one direction. Their inlet must face the pump.',
  },
  {
    name: 'Split the supply',
    color: '#ee4253',
    rule: 'Junctions divide the tide. Every harbour needs water; every branch must be sealed.',
  },
  {
    name: 'Linked machinery',
    color: '#8c51cc',
    rule: 'Matching gear letters turn together. Plan both ends of a linkage.',
  },
  {
    name: 'The whole network',
    color: '#f27726',
    rule: 'Deliveries, one-way valves, junctions and linked gears share one water network.',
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
  version: 3;
};
export function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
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
export function makeChart(level: number, seed = 83471 + level * 97, daily = false): Chart {
  const pack = Math.floor(level / 10),
    rng = random(seed),
    size = pack >= 3 ? 6 : 5,
    total = size * size;
  const edge = Array.from({ length: total }, (_, i) => i).filter(
    (i) => i % size === 0 || i % size === size - 1 || i < size || i >= total - size,
  );
  const source = edge[Math.floor(rng() * edge.length)];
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
    const options = [0, 1, 2, 3].map((d) => ({ d, r: rng() })).sort((a, b) => a.r - b.r);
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
        .map((i) => ({ i, r: rng() }))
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
          const next = choices[Math.floor(rng() * choices.length)];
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
    rotate(rng() > 0.5 ? 5 : 3, Math.floor(rng() * 4)),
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
    locked[i] ? 0 : Math.floor(rng() * 4),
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
  return {
    version: 3,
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
    budget: cost + Math.max(3, 9 - pack),
    used: 0,
    tides: 3,
    status: 'playing',
    daily,
  };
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
  return { ...c, tiles, valves, rotations, used: c.used + 1 };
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
  if (c.status !== 'playing') return c;
  return trace(c).connected
    ? { ...c, status: 'won' }
    : { ...c, tides: c.tides - 1, status: c.tides <= 1 ? 'lost' : 'playing' };
}
export function stars(c: Chart) {
  return c.status !== 'won'
    ? 0
    : c.tides === 3 && c.budget - c.used >= 3
      ? 3
      : c.tides >= 2
        ? 2
        : 1;
}
export function restore(v: unknown): Chart | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Chart;
  if (
    s.version !== 3 ||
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
  return c.status === 'won' && !trace(c).connected ? null : c;
}
