import {
  EngineHost,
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
} from '@nullbound/core';
import type { Stage } from './content';
import {
  buyEquipment,
  buyRank,
  cast,
  choosePower,
  createRun,
  expand,
  freshCareer,
  improve,
  place,
  recycle,
  release,
  reward,
  specialize,
  step,
  toggleEquipment,
  toggleLoadout,
  type Career,
  type Mode,
  type Run,
} from './rules';

export interface DreadkeepTopologyState {
  readonly floors: number;
  readonly entry: number;
  readonly ladder: readonly number[];
  readonly entryNodeId: string;
  readonly terminalNodeId: string;
  readonly solvable: boolean;
  readonly shortestPathLength: number;
}

export interface DreadkeepEntities {
  readonly career: Career;
  readonly run: Run | null;
}

export type DreadkeepSnapshot = EngineSnapshot<DreadkeepTopologyState | null, DreadkeepEntities>;

export type DreadkeepAction =
  | EngineAction<'HYDRATE_STATE', { career: Career; run: Run | null }>
  | EngineAction<'START_RUN', { stageId?: number; mode?: Mode; seed?: number }>
  | EngineAction<'PLACE', { id: string; floor: number; x: number }>
  | EngineAction<'IMPROVE', { uid: number }>
  | EngineAction<'RECYCLE', { uid: number }>
  | EngineAction<'CAST', { id: string; floor: number }>
  | EngineAction<'RELEASE', Record<string, never>>
  | EngineAction<'TICK', { dt?: number }>
  | EngineAction<'REWARD', Record<string, never>>
  | EngineAction<'EXPAND', { chosen?: string }>
  | EngineAction<'CHOOSE_POWER', { id: string }>
  | EngineAction<'WORKSHOP_BUY_RANK', { id: string }>
  | EngineAction<'WORKSHOP_SPECIALIZE', { id: string; branch: 0 | 1 }>
  | EngineAction<'WORKSHOP_BUY_EQUIPMENT', { id: string }>
  | EngineAction<'WORKSHOP_TOGGLE_EQUIPMENT', { id: string }>
  | EngineAction<'WORKSHOP_TOGGLE_LOADOUT', { id: string }>;

const cellId = (floor: number, x: number) => `f${floor}:x${x}`;

/**
 * Models the multi-floor castle corridor and ladder network as a @nullbound/core TopologyGraph.
 * Heroes enter at `stage.entry`, traverse each floor's 6 cells toward the ladder, and climb
 * to the top-floor captive vault (and reverse to escape).
 */
export function buildCastleTopology(stage: Stage): TopologyGraph {
  const nodes = new Map<string, TopologyNode>();
  const adjacency = new Map<string, string[]>();
  const edges: TopologyEdge[] = [];

  const entryX = stage.ladder[stage.entry] === 5 ? 0 : 5;
  const entryNodeId = cellId(stage.entry, entryX);
  const topFloor = stage.floors - 1;
  const terminalNodeId = cellId(topFloor, stage.ladder[topFloor]);

  for (let floor = 0; floor < stage.floors; floor++) {
    for (let x = 0; x <= 5; x++) {
      const id = cellId(floor, x);
      const isEntry = id === entryNodeId;
      const isTerminal = id === terminalNodeId;
      const blocked = stage.blocked.some((b) => b.floor === floor && b.x === x);
      nodes.set(id, {
        id,
        kind: isEntry ? 'ENTRANCE' : isTerminal ? 'VAULT' : 'CORRIDOR',
        depth: floor,
        terminal: isTerminal,
        properties: { floor, x, blocked },
      });
      adjacency.set(id, []);
    }
  }

  const link = (a: string, b: string) => {
    adjacency.get(a)!.push(b);
    adjacency.get(b)!.push(a);
    edges.push({
      fromNodeId: a,
      toNodeId: b,
      bidirectional: true,
      traversalCost: 1,
      isBreached: false,
    });
  };

  for (let floor = 0; floor < stage.floors; floor++) {
    for (let x = 0; x < 5; x++) {
      link(cellId(floor, x), cellId(floor, x + 1));
    }
    if (floor < stage.floors - 1) {
      const ladderX = stage.ladder[floor];
      const nextEntryX = stage.ladder[floor + 1] === 5 ? 0 : 5;
      link(cellId(floor, ladderX), cellId(floor + 1, nextEntryX));
    }
  }

  return {
    nodes,
    adjacency,
    entryNodeId,
    terminalNodeId,
    edges,
    directed: false,
  };
}

export function verifyCastleTopology(stage: Stage) {
  const graph = buildCastleTopology(stage);
  const solvable = isGraphSolvable(graph);
  const pathResult = findShortestPath(graph, graph.entryNodeId, graph.terminalNodeId);
  const report = validateTopologyInvariants(graph, { requirePathToTerminal: true });
  return {
    graph,
    solvable,
    pathResult,
    valid: report.valid,
    violations: report.violations,
  };
}

export function summarizeTopology(stage: Stage | null | undefined): DreadkeepTopologyState | null {
  if (!stage) return null;
  const { graph, solvable, pathResult } = verifyCastleTopology(stage);
  return {
    floors: stage.floors,
    entry: stage.entry,
    ladder: [...stage.ladder],
    entryNodeId: graph.entryNodeId,
    terminalNodeId: graph.terminalNodeId,
    solvable,
    shortestPathLength: pathResult.path.length,
  };
}

export const dreadkeepDefinition: GameDefinition<DreadkeepAction, DreadkeepSnapshot> = {
  id: 'dreadkeep',
  version: '1',
  defaultSeed: 20261130,
  initialStateFactory: (seed) => ({
    seed,
    tick: 0,
    topology: null,
    entities: {
      career: freshCareer(),
      run: null,
    },
    flags: {},
  }),
  registerHandlers(kernel) {
    kernel.registerHandler('HYDRATE_STATE', (state, action) => {
      const career = structuredClone(action.payload.career);
      const run = structuredClone(action.payload.run);
      return {
        nextState: {
          ...state,
          seed: run?.seed ?? state.seed,
          topology: summarizeTopology(run?.stage),
          entities: { career, run },
        },
        events: [{ type: 'HYDRATED', data: { hasRun: run !== null }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('START_RUN', (state, action) => {
      const career = structuredClone(state.entities.career);
      const mode = action.payload.mode ?? 'campaign';
      const stageId = action.payload.stageId ?? 0;
      const seed = action.payload.seed ?? state.seed;
      const run = createRun(career, stageId, mode, seed);
      return {
        nextState: {
          ...state,
          seed,
          topology: summarizeTopology(run.stage),
          entities: { career, run },
        },
        events: [{ type: 'RUN_STARTED', data: { mode, stageId: run.stage.id, seed }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('PLACE', (state, action) => {
      if (!state.entities.run) return { nextState: state, events: [] };
      const entities = structuredClone(state.entities) as { career: Career; run: Run };
      const ok = place(entities.run, action.payload.id, action.payload.floor, action.payload.x);
      return {
        nextState: ok ? { ...state, entities } : state,
        events: ok
          ? [{ type: 'PLACED', data: action.payload, tick: state.tick + 1 }]
          : [],
      };
    });

    kernel.registerHandler('IMPROVE', (state, action) => {
      if (!state.entities.run) return { nextState: state, events: [] };
      const entities = structuredClone(state.entities) as { career: Career; run: Run };
      const ok = improve(entities.run, action.payload.uid);
      return {
        nextState: ok ? { ...state, entities } : state,
        events: ok ? [{ type: 'IMPROVED', data: action.payload, tick: state.tick + 1 }] : [],
      };
    });

    kernel.registerHandler('RECYCLE', (state, action) => {
      if (!state.entities.run) return { nextState: state, events: [] };
      const entities = structuredClone(state.entities) as { career: Career; run: Run };
      const ok = recycle(entities.run, action.payload.uid);
      return {
        nextState: ok ? { ...state, entities } : state,
        events: ok ? [{ type: 'RECYCLED', data: action.payload, tick: state.tick + 1 }] : [],
      };
    });

    kernel.registerHandler('CAST', (state, action) => {
      if (!state.entities.run) return { nextState: state, events: [] };
      const entities = structuredClone(state.entities) as { career: Career; run: Run };
      const ok = cast(entities.run, action.payload.id, action.payload.floor);
      return {
        nextState: ok ? { ...state, entities } : state,
        events: ok ? [{ type: 'CAST', data: action.payload, tick: state.tick + 1 }] : [],
      };
    });

    kernel.registerHandler('RELEASE', (state) => {
      if (!state.entities.run) return { nextState: state, events: [] };
      const entities = structuredClone(state.entities) as { career: Career; run: Run };
      const ok = release(entities.run);
      return {
        nextState: ok ? { ...state, entities } : state,
        events: ok
          ? [{ type: 'WAVE_RELEASED', data: { wave: entities.run.wave }, tick: state.tick + 1 }]
          : [],
      };
    });

    kernel.registerHandler('TICK', (state, action) => {
      if (!state.entities.run || state.entities.run.phase !== 'wave') {
        return { nextState: state, events: [] };
      }
      const entities = structuredClone(state.entities) as { career: Career; run: Run };
      const beforePhase = entities.run.phase;
      const beforeKills = entities.run.stats.kills;
      const beforeCaptive = entities.run.captive;
      step(entities.run, action.payload.dt ?? 0.1);
      const events: EngineEvent[] = [];
      if (entities.run.stats.kills > beforeKills) {
        events.push({
          type: 'HEROES_DEFEATED',
          data: { delta: entities.run.stats.kills - beforeKills },
          tick: state.tick + 1,
        });
      }
      if (entities.run.captive !== beforeCaptive) {
        events.push({
          type: 'CAPTIVE_STATE',
          data: { captive: entities.run.captive },
          tick: state.tick + 1,
        });
      }
      if (entities.run.phase !== beforePhase) {
        events.push({
          type: 'PHASE_CHANGED',
          data: { phase: entities.run.phase },
          tick: state.tick + 1,
        });
      }
      return {
        nextState: { ...state, entities },
        events,
      };
    });

    kernel.registerHandler('REWARD', (state) => {
      if (!state.entities.run) return { nextState: state, events: [] };
      const entities = structuredClone(state.entities) as { career: Career; run: Run };
      const coins = reward(entities.career, entities.run);
      return {
        nextState: { ...state, entities },
        events: [{ type: 'REWARDED', data: { coins }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('EXPAND', (state, action, prng) => {
      if (!state.entities.run) return { nextState: state, events: [] };
      const entities = structuredClone(state.entities) as { career: Career; run: Run };
      const ok = expand(entities.run, action.payload.chosen, prng);
      return {
        nextState: ok
          ? {
              ...state,
              topology: summarizeTopology(entities.run.stage),
              entities,
            }
          : state,
        events: ok
          ? [{ type: 'EXPANDED', data: { round: entities.run.round, phase: entities.run.phase }, tick: state.tick + 1 }]
          : [],
      };
    });

    kernel.registerHandler('CHOOSE_POWER', (state, action) => {
      if (!state.entities.run) return { nextState: state, events: [] };
      const entities = structuredClone(state.entities) as { career: Career; run: Run };
      const ok = choosePower(entities.run, action.payload.id);
      return {
        nextState: ok
          ? {
              ...state,
              topology: summarizeTopology(entities.run.stage),
              entities,
            }
          : state,
        events: ok ? [{ type: 'POWER_CHOSEN', data: action.payload, tick: state.tick + 1 }] : [],
      };
    });

    kernel.registerHandler('WORKSHOP_BUY_RANK', (state, action) => {
      const entities = structuredClone(state.entities);
      const ok = buyRank(entities.career, action.payload.id);
      return {
        nextState: ok ? { ...state, entities } : state,
        events: ok ? [{ type: 'RANK_BOUGHT', data: action.payload, tick: state.tick + 1 }] : [],
      };
    });

    kernel.registerHandler('WORKSHOP_SPECIALIZE', (state, action) => {
      const entities = structuredClone(state.entities);
      const ok = specialize(entities.career, action.payload.id, action.payload.branch);
      return {
        nextState: ok ? { ...state, entities } : state,
        events: ok ? [{ type: 'SPECIALIZED', data: action.payload, tick: state.tick + 1 }] : [],
      };
    });

    kernel.registerHandler('WORKSHOP_BUY_EQUIPMENT', (state, action) => {
      const entities = structuredClone(state.entities);
      const ok = buyEquipment(entities.career, action.payload.id);
      return {
        nextState: ok ? { ...state, entities } : state,
        events: ok ? [{ type: 'EQUIPMENT_BOUGHT', data: action.payload, tick: state.tick + 1 }] : [],
      };
    });

    kernel.registerHandler('WORKSHOP_TOGGLE_EQUIPMENT', (state, action) => {
      const entities = structuredClone(state.entities);
      const ok = toggleEquipment(entities.career, action.payload.id);
      return {
        nextState: ok ? { ...state, entities } : state,
        events: ok ? [{ type: 'EQUIPMENT_TOGGLED', data: action.payload, tick: state.tick + 1 }] : [],
      };
    });

    kernel.registerHandler('WORKSHOP_TOGGLE_LOADOUT', (state, action) => {
      const entities = structuredClone(state.entities);
      const ok = toggleLoadout(entities.career, action.payload.id);
      return {
        nextState: ok ? { ...state, entities } : state,
        events: ok ? [{ type: 'LOADOUT_TOGGLED', data: action.payload, tick: state.tick + 1 }] : [],
      };
    });
  },
};

export function createDreadkeepHost(seed = dreadkeepDefinition.defaultSeed) {
  const host = new EngineHost(dreadkeepDefinition);
  host.boot(seed);
  return host;
}
