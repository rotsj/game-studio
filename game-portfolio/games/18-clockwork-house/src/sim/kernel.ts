import {
  DeterministicPRNG,
  EngineHost,
  computeStateChecksum,
  findShortestPath,
  isGraphSolvable,
  validateTopologyInvariants,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
  type TopologyEdge,
  type TopologyGraph,
  type TopologyNode,
  type ValidationReport,
} from '@nullbound/core';
import {
  act,
  newGame,
  undo,
  validState,
  type Action,
  type Room,
  type State,
} from '../rules';

export const CLOCKWORK_GAME_ID = 'clockwork-house';
export const CLOCKWORK_KERNEL_VERSION = '1';
export const DEFAULT_CLOCKWORK_SEED = 73;

export type ClockworkEntities = {
  readonly run: State | null;
};

export type ClockworkSnapshot = EngineSnapshot<null, ClockworkEntities>;

export type ClockworkAction =
  | EngineAction<'START_RUN', { readonly room: Room; readonly mode: State['mode']; readonly seed: number }>
  | EngineAction<'HYDRATE_RUN', { readonly state: State }>
  | EngineAction<'STEP', { readonly action: Action }>
  | EngineAction<'UNDO', Record<string, never>>;

export function cloneFullState(state: State): State {
  return structuredClone(state);
}

export function pickDailyRoomIndex(seed: number, roomCount: number): number {
  if (roomCount <= 0) return 0;
  const prng = new DeterministicPRNG(seed);
  return prng.nextInt(0, roomCount - 1);
}

export function buildRoomTopology(
  room: Room,
  options: { gateOpen?: boolean; crate?: number; includeLift?: boolean } = {},
): TopologyGraph {
  const { gateOpen = true, crate = -1, includeLift = true } = options;
  const openSet = new Set(room.open);
  const passable = (tile: number) =>
    openSet.has(tile) && tile !== crate && (gateOpen || tile !== room.gate);

  const nodes = new Map<string, TopologyNode>();
  const adjacency = new Map<string, string[]>();
  const edges: TopologyEdge[] = [];

  const startX = room.start % 7;
  const startY = Math.floor((room.start % 63) / 7);
  const startZ = Math.floor(room.start / 63);

  for (const tile of room.open) {
    const x = tile % 7;
    const y = Math.floor((tile % 63) / 7);
    const z = Math.floor(tile / 63);
    const id = String(tile);
    const kind =
      tile === room.start
        ? 'ENTRANCE'
        : tile === room.exit
          ? 'TERMINAL'
          : tile === room.gate
            ? 'BULKHEAD'
            : room.lift >= 0 && (tile === room.lift || tile === room.lift + 63)
              ? 'CONDUIT'
              : 'CORRIDOR';
    nodes.set(id, {
      id,
      kind,
      depth: Math.abs(x - startX) + Math.abs(y - startY) + Math.abs(z - startZ),
      terminal: tile === room.exit,
      properties: {
        x,
        y,
        z,
        isKey: tile === room.key,
        isRelic: tile === room.relic,
        isPlate: tile === room.plate,
        isLever: tile === room.lever,
        isGate: tile === room.gate,
      },
    });
    adjacency.set(id, []);
  }

  const dirs = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ] as const;

  for (const tile of room.open) {
    if (!passable(tile)) continue;
    const fromId = String(tile);
    const x = tile % 7;
    const y = Math.floor((tile % 63) / 7);
    const z = Math.floor(tile / 63);
    const neighbors = adjacency.get(fromId)!;

    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= 7 || ny < 0 || ny >= 9) continue;
      const next = z * 63 + ny * 7 + nx;
      if (!passable(next)) continue;
      const toId = String(next);
      neighbors.push(toId);
      if (tile < next) {
        edges.push({
          fromNodeId: fromId,
          toNodeId: toId,
          bidirectional: true,
          traversalCost: 1,
          isBreached: false,
        });
      }
    }

    if (includeLift && room.lift >= 0 && tile === room.lift && passable(room.lift + 63)) {
      const upperId = String(room.lift + 63);
      neighbors.push(upperId);
      adjacency.get(upperId)!.push(fromId);
      edges.push({
        fromNodeId: fromId,
        toNodeId: upperId,
        bidirectional: true,
        traversalCost: 1,
        isBreached: false,
      });
    }
  }

  return {
    nodes,
    adjacency,
    edges,
    entryNodeId: String(room.start),
    terminalNodeId: String(room.exit),
    directed: false,
  };
}

export function validateRoomTopology(room: Room): {
  solvable: boolean;
  keyReachable: boolean;
  exitReachable: boolean;
  report: ValidationReport;
} {
  const graph = buildRoomTopology(room, { gateOpen: true, includeLift: true });
  const solvable = isGraphSolvable(graph);
  const keyReachable = findShortestPath(graph, String(room.start), String(room.key)).reachable;
  const exitReachable = findShortestPath(graph, String(room.key), String(room.exit)).reachable;
  const report = validateTopologyInvariants(graph, {
    maxBranchingFactor: 5,
    requirePathToTerminal: true,
  });
  return { solvable, keyReachable, exitReachable, report };
}

export const clockworkDefinition: GameDefinition<ClockworkAction, ClockworkSnapshot> = {
  id: CLOCKWORK_GAME_ID,
  version: CLOCKWORK_KERNEL_VERSION,
  defaultSeed: DEFAULT_CLOCKWORK_SEED,
  initialStateFactory: (seed) => ({
    seed,
    tick: 0,
    topology: null,
    flags: {},
    entities: {
      run: null,
    },
  }),
  registerHandlers(kernel) {
    kernel.registerHandler('START_RUN', (state, action) => {
      const { room, mode, seed } = action.payload;
      const run = newGame(room, mode, seed);
      const events: EngineEvent[] = [
        {
          type: 'RUN_STARTED',
          tick: state.tick + 1,
          data: { roomId: run.room.id, mode: run.mode, seed: run.seed },
        },
      ];
      return {
        nextState: {
          ...state,
          seed,
          entities: { run },
        },
        events,
      };
    });

    kernel.registerHandler('HYDRATE_RUN', (state, action) => {
      if (!validState(action.payload.state)) {
        throw new Error('Cannot hydrate invalid Clockwork House state.');
      }
      const run = cloneFullState(action.payload.state);
      return {
        nextState: {
          ...state,
          seed: run.seed,
          entities: { run },
        },
        events: [
          {
            type: 'RUN_HYDRATED',
            tick: state.tick + 1,
            data: { roomId: run.room.id, turn: run.turn, status: run.status },
          },
        ],
      };
    });

    kernel.registerHandler('STEP', (state, action) => {
      const current = state.entities.run;
      if (!current) {
        return { nextState: state, events: [] };
      }
      const nextRun = cloneFullState(current);
      const prevStatus = nextRun.status;
      const prevKey = nextRun.key;
      const prevRelic = nextRun.relic;
      const applied = act(nextRun, action.payload.action, true);
      if (!applied) {
        return { nextState: state, events: [] };
      }
      const nextTick = state.tick + 1;
      const events: EngineEvent[] = [
        {
          type: 'BEAT_ADVANCED',
          tick: nextTick,
          data: { action: action.payload.action, turn: nextRun.turn, at: nextRun.at },
        },
      ];
      if (!prevKey && nextRun.key) {
        events.push({ type: 'KEY_COLLECTED', tick: nextTick, data: { at: nextRun.at } });
      }
      if (!prevRelic && nextRun.relic) {
        events.push({ type: 'RELIC_COLLECTED', tick: nextTick, data: { at: nextRun.at } });
      }
      if (prevStatus === 'active' && nextRun.status !== 'active') {
        events.push({
          type: nextRun.status === 'won' ? 'ROOM_ESCAPED' : 'KEEPER_CAPTURED',
          tick: nextTick,
          data: { roomId: nextRun.room.id, turn: nextRun.turn },
        });
      }
      return {
        nextState: {
          ...state,
          entities: { run: nextRun },
        },
        events,
      };
    });

    kernel.registerHandler('UNDO', (state) => {
      const current = state.entities.run;
      if (!current) {
        return { nextState: state, events: [] };
      }
      const nextRun = cloneFullState(current);
      if (!undo(nextRun)) {
        return { nextState: state, events: [] };
      }
      return {
        nextState: {
          ...state,
          entities: { run: nextRun },
        },
        events: [
          {
            type: 'BEAT_REWOUND',
            tick: state.tick + 1,
            data: { turn: nextRun.turn, undos: nextRun.undos },
          },
        ],
      };
    });
  },
};

export function createClockworkHost(seed = DEFAULT_CLOCKWORK_SEED) {
  const host = new EngineHost(clockworkDefinition);
  host.boot(seed);
  return host;
}

export { computeStateChecksum };
