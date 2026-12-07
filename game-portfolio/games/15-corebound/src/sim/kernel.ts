import {
  EngineHost,
  computeStateChecksum,
  findShortestPath,
  isGraphSolvable,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
  type TopologyEdge,
  type TopologyGraph,
  type TopologyNode,
} from '@nullbound/core';
import {
  SECTORS,
  TOOLS,
  type LayoutBlock,
  type SectorSpec,
  type ToolId,
  sectorFor,
} from '../content';

export type Mode = 'campaign' | 'endless' | 'daily';
export type BlockState = LayoutBlock & { alive: boolean; slow: number; hits: number };
export type BallState = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  alive: boolean;
  hits: number;
  pierce: boolean;
  phase: boolean;
  recalled: boolean;
  born: number;
};

export type GameState = {
  version: 1;
  mode: Mode;
  seed: number;
  sector: number;
  unlocked: number;
  bestShots: number[];
  spec: SectorSpec;
  blocks: BlockState[];
  balls: BallState[];
  crystals: number;
  bank: number;
  volley: number;
  volleyMax: number;
  tool: ToolId;
  owned: ToolId[];
  upgrades: Record<ToolId, number>;
  status: 'aim' | 'flight' | 'won' | 'lost' | 'draft';
  ticks: number;
  shots: number;
  destroyed: number;
  coreBroken: boolean;
  log: string[];
  dailyScore: number;
  nextId: number;
  recallUsed: boolean;
  echoCount: number;
  /** The current destruction chain, reset by every released volley. */
  combo: number;
  bestCombo: number;
  /** Crystal yield from the most recently destroyed block, including its chain bonus. */
  lastGain: number;
  /** Banked on a clear from spare volleys and the best chain. */
  stageBonus: number;
  /** An explicitly armed release costs one extra volley when one is available. */
  overdrive: boolean;
  /** A visible, authored world condition for the current sector. */
  stageModifier: 'quiet' | 'fracture' | 'pressure';
};

export type ProgressTransfer = Pick<
  GameState,
  'unlocked' | 'bestShots' | 'bank' | 'owned' | 'upgrades' | 'tool'
>;

export type PhysicsObservation = {
  ticks: number;
  blocks: BlockState[];
  balls: BallState[];
  status: GameState['status'];
  destroyed: number;
  coreBroken: boolean;
  crystals: number;
  bank: number;
  dailyScore: number;
  combo: number;
  bestCombo: number;
  lastGain: number;
  stageBonus: number;
  echoCount: number;
  unlocked: number;
  bestShots: number[];
  log: string[];
};

export type CoreboundAction =
  | EngineAction<'START', { mode: Mode; sector: number; progress?: ProgressTransfer }>
  | EngineAction<'HYDRATE', { game: GameState }>
  | EngineAction<'LAUNCH', { angle: number; power: number; overdrive?: boolean; balls: BallState[] }>
  | EngineAction<'STEP', { observation: PhysicsObservation }>
  | EngineAction<'RECALL', Record<string, never>>
  | EngineAction<'SELECT_TOOL', { id: ToolId }>
  | EngineAction<'BUY_TOOL', { id: ToolId }>
  | EngineAction<'UPGRADE_TOOL', { id: ToolId }>
  | EngineAction<'DRAFT_TOOL', { id: ToolId }>
  | EngineAction<'NEXT_SECTOR', Record<string, never>>;

export type CoreboundSnapshot = EngineSnapshot<null, { readonly game: GameState }> & {
  readonly flags: { readonly rngState: number };
};

export const SUPPORT_ROOT_ID = '__ceiling_anchor__';

const finite = (n: unknown, min = -1e6, max = 1e6): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;

const note = (g: GameState, text: string) => {
  g.log = [text, ...g.log].slice(0, 5);
};

const tool = (g: GameState, id: ToolId) => id === 'drill' || g.tool === id;

export const modifierFor = (sector: number): GameState['stageModifier'] =>
  ['quiet', 'fracture', 'pressure'][
    Math.floor(Math.max(0, sector) / 8) % 3
  ] as GameState['stageModifier'];

export const stageModifier = (g: Pick<GameState, 'stageModifier'>) => g.stageModifier;

/** The next break in a chain pays this many times its base crystal value. */
export const comboMultiplier = (combo: number) => 1 + Math.floor(Math.max(0, combo - 1) / 3) * 0.25;

/** Makes old v1 saves usable without throwing away a player's campaign. */
export function hydrateDepth(g: GameState): GameState {
  g.combo = Number.isInteger(g.combo) && g.combo >= 0 ? g.combo : 0;
  g.bestCombo = Number.isInteger(g.bestCombo) && g.bestCombo >= 0 ? g.bestCombo : g.combo;
  g.lastGain = finite(g.lastGain, 0, 9999) ? g.lastGain : 0;
  g.stageBonus = finite(g.stageBonus, 0, 9999) ? g.stageBonus : 0;
  g.overdrive = typeof g.overdrive === 'boolean' ? g.overdrive : false;
  g.stageModifier = ['quiet', 'fracture', 'pressure'].includes(g.stageModifier)
    ? g.stageModifier
    : modifierFor(g.sector);
  return g;
}

export function createInitialGameState(
  seed = 101,
  mode: Mode = 'campaign',
  sector = 0,
): GameState {
  const actual = mode === 'daily' ? Math.floor(seed) : seed;
  const spec =
    mode === 'campaign'
      ? SECTORS[Math.max(0, Math.min(63, sector))]
      : sectorFor(Math.max(0, sector), actual);
  return {
    version: 1,
    mode,
    seed: actual,
    sector,
    unlocked: 0,
    bestShots: Array(64).fill(0),
    spec,
    blocks: spec.blocks.map((b) => ({ ...b, alive: true, slow: 0, hits: 0 })),
    balls: [],
    crystals: 0,
    bank: 0,
    volley: spec.volley,
    volleyMax: spec.volley,
    tool: 'drill',
    owned: ['drill'],
    upgrades: {
      drill: 0,
      prism: 0,
      scatter: 0,
      bore: 0,
      magnet: 0,
      phase: 0,
      echo: 0,
      fuse: 0,
      tether: 0,
      rime: 0,
      recycler: 0,
      comet: 0,
    },
    status: 'aim',
    ticks: 0,
    shots: 0,
    destroyed: 0,
    coreBroken: false,
    log: ['Drag from the launch cradle. The line is a suggestion, not a guarantee.'],
    dailyScore: 0,
    nextId: 1,
    recallUsed: false,
    echoCount: 0,
    combo: 0,
    bestCombo: 0,
    lastGain: 0,
    stageBonus: 0,
    overdrive: false,
    stageModifier: modifierFor(sector),
  };
}

export function validGame(v: unknown): v is GameState {
  if (!v || typeof v !== 'object') return false;
  const g = v as GameState;
  const validBlock = (block: BlockState) =>
    typeof block.id === 'string' &&
    ['ore', 'armor', 'anchor', 'glass', 'splitter', 'volatile', 'gravity'].includes(block.kind) &&
    [block.x, block.y, block.hp, block.crystal, block.slow, block.hits].every((n) => finite(n)) &&
    typeof block.alive === 'boolean';
  const validBall = (ball: BallState) =>
    [
      ball.id,
      ball.x,
      ball.y,
      ball.vx,
      ball.vy,
      ball.radius,
      ball.damage,
      ball.hits,
      ball.born,
    ].every((n) => finite(n)) && typeof ball.alive === 'boolean';
  return (
    g.version === 1 &&
    Number.isInteger(g.unlocked) &&
    g.unlocked >= 0 &&
    g.unlocked < 64 &&
    Array.isArray(g.bestShots) &&
    g.bestShots.length === 64 &&
    g.bestShots.every((n) => Number.isInteger(n) && n >= 0 && n < 1000) &&
    ['campaign', 'endless', 'daily'].includes(g.mode) &&
    Number.isInteger(g.seed) &&
    Number.isInteger(g.sector) &&
    g.sector >= 0 &&
    g.sector < 10000 &&
    ['aim', 'flight', 'won', 'lost', 'draft'].includes(g.status) &&
    Array.isArray(g.blocks) &&
    g.blocks.length <= 160 &&
    g.blocks.every(validBlock) &&
    Array.isArray(g.balls) &&
    g.balls.length <= 16 &&
    g.balls.every(validBall) &&
    Array.isArray(g.owned) &&
    g.owned.every((id) => TOOLS.some((t) => t.id === id)) &&
    TOOLS.some((t) => t.id === g.tool) &&
    g.owned.includes(g.tool) &&
    typeof g.upgrades === 'object' &&
    g.upgrades !== null &&
    TOOLS.every((t) => {
      const rank = g.upgrades[t.id];
      return Number.isInteger(rank) && rank >= 0 && rank <= 3;
    }) &&
    finite(g.bank) &&
    finite(g.crystals) &&
    finite(g.volley, 0, 50) &&
    finite(g.volleyMax, 1, 50) &&
    (g.combo === undefined || (Number.isInteger(g.combo) && g.combo >= 0 && g.combo < 1000)) &&
    (g.bestCombo === undefined ||
      (Number.isInteger(g.bestCombo) && g.bestCombo >= 0 && g.bestCombo < 1000)) &&
    (g.lastGain === undefined || finite(g.lastGain, 0, 9999)) &&
    (g.stageBonus === undefined || finite(g.stageBonus, 0, 9999)) &&
    (g.overdrive === undefined || typeof g.overdrive === 'boolean') &&
    (g.stageModifier === undefined || ['quiet', 'fracture', 'pressure'].includes(g.stageModifier))
  );
}

/**
 * Models the physical shelf support network as a @nullbound/core TopologyGraph.
 * Anchor blocks and top-row blocks (y < 125) connect to SUPPORT_ROOT_ID;
 * adjacent blocks within (36px horizontal, 64px vertical) share a support edge.
 */
export function buildSupportTopology(
  blocks: readonly BlockState[],
  targetId = SUPPORT_ROOT_ID,
  includeEdges = true,
): TopologyGraph {
  const alive = blocks.filter((b) => b.alive);
  const nodes = new Map<string, TopologyNode>();
  const adjacency = new Map<string, string[]>();
  const edges: TopologyEdge[] | undefined = includeEdges ? [] : undefined;

  nodes.set(SUPPORT_ROOT_ID, {
    id: SUPPORT_ROOT_ID,
    kind: 'ENTRANCE',
    depth: 0,
    properties: {},
  });
  adjacency.set(SUPPORT_ROOT_ID, []);

  for (const b of alive) {
    const anchored = b.kind === 'anchor' || b.y < 125;
    nodes.set(b.id, {
      id: b.id,
      kind: anchored ? 'BULKHEAD' : 'CORRIDOR',
      depth: Math.max(1, Math.round(b.y / 54)),
      terminal: b.id === targetId,
      properties: includeEdges ? { x: b.x, y: b.y, kind: b.kind, core: Boolean(b.core) } : {},
    });
    adjacency.set(b.id, []);
    if (anchored) {
      adjacency.get(SUPPORT_ROOT_ID)!.push(b.id);
      adjacency.get(b.id)!.push(SUPPORT_ROOT_ID);
      edges?.push({
        fromNodeId: SUPPORT_ROOT_ID,
        toNodeId: b.id,
        bidirectional: true,
        traversalCost: 1,
        isBreached: false,
      });
    }
  }

  for (let i = 0; i < alive.length; i++) {
    const a = alive[i];
    for (let j = i + 1; j < alive.length; j++) {
      const b = alive[j];
      // Authored shelves are laid out 54px apart with up to 8px jitter; a 64px vertical link keeps
      // adjacent rows supported while still requiring a column-aligned route.
      if (Math.abs(a.x - b.x) <= 36 && Math.abs(a.y - b.y) <= 64) {
        adjacency.get(a.id)!.push(b.id);
        adjacency.get(b.id)!.push(a.id);
        edges?.push({
          fromNodeId: a.id,
          toNodeId: b.id,
          bidirectional: true,
          traversalCost: 1,
          isBreached: false,
        });
      }
    }
  }

  return {
    nodes,
    adjacency,
    entryNodeId: SUPPORT_ROOT_ID,
    terminalNodeId: targetId,
    edges,
    directed: false,
  };
}

export function isBlockSupported(blocks: readonly BlockState[], blockId: string): boolean {
  const graph = buildSupportTopology(blocks, blockId);
  if (!graph.nodes.has(blockId)) return false;
  return isGraphSolvable(graph) && findShortestPath(graph, SUPPORT_ROOT_ID, blockId).reachable;
}

export function findUnsupportedBlockIds(blocks: readonly BlockState[]): string[] {
  const alive = blocks.filter((b) => b.alive);
  if (alive.length === 0) return [];
  const graph = buildSupportTopology(alive, SUPPORT_ROOT_ID, false);
  const visited = new Set<string>([graph.entryNodeId]);
  const queue: string[] = [graph.entryNodeId];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const next of graph.adjacency.get(cur) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  const unsupported: string[] = [];
  for (const b of alive) {
    if (b.kind === 'anchor' || b.core) continue;
    if (!visited.has(b.id)) {
      unsupported.push(b.id);
    }
  }
  return unsupported;
}

function applyProgress(target: GameState, progress?: ProgressTransfer) {
  if (!progress) return;
  target.unlocked = progress.unlocked;
  target.bestShots = [...progress.bestShots];
  target.bank = progress.bank;
  target.owned = [...progress.owned];
  target.upgrades = { ...progress.upgrades };
  target.tool = target.owned.includes(progress.tool) ? progress.tool : 'drill';
}

export const coreboundDefinition: GameDefinition<CoreboundAction, CoreboundSnapshot> = {
  id: 'corebound',
  version: '1',
  defaultSeed: 101,
  initialStateFactory: (seed, prng) => ({
    seed,
    tick: 0,
    topology: null,
    flags: { rngState: prng.getState() },
    entities: { game: createInitialGameState(seed, 'campaign', 0) },
  }),
  registerHandlers(kernel) {
    kernel.registerHandler('START', (state, action, prng) => {
      const fresh = createInitialGameState(
        state.seed,
        action.payload.mode,
        action.payload.sector,
      );
      applyProgress(fresh, action.payload.progress);
      return {
        nextState: {
          ...state,
          flags: { rngState: prng.getState() },
          entities: { game: fresh },
        },
        events: [
          {
            type: 'SECTOR_STARTED',
            data: { mode: fresh.mode, sector: fresh.sector },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('HYDRATE', (state, action, prng) => {
      if (!validGame(action.payload.game)) {
        throw new Error('Invalid saved Corebound state.');
      }
      const hydrated = hydrateDepth(structuredClone(action.payload.game));
      return {
        nextState: {
          ...state,
          flags: { rngState: prng.getState() },
          entities: { game: hydrated },
        },
        events: [{ type: 'SAVE_HYDRATED', data: { sector: hydrated.sector }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('LAUNCH', (state, action, prng) => {
      const game = hydrateDepth(structuredClone(state.entities.game));
      if (game.status !== 'aim' || game.volley <= 0) {
        return { nextState: state, events: [] };
      }
      const overdrive = Boolean(action.payload.overdrive) && game.volley > 1;
      const volleyCost = overdrive ? 2 : 1;
      game.balls = structuredClone(action.payload.balls);
      game.nextId += game.balls.length;
      game.combo = 0;
      game.lastGain = 0;
      game.overdrive = overdrive;
      game.volley -= volleyCost;
      game.shots++;
      game.status = 'flight';
      note(
        game,
        overdrive
          ? 'Overdrive burns a second volley. Make the chain pay for it.'
          : 'Cores released. Watch the support lines, not just the bright blocks.',
      );
      return {
        nextState: {
          ...state,
          flags: { rngState: prng.getState() },
          entities: { game },
        },
        events: [
          {
            type: 'VOLLEY_LAUNCHED',
            data: {
              angle: action.payload.angle,
              power: action.payload.power,
              overdrive,
              ballCount: game.balls.length,
            },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('STEP', (state, action, prng) => {
      const prev = state.entities.game;
      const game = hydrateDepth(structuredClone(prev));
      const obs = action.payload.observation;
      game.ticks = obs.ticks;
      game.blocks = structuredClone(obs.blocks);
      game.balls = structuredClone(obs.balls);
      game.status = obs.status;
      game.destroyed = obs.destroyed;
      game.coreBroken = obs.coreBroken;
      game.crystals = obs.crystals;
      game.bank = obs.bank;
      game.dailyScore = obs.dailyScore;
      game.combo = obs.combo;
      game.bestCombo = obs.bestCombo;
      game.lastGain = obs.lastGain;
      game.stageBonus = obs.stageBonus;
      game.echoCount = obs.echoCount;
      game.unlocked = obs.unlocked;
      game.bestShots = [...obs.bestShots];
      game.log = [...obs.log];

      const events: EngineEvent[] = [];
      const nextTick = state.tick + 1;
      if (game.destroyed > prev.destroyed) {
        events.push({
          type: 'BLOCKS_DESTROYED',
          data: { delta: game.destroyed - prev.destroyed, total: game.destroyed },
          tick: nextTick,
        });
      }
      if (game.coreBroken && !prev.coreBroken) {
        events.push({ type: 'CORE_BROKEN', data: { sector: game.sector }, tick: nextTick });
      }
      if (game.status !== prev.status) {
        if (game.status === 'won') {
          events.push({
            type: 'SECTOR_WON',
            data: { sector: game.sector, shots: game.shots, bonus: game.stageBonus },
            tick: nextTick,
          });
        } else if (game.status === 'lost') {
          events.push({ type: 'SECTOR_LOST', data: { sector: game.sector }, tick: nextTick });
        } else if (game.status === 'aim') {
          events.push({ type: 'VOLLEY_RETURNED', data: { volley: game.volley }, tick: nextTick });
        }
      }

      return {
        nextState: {
          ...state,
          flags: { rngState: prng.getState() },
          entities: { game },
        },
        events,
      };
    });

    kernel.registerHandler('RECALL', (state, _action, prng) => {
      const game = hydrateDepth(structuredClone(state.entities.game));
      if (game.status !== 'flight' || !tool(game, 'tether') || game.recallUsed) {
        return { nextState: state, events: [] };
      }
      let returned = 0;
      for (const ball of game.balls) {
        if (ball.alive) {
          ball.alive = false;
          ball.recalled = true;
          returned++;
        }
      }
      if (!returned) {
        return { nextState: state, events: [] };
      }
      game.recallUsed = true;
      game.volley = Math.min(game.volleyMax, game.volley + 1);
      game.status = 'aim';
      note(game, 'Tether reels in the stalled cores. One emergency volley is restored.');
      return {
        nextState: {
          ...state,
          flags: { rngState: prng.getState() },
          entities: { game },
        },
        events: [{ type: 'VOLLEY_RECALLED', data: { returned }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('SELECT_TOOL', (state, action, prng) => {
      const game = structuredClone(state.entities.game);
      if (!game.owned.includes(action.payload.id)) {
        return { nextState: state, events: [] };
      }
      game.tool = action.payload.id;
      return {
        nextState: { ...state, flags: { rngState: prng.getState() }, entities: { game } },
        events: [{ type: 'TOOL_SELECTED', data: { id: game.tool }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('BUY_TOOL', (state, action, prng) => {
      const game = structuredClone(state.entities.game);
      const t = TOOLS.find((x) => x.id === action.payload.id);
      if (!t || game.owned.includes(t.id) || game.unlocked < t.unlock || game.bank < t.cost) {
        return { nextState: state, events: [] };
      }
      game.bank -= t.cost;
      game.owned.push(t.id);
      return {
        nextState: { ...state, flags: { rngState: prng.getState() }, entities: { game } },
        events: [{ type: 'TOOL_BOUGHT', data: { id: t.id, cost: t.cost }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('UPGRADE_TOOL', (state, action, prng) => {
      const game = structuredClone(state.entities.game);
      const id = action.payload.id;
      if (!game.owned.includes(id) || game.upgrades[id] >= 3) {
        return { nextState: state, events: [] };
      }
      const cost = 8 + game.upgrades[id] * 7;
      if (game.bank < cost) {
        return { nextState: state, events: [] };
      }
      game.bank -= cost;
      game.upgrades[id]++;
      return {
        nextState: { ...state, flags: { rngState: prng.getState() }, entities: { game } },
        events: [
          {
            type: 'TOOL_UPGRADED',
            data: { id, rank: game.upgrades[id], cost },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('DRAFT_TOOL', (state, action, prng) => {
      const game = structuredClone(state.entities.game);
      if (game.status !== 'won' || !game.owned.includes(action.payload.id)) {
        return { nextState: state, events: [] };
      }
      game.tool = action.payload.id;
      return {
        nextState: { ...state, flags: { rngState: prng.getState() }, entities: { game } },
        events: [{ type: 'TOOL_DRAFTED', data: { id: game.tool }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('NEXT_SECTOR', (state, _action, prng) => {
      const prev = state.entities.game;
      if (prev.status !== 'won') {
        return { nextState: state, events: [] };
      }
      const next = prev.sector + 1;
      if (prev.mode === 'campaign' && next >= 64) {
        return { nextState: state, events: [] };
      }
      const fresh = createInitialGameState(prev.seed, prev.mode, next);
      applyProgress(fresh, {
        unlocked: prev.unlocked,
        bestShots: prev.bestShots,
        bank: prev.bank,
        owned: prev.owned,
        upgrades: prev.upgrades,
        tool: prev.tool,
      });
      return {
        nextState: { ...state, flags: { rngState: prng.getState() }, entities: { game: fresh } },
        events: [{ type: 'SECTOR_ADVANCED', data: { sector: fresh.sector }, tick: state.tick + 1 }],
      };
    });
  },
};

export function createCoreboundHost(seed = 101) {
  const host = new EngineHost(coreboundDefinition);
  host.boot(seed);
  return host;
}

export { computeStateChecksum };
