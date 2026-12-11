import {
  DeterministicPRNG,
  findShortestPath,
  isGraphSolvable,
  type TopologyEdge,
  type TopologyGraph,
  type TopologyNode,
} from '@nullbound/core';

export type Hue = 'pink' | 'lime' | 'gold' | 'wild';
export type Kind = 'choir' | 'seal' | 'armor' | 'rescue' | 'ember' | 'boss' | 'switch';
export type Cell = { hue: Hue; kind: Kind; hp?: number };
export type Stage = {
  id: number;
  family: Kind;
  limit: number;
  goal: number;
  cells: (Cell | null)[];
  title: string;
};
export const W = 6,
  H = 7;
export type Objectives = {
  score: number;
  rescued: number;
  seals: number;
  armor: number;
  embers: number;
  boss: number;
  switches: number;
  pressure: number;
};
export const emptyObjectives = (): Objectives => ({
  score: 0,
  rescued: 0,
  seals: 0,
  armor: 0,
  embers: 0,
  boss: 0,
  switches: 0,
  pressure: 0,
});
const hues: Hue[] = ['pink', 'lime', 'gold'],
  families: Kind[] = ['seal', 'armor', 'rescue', 'ember', 'boss', 'switch'];
function mix(n: number) {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
}
export const STAGES: Stage[] = Array.from({ length: 72 }, (_, id) => {
  const f = Math.floor(id / 12),
    n = id % 12,
    family = families[f];
  const target = (
    family === 'boss'
      ? [[14, 15, 20, 21, 26, 27][n % 6]]
      : family === 'switch'
        ? [5, 18, 36]
        : family === 'rescue'
          ? [4, 13, 24, 35]
          : family === 'ember'
            ? [3, 11, 18, 24, 33, 40]
            : [2, 10, 19, 29, 38]
  ).map((i) => (family === 'boss' ? i : (i + n * 3) % 42));
  const cells = Array.from({ length: 42 }, (_, i): Cell | null => {
    const r = mix(id * 7919 + i * 313 + 97);
    if (target.includes(i)) {
      const hp =
        family === 'boss'
          ? 3 + Math.floor(n / 4)
          : family === 'seal'
            ? 2 + (n >= 8 ? 1 : 0)
            : family === 'armor'
              ? 2 + (n % 3)
              : undefined;
      return {
        hue: family === 'boss' || family === 'switch' ? 'wild' : hues[r % 3],
        kind: family,
        ...(hp ? { hp } : {}),
      };
    }
    return r % 29 === 0 ? null : { hue: r % 13 === 0 ? 'wild' : hues[r % 3], kind: 'choir' };
  });
  return {
    id,
    family,
    cells,
    limit: [18, 26, 16, 14, 24, 16][f] + Math.floor(n / 4),
    goal:
      family === 'boss'
        ? 3 + Math.floor(n / 4)
        : family === 'switch'
          ? 2 + (n >= 6 ? 1 : 0)
          : family === 'rescue'
            ? 2 + (n % 2)
            : 3 + (n % 2),
    title: `${['Cinder', 'Iron', 'Vesper', 'Furnace', 'Sovereign', 'Final'][f]} Verse ${n + 1}`,
  };
});
export const neighbors = (i: number) =>
  [i - 1, i + 1, i - W, i + W].filter(
    (j) => j >= 0 && j < 42 && (j % W === i % W || Math.floor(j / W) === Math.floor(i / W)),
  );
export function validChain(c: (Cell | null)[], p: number[]) {
  if (
    p.length < 2 ||
    new Set(p).size !== p.length ||
    p.some((i) => !Number.isInteger(i) || i < 0 || i >= 42 || !c[i])
  )
    return false;
  const color = p.map((i) => c[i]!.hue).find((h) => h !== 'wild');
  return p.every(
    (i, n) =>
      (c[i]!.hue === 'wild' || !color || c[i]!.hue === color) &&
      (!n || neighbors(p[n - 1]).includes(i)),
  );
}
export function chainDamage(kind: Kind, length: number, relics: string[]) {
  if ((kind === 'armor' || kind === 'rescue' || kind === 'boss') && length < 3) return 0;
  return (kind === 'seal' || kind === 'armor') && relics.includes('chorister') && length >= 4 ? 2 : 1;
}

export function resolve(
  s: Stage,
  c: (Cell | null)[],
  p: number[],
  relics: string[],
  prng?: DeterministicPRNG,
) {
  const cells = c.map((v) => (v ? { ...v } : null)),
    gain = emptyObjectives();
  if (!validChain(c, p)) return { cells, gain, message: 'Trace adjacent voices of one colour.' };
  for (const i of p) {
    const q = cells[i]!,
      kind = q.kind;
    const damage = chainDamage(kind, p.length, relics);
    if (!damage) continue;
    if (kind === 'boss') gain.boss += Math.min(q.hp ?? 1, damage);
    if (q.hp && q.hp > damage) {
      q.hp -= damage;
      if (kind === 'boss') q.hue = hues[q.hp % 3];
      continue;
    }
    gain.score++;
    if (kind === 'seal') gain.seals++;
    if (kind === 'armor') gain.armor++;
    if (kind === 'rescue') gain.rescued++;
    if (kind === 'ember') gain.embers++;
    if (kind === 'switch') gain.switches++;
    cells[i] = null;
  }
  let hash = s.id + 47;
  for (const [i, q] of cells.entries())
    hash = mix(hash + i + (q ? 17 * (hues.indexOf(q.hue) + 2) + (q.hp ?? 0) * 31 : 0));
  for (const i of p) hash = mix(hash + i * 97);
  let refill = 0;
  for (let x = 0; x < W; x++) {
    const positions = Array.from({ length: H }, (_, y) => (H - 1 - y) * W + x).filter(
        (i) => s.cells[i] !== null,
      ),
      stack = positions.map((i) => cells[i]).filter((q): q is Cell => q !== null);
    for (const [n, i] of positions.entries()) {
      const r = prng ? prng.nextUint32() : mix(hash + ++refill * 137);
      cells[i] = stack[n] ?? { hue: r % 11 === 0 ? 'wild' : hues[r % 3], kind: 'choir' };
    }
  }
  if (s.family === 'ember' && cells.some((q) => q?.kind === 'ember'))
    gain.pressure = (gain.embers ? 1 : 2) - gain.embers * (relics.includes('spark') ? 2 : 1);
  return {
    cells,
    gain,
    message: gain.score
      ? `${gain.score} voices freed. ${p.length >= 3 ? 'A strong harmony.' : 'Build longer chains for armored targets.'}`
      : 'A layer breaks. Keep the target in your next harmony.',
  };
}
export const objectiveKey = (s: Stage): keyof Objectives =>
  s.family === 'seal'
    ? 'seals'
    : s.family === 'armor'
      ? 'armor'
      : s.family === 'rescue'
        ? 'rescued'
        : s.family === 'ember'
          ? 'embers'
          : s.family === 'boss'
            ? 'boss'
            : 'switches';
export const won = (s: Stage, o: Objectives) => o[objectiveKey(s)] >= s.goal;
export const goalText = (s: Stage, o: Objectives) =>
  `${objectiveKey(s).toUpperCase()} ${o[objectiveKey(s)]}/${s.goal}`;
export function seedFromString(seed: string): number {
  let n = 2166136261;
  for (const c of seed) {
    n ^= c.charCodeAt(0);
    n = Math.imul(n, 16777619);
  }
  return n >>> 0 || 1;
}

export function daily(seed: string): number[] {
  const prng = new DeterministicPRNG(seedFromString(seed));
  const picked: number[] = [];
  while (picked.length < 4) {
    const candidate = prng.nextInt(0, STAGES.length - 1);
    if (!picked.includes(candidate)) picked.push(candidate);
  }
  return picked;
}

export function buildBoardTopology(cells: (Cell | null)[]): TopologyGraph {
  const nodes = new Map<string, TopologyNode>();
  const adjacency = new Map<string, string[]>();
  const edges: TopologyEdge[] = [];
  const activeIndices: number[] = [];

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    if (!cell) continue;
    activeIndices.push(i);
    const id = String(i);
    nodes.set(id, {
      id,
      kind: cell.kind === 'choir' ? 'CORRIDOR' : 'TERMINAL',
      depth: Math.floor(i / W),
      properties: { hue: cell.hue, cellKind: cell.kind, hp: cell.hp ?? 1 },
    });
    const adj: string[] = [];
    for (const n of neighbors(i)) {
      if (!cells[n]) continue;
      const nid = String(n);
      adj.push(nid);
      edges.push({
        fromNodeId: id,
        toNodeId: nid,
        bidirectional: true,
        traversalCost: 1,
        isBreached: false,
      });
    }
    adjacency.set(id, adj);
  }

  const entryNodeId = activeIndices.length ? String(activeIndices[0]) : '0';
  const terminalNodeId = activeIndices.length
    ? String(activeIndices[activeIndices.length - 1])
    : entryNodeId;

  return {
    nodes,
    adjacency,
    entryNodeId,
    terminalNodeId,
    edges,
    directed: false,
  };
}

export function isBoardTopologySolvable(cells: (Cell | null)[]): boolean {
  const graph = buildBoardTopology(cells);
  if (graph.nodes.size === 0) return false;
  return isGraphSolvable(graph);
}

export function findBoardPath(cells: (Cell | null)[], from: number, to: number) {
  const graph = buildBoardTopology(cells);
  return findShortestPath(graph, String(from), String(to));
}
