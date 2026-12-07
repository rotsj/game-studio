import {
  DeterministicPRNG,
  findShortestPath,
  isGraphSolvable,
  validateTopologyInvariants,
  type PathResult,
  type TopologyEdge,
  type TopologyGraph,
  type TopologyNode,
  type ValidationReport,
} from '@nullbound/core';

export type Family = 'crossing' | 'order' | 'bridge' | 'depot' | 'branch' | 'turns';
export type Node = { id: string; label: string; kind: string; x: number; y: number };
export type Edge = { from: string; to: string; lever?: number; value?: number; cost?: number };
export type Stage = {
  id: number;
  family: Family;
  title: string;
  nodes: Node[];
  edges: Edge[];
  limit: number;
  note: string;
  traffic: string[];
  required: string[];
  levers: number;
  bridgeRequired: boolean;
  bridgeWindow: number;
  ordered: boolean;
  /** Optional stops award points when a route has enough slack to visit them. */
  bonusStops: string[];
};
const families: Family[] = ['crossing', 'order', 'bridge', 'depot', 'branch', 'turns'];
const familyNames = [
  'Flower Freight',
  'Pennant Parade',
  'Canal Watch',
  'Seed Deliveries',
  'One-way Gardens',
  'Last Light',
];
const labels: Record<string, string> = {
  start: 'START',
  j0: 'A',
  j1: 'B',
  j2: 'C',
  j3: 'D',
  seed: 'SEEDS',
  red: 'RED',
  bell: 'BELL',
  cream: 'CREAM',
  loop: 'RETURN',
  stamp: 'STAMP',
  cross: 'CROSS',
  bridge: 'BRIDGE',
  depot: 'DEPOT',
  express: 'EXPRESS',
  goal: 'BLOOM',
};
const requiredByFamily = [
  ['crossing'],
  ['red', 'cream'],
  ['bell', 'bridge'],
  ['seed', 'depot'],
  ['stamp'],
  ['red', 'cream'],
];
function make(id: number): Stage {
  const f = Math.floor(id / 8),
    n = id % 8,
    family = families[f];
  const coords: Record<string, [number, number]> = {
    start: [160, 301],
    j0: [160, 250],
    seed: [70, 250],
    red: [250, 250],
    j1: [160, 190],
    bell: [70, 190],
    cream: [250, 190],
    j2: [160, 125],
    loop: [20, 125],
    stamp: [20, 210],
    cross: [250, 125],
    bridge: [250, 70],
    j3: [160, 65],
    depot: [70, 65],
    express: [160, 20],
    goal: [300, 20],
  };
  const nodes: Node[] = Object.entries(coords).map(([key, [x, y]]) => ({
    id: key,
    label: labels[key],
    kind: key.startsWith('j')
      ? 'junction'
      : key === 'cross'
        ? 'crossing'
        : key === 'loop' || key === 'express'
          ? 'track'
          : key,
    x: n % 2 ? 320 - x : x,
    y,
  }));
  const edges: Edge[] = [];
  const link = (from: string, to: string, cost = 1) => edges.push({ from, to, cost });
  const fork = (from: string, first: string, second: string, lever: number) => {
    const flip = (Math.imul(id + 5, lever * 17 + 13) >>> 2) & 1;
    edges.push(
      { from, to: first, lever, value: flip },
      { from, to: second, lever, value: 1 - flip },
    );
  };
  link('start', 'j0');
  fork('j0', 'seed', 'red', 0);
  link('seed', 'j1');
  let prev = 'red';
  for (let k = 0; k < n % 3; k++) {
    const key = 'view' + k;
    nodes.push({ id: key, label: 'SCENIC', kind: 'track', x: n % 2 ? 10 : 310, y: 220 - k * 35 });
    link(prev, key);
    prev = key;
  }
  link(prev, 'j1');
  fork('j1', 'bell', 'cream', 1);
  link('bell', 'j2');
  link('cream', 'j2');
  fork('j2', 'loop', 'cross', 2);
  link('loop', 'stamp');
  link('stamp', 'j0', n === 5 ? 2 : 1);
  link('cross', 'bridge');
  link('bridge', 'j3');
  fork('j3', 'depot', 'express', 3);
  link('depot', 'goal');
  link('express', 'goal', n === 3 ? 2 : 1);
  const required = [...requiredByFamily[f]];
  if (n === 1) required.push('red');
  if (n === 2) required.push('cream');
  if (n === 3) required.push('seed', 'depot');
  if (n === 4) required.push('red', 'cream');
  if (n === 5) required.push('bell', 'bridge');
  if (n === 6) required.push('stamp', 'red');
  if (n === 7) required.push('seed', 'depot', 'red', 'cream', 'stamp', 'bell', 'bridge');
  // The final set combines load/unload, ordered platforms, return routing and a timed bridge.
  const bridgeRequired = family === 'bridge' || n >= 5,
    ordered = family === 'order' || n >= 4;
  if (bridgeRequired) required.push('bell', 'bridge');
  if (ordered && required.includes('cream')) required.push('red');
  const traffic = Array(4 + (id % 3)).fill('') as string[];
  if (family === 'crossing' || n >= 3) {
    traffic[(id + 2) % traffic.length] = 'cross';
    if (n >= 6) traffic[(id + 3) % traffic.length] = 'cross';
  }
  const requiredStops = [...new Set(required)];
  // A detour is never mandatory for a timetable.  It is a tempting score line
  // for dispatchers who can afford the extra routing, not another checklist.
  const bonusStops = ['seed', 'red', 'bell', 'cream', 'stamp'].filter(
    (kind, index) => !requiredStops.includes(kind) && (id + index) % 2 === 0,
  );
  return {
    id,
    family,
    title: `${familyNames[f]} ${n + 1}`,
    nodes,
    edges,
    limit: family === 'turns' ? 18 + n * 2 : 23 + n * 3,
    note: `${[...new Set(required)].map((x) => x.toUpperCase()).join(' → ')}. ${bridgeRequired ? 'BELL opens BRIDGE for 5 beats. ' : ''}${ordered ? 'RED before CREAM. ' : ''}Check crossing traffic before dispatch.`,
    traffic,
    required: requiredStops,
    levers: 4,
    bridgeRequired,
    bridgeWindow: 5,
    ordered,
    bonusStops,
  };
}
export const STAGES = Array.from({ length: 48 }, (_, id) => make(id));
export const stage = (id: number) => STAGES[id];
export type Board = {
  levers: number[];
  moves: number;
  node: string;
  cargo: boolean;
  bell: boolean;
  bellUntil: number;
  arrivals: string[];
  visits: string[];
  train: number;
  history: string[];
  /** The current consecutive, non-repeating dispatch chain. */
  combo: number;
  peakCombo: number;
  /** Run score.  This is deliberately board state so retrying cannot farm it. */
  score: number;
  /** Detour and leftover-beat awards included in score. */
  bonus: number;
  /** Station ids already paid out as optional stops. */
  bonusStops: string[];
  failure?: string;
  won: boolean;
};
export const freshBoard = (s: Stage = STAGES[0]): Board => ({
  levers: Array(s.levers).fill(0),
  moves: 0,
  node: 'start',
  cargo: false,
  bell: false,
  bellUntil: 0,
  arrivals: [],
  visits: [],
  train: 0,
  history: ['start'],
  combo: 0,
  peakCombo: 0,
  score: 0,
  bonus: 0,
  bonusStops: [],
  won: false,
});
export type Action = { kind: 'toggle' | 'dispatch' | 'wait'; lever?: number };
export type Result = { board: Board; win: boolean; loss: boolean; message: string };
/** Read older saved boards safely while giving every new mechanic a stable base. */
const normalizeBoard = (b: Board): Board => ({
  ...b,
  combo: Number.isSafeInteger(b.combo) && b.combo >= 0 ? b.combo : 0,
  peakCombo: Number.isSafeInteger(b.peakCombo) && b.peakCombo >= 0 ? b.peakCombo : 0,
  score: Number.isSafeInteger(b.score) && b.score >= 0 ? b.score : 0,
  bonus: Number.isSafeInteger(b.bonus) && b.bonus >= 0 ? b.bonus : 0,
  bonusStops: Array.isArray(b.bonusStops) ? [...b.bonusStops] : [],
});
export function legalActions(s: Stage, b: Board): Action[] {
  if (b.failure || b.won) return [];
  return [
    { kind: 'dispatch' },
    { kind: 'wait' },
    ...s.edges
      .filter((e) => e.from === b.node && e.lever !== undefined)
      .slice(0, 1)
      .map((e) => ({ kind: 'toggle' as const, lever: e.lever })),
  ];
}
export function apply(s: Stage, b: Board, a: Action): Result {
  b = normalizeBoard(b);
  if (b.failure || b.won)
    return { board: b, win: b.won, loss: !!b.failure, message: b.failure ?? 'Timetable kept.' };
  if (
    !legalActions(s, b).some(
      (x) => x.kind === a.kind && (a.kind !== 'toggle' || x.lever === a.lever),
    )
  )
    return {
      board: b,
      win: false,
      loss: false,
      message: 'Switch points only while held at their junction.',
    };
  const board: Board = {
    ...b,
    levers: [...b.levers],
    arrivals: [...b.arrivals],
    visits: [...b.visits],
    history: [...b.history],
    bonusStops: [...b.bonusStops],
  };
  if (a.kind === 'toggle') {
    board.levers[a.lever!] ^= 1;
    return {
      board,
      win: false,
      loss: false,
      message: `Points ${String.fromCharCode(65 + a.lever!)} changed.`,
    };
  }
  const fail = (message: string): Result => {
    board.failure = message;
    return { board, win: false, loss: true, message };
  };
  if (a.kind === 'wait') {
    board.moves++;
    board.history.push('wait');
    board.combo = 0;
    if (board.moves >= s.limit)
      return fail('Last light: the timetable expired. Restart and protect your timetable slack.');
    return { board, win: false, loss: false, message: 'Held for one traffic beat. Chain reset.' };
  }
  const edge = s.edges.find(
    (e) => e.from === board.node && (e.lever === undefined || board.levers[e.lever] === e.value),
  );
  if (!edge) return fail('No outbound rail.');
  const uniqueStation = !board.history.includes(edge.to);
  board.moves += edge.cost ?? 1;
  board.train++;
  board.node = edge.to;
  board.history.push(edge.to);
  if (board.moves > s.limit)
    return fail('Last light: the timetable expired. Restart and protect your timetable slack.');
  const node = s.nodes.find((n) => n.id === edge.to)!;
  if (node.kind === 'crossing' && s.traffic[board.moves % s.traffic.length] === node.id)
    return fail('Freight collision at the crossing. Wait at a signal next time.');
  if (node.kind === 'cream' && s.ordered && !board.arrivals.includes('red'))
    return fail('The ivory platform needs the red service first.');
  if (node.kind === 'seed') board.cargo = true;
  if (node.kind === 'depot') {
    if (!board.cargo) return fail('The depot needs a loaded seed train.');
    board.cargo = false;
  }
  if (node.kind === 'bell') {
    board.bell = true;
    board.bellUntil = board.moves + s.bridgeWindow;
  }
  if (node.kind === 'bridge' && s.bridgeRequired && (!board.bell || board.moves > board.bellUntil))
    return fail('The bridge window closed. Ring the bell on the final approach.');
  if (node.kind === 'red' || node.kind === 'cream')
    if (!board.arrivals.includes(node.kind)) board.arrivals.push(node.kind);
  if (!board.visits.includes(node.kind)) board.visits.push(node.kind);
  if (node.kind === 'goal') {
    const missing = s.required.filter((x) => !board.visits.includes(x));
    if (missing.length)
      return fail(
        `Terminal refused: missing ${missing.join(', ')} — ${missing.length} stop${missing.length === 1 ? '' : 's'} short. Route via them before BLOOM.`,
      );
    if (uniqueStation) {
      board.combo++;
      board.peakCombo = Math.max(board.peakCombo, board.combo);
      board.score += 10 * board.combo;
    } else board.combo = 0;
    const leftoverBonus = Math.max(0, s.limit - board.moves) * 25;
    board.bonus += leftoverBonus;
    board.score += leftoverBonus;
    board.won = true;
    return {
      board,
      win: true,
      loss: false,
      message: `Timetable kept in ${board.moves} beats — ${board.peakCombo} chain, +${leftoverBonus} slack bonus.`,
    };
  }
  if (board.moves >= s.limit)
    return fail('Last light: the timetable expired. Restart and protect your timetable slack.');
  if (uniqueStation) {
    board.combo++;
    board.peakCombo = Math.max(board.peakCombo, board.combo);
    board.score += 10 * board.combo;
  } else board.combo = 0;
  if (s.bonusStops.includes(node.kind) && !board.bonusStops.includes(node.id)) {
    board.bonusStops.push(node.id);
    board.bonus += 30;
    board.score += 30;
  }
  const detour =
    s.bonusStops.includes(node.kind) && board.bonusStops.includes(node.id)
      ? ' +30 route bonus.'
      : '';
  return {
    board,
    win: false,
    loss: false,
    message: `Arrived at ${node.label}. Chain ×${board.combo}.${detour}`,
  };
}
export const dispatch = (s: Stage, b: Board) => apply(s, b, { kind: 'dispatch' });
export function solve(s: Stage, initial = freshBoard(s)): Action[] {
  type Search = { b: Board; prev: number; action?: Action };
  const q: Search[] = [{ b: initial, prev: -1 }],
    seen = new Set<string>();
  let index = 0;
  while (index < q.length && q.length < 250000) {
    const qi = index++,
      entry = q[qi],
      b = entry.b;
    const key = JSON.stringify([
      b.node,
      b.levers,
      b.moves,
      b.cargo,
      b.bellUntil,
      b.arrivals,
      b.visits.slice().sort(),
      b.bonusStops.slice().sort(),
    ]);
    if (seen.has(key)) continue;
    seen.add(key);
    for (const a of legalActions(s, b)) {
      const r = apply(s, b, a);
      if (r.loss) continue;
      const child = q.push({ b: r.board, prev: qi, action: a }) - 1;
      if (r.win) {
        const out: Action[] = [];
        let i = child;
        while (q[i].prev >= 0) {
          out.push(q[i].action!);
          i = q[i].prev;
        }
        return out.reverse();
      }
      q[child].b.history = [];
    }
  }
  return [];
}
export function validBoard(s: Stage, x: unknown): x is Board {
  if (!x || typeof x !== 'object') return false;
  const b = x as Board;
  return (
    Array.isArray(b.levers) &&
    b.levers.length === s.levers &&
    b.levers.every((n) => n === 0 || n === 1) &&
    Number.isSafeInteger(b.moves) &&
    b.moves >= 0 &&
    b.moves <= s.limit + 2 &&
    s.nodes.some((n) => n.id === b.node) &&
    typeof b.cargo === 'boolean' &&
    typeof b.bell === 'boolean' &&
    Number.isSafeInteger(b.bellUntil) &&
    b.bellUntil >= 0 &&
    Array.isArray(b.arrivals) &&
    b.arrivals.every((n) => n === 'red' || n === 'cream') &&
    Array.isArray(b.visits) &&
    b.visits.every((n) => s.nodes.some((x) => x.kind === n)) &&
    Number.isSafeInteger(b.train) &&
    b.train >= 0 &&
    Array.isArray(b.history) &&
    b.history.length <= s.limit + 2 &&
    b.history.every((n) => n === 'wait' || s.nodes.some((x) => x.id === n)) &&
    typeof b.won === 'boolean' &&
    // Fields introduced after v2 saves are optional at the boundary and get
    // normalized on the first action, keeping existing local progress usable.
    (b.combo === undefined || (Number.isSafeInteger(b.combo) && b.combo >= 0 && b.combo <= 100)) &&
    (b.peakCombo === undefined ||
      (Number.isSafeInteger(b.peakCombo) && b.peakCombo >= 0 && b.peakCombo <= 100)) &&
    (b.score === undefined ||
      (Number.isSafeInteger(b.score) && b.score >= 0 && b.score <= 100000)) &&
    (b.bonus === undefined ||
      (Number.isSafeInteger(b.bonus) && b.bonus >= 0 && b.bonus <= 100000)) &&
    (b.bonusStops === undefined ||
      (Array.isArray(b.bonusStops) &&
        b.bonusStops.every((id) => typeof id === 'string' && s.nodes.some((n) => n.id === id)))) &&
    (b.failure === undefined || typeof b.failure === 'string')
  );
}
export function hashDateSeed(date: string): number {
  let x = 2166136261;
  for (const c of date) {
    x ^= c.charCodeAt(0);
    x = Math.imul(x, 16777619) >>> 0;
  }
  return x || 1;
}

export function daily(date: string, prng = new DeterministicPRNG(hashDateSeed(date))): number[] {
  const picked: number[] = [];
  while (picked.length < 4) {
    const candidate = prng.nextInt(0, STAGES.length - 1);
    if (!picked.includes(candidate)) picked.push(candidate);
  }
  return picked;
}

/**
 * Builds a directed `@nullbound/core` TopologyGraph for a stage's rail network.
 */
export function buildStageTopology(s: Stage): TopologyGraph {
  const adj = new Map<string, string[]>();
  for (const node of s.nodes) adj.set(node.id, []);
  for (const edge of s.edges) {
    const list = adj.get(edge.from);
    if (list && !list.includes(edge.to)) list.push(edge.to);
  }

  const depths = new Map<string, number>([['start', 0]]);
  const queue = ['start'];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    const d = depths.get(cur) ?? 0;
    for (const next of adj.get(cur) ?? []) {
      if (!depths.has(next)) {
        depths.set(next, d + 1);
        queue.push(next);
      }
    }
  }

  const nodes = new Map<string, TopologyNode>();
  for (const n of s.nodes) {
    nodes.set(n.id, {
      id: n.id,
      kind: n.kind,
      depth: depths.get(n.id) ?? 0,
      terminal: n.id === 'goal',
      properties: { label: n.label, x: n.x, y: n.y },
    });
  }

  const edges: TopologyEdge[] = s.edges.map((e) => ({
    fromNodeId: e.from,
    toNodeId: e.to,
    bidirectional: false,
    traversalCost: e.cost ?? 1,
    isBreached: false,
  }));

  return {
    nodes,
    adjacency: adj,
    entryNodeId: 'start',
    terminalNodeId: 'goal',
    edges,
    directed: true,
  };
}

export function isStageTopologySolvable(s: Stage): boolean {
  return isGraphSolvable(buildStageTopology(s));
}

export function findStagePath(s: Stage, fromId = 'start', toId = 'goal'): PathResult {
  const graph = buildStageTopology(s);
  return findShortestPath(graph, fromId, toId, (from, to) => {
    const edge = s.edges.find((e) => e.from === from && e.to === to);
    return edge?.cost ?? 1;
  });
}

export function validateStageTopology(s: Stage): ValidationReport {
  return validateTopologyInvariants(buildStageTopology(s), {
    requirePathToTerminal: true,
    maxBranchingFactor: 2,
  });
}
