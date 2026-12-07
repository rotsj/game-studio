import {
  EngineHost,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import {
  chapters,
  createGarden,
  follow,
  liftGarden,
  medal,
  releaseSeed,
  turnGarden,
  type Garden,
} from './garden';

export type FoldGardenTopologySummary = {
  readonly size: number;
  readonly start: number;
  readonly end: number;
  readonly portals: readonly [number, number][];
  readonly gates: readonly [number, number][];
  readonly keys: readonly [number, number][];
  readonly links: readonly [number, number][];
} | null;

export interface FoldGardenEntities {
  readonly garden: Garden | null;
  readonly score: number;
  readonly combo: number;
  readonly bestCombo: number;
  readonly lastMessage: string;
}

export type FoldGardenSnapshot = EngineSnapshot<FoldGardenTopologySummary, FoldGardenEntities>;

export type StartGardenAction = EngineAction<
  'START_GARDEN',
  { readonly level: number; readonly seed?: number; readonly daily?: boolean }
>;
export type RestoreGardenAction = EngineAction<
  'RESTORE_GARDEN',
  {
    readonly garden: Garden;
    readonly score?: number;
    readonly combo?: number;
    readonly bestCombo?: number;
    readonly message?: string;
  }
>;
export type TurnTerraceAction = EngineAction<'TURN_TERRACE', { readonly tile: number }>;
export type LiftTerraceAction = EngineAction<'LIFT_TERRACE', { readonly tile: number }>;
export type ReleaseSeedAction = EngineAction<'RELEASE_SEED', Record<string, never>>;

export type FoldGardenAction =
  | StartGardenAction
  | RestoreGardenAction
  | TurnTerraceAction
  | LiftTerraceAction
  | ReleaseSeedAction;

function summarizeTopology(g: Garden): FoldGardenTopologySummary {
  return {
    size: g.size,
    start: g.start,
    end: g.end,
    portals: g.portals,
    gates: g.gates,
    keys: g.keys,
    links: g.links,
  };
}

function applyGardenMove(
  state: FoldGardenSnapshot,
  kind: 'turn' | 'lift',
  tile: number,
): { nextState: FoldGardenSnapshot; events: EngineEvent[] } {
  const g = state.entities.garden;
  if (!g) {
    return { nextState: state, events: [] };
  }
  const prevRoute = follow(g);
  const next = kind === 'lift' ? liftGarden(g, tile) : turnGarden(g, tile);
  if (next === g) {
    const lastMessage = 'No turns remain, or this terrace is fixed.';
    return {
      nextState: {
        ...state,
        entities: { ...state.entities, lastMessage },
      },
      events: [{ type: 'MOVE_REJECTED', data: { kind, tile }, tick: state.tick + 1 }],
    };
  }

  const nextRoute = follow(next);
  const prevTrees = g.trees.filter((t) => prevRoute.path.includes(t)).length;
  const nextTrees = g.trees.filter((t) => nextRoute.path.includes(t)).length;
  const extended =
    nextRoute.won ||
    nextRoute.path.length > prevRoute.path.length ||
    nextTrees > prevTrees;

  const combo = extended ? state.entities.combo + 1 : 0;
  const bestCombo = Math.max(state.entities.bestCombo, combo);
  const score = extended ? state.entities.score + 100 * combo : state.entities.score;
  const lastMessage =
    kind === 'lift'
      ? `Terrace ${tile + 1} rises to H${next.heights[tile]}.`
      : g.links.some((p) => p.includes(tile))
        ? 'Paired hinge turns together.'
        : extended && combo >= 2
          ? `Harmony ×${combo}! Route extended.`
          : 'Bridge folded a quarter turn.';

  return {
    nextState: {
      ...state,
      flags: {
        ...state.flags,
        status: next.status,
        moves: next.moves,
      },
      entities: {
        garden: next,
        score,
        combo,
        bestCombo,
        lastMessage,
      },
    },
    events: [
      {
        type: kind === 'lift' ? 'TERRACE_LIFTED' : 'TERRACE_TURNED',
        data: { tile, extended, combo, score },
        tick: state.tick + 1,
      },
    ],
  };
}

export const foldGardenDefinition: GameDefinition<FoldGardenAction, FoldGardenSnapshot> = {
  id: 'foldgarden',
  version: '3',
  defaultSeed: 6103,
  initialStateFactory: (seed) => ({
    seed,
    tick: 0,
    topology: null,
    flags: { status: 'idle', daily: false },
    entities: {
      garden: null,
      score: 0,
      combo: 0,
      bestCombo: 0,
      lastMessage: '',
    },
  }),
  registerHandlers(kernel) {
    kernel.registerHandler('START_GARDEN', (state, action) => {
      const { level, daily = false } = action.payload;
      const seed = action.payload.seed ?? 6103 + level * 59;
      const garden = createGarden(level, seed, daily);
      const lastMessage = chapters[Math.floor(level / 8)].rule;
      return {
        nextState: {
          ...state,
          topology: summarizeTopology(garden),
          flags: {
            status: garden.status,
            level: garden.level,
            daily: garden.daily,
            moves: garden.moves,
          },
          entities: {
            garden,
            score: 0,
            combo: 0,
            bestCombo: 0,
            lastMessage,
          },
        },
        events: [
          {
            type: 'GARDEN_STARTED',
            data: { level: garden.level, seed: garden.seed, daily: garden.daily },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('RESTORE_GARDEN', (state, action) => {
      const { garden, score = 0, combo = 0, bestCombo = 0, message = '' } = action.payload;
      return {
        nextState: {
          ...state,
          topology: summarizeTopology(garden),
          flags: {
            status: garden.status,
            level: garden.level,
            daily: garden.daily,
            moves: garden.moves,
          },
          entities: {
            garden,
            score,
            combo,
            bestCombo,
            lastMessage: message,
          },
        },
        events: [
          {
            type: 'GARDEN_RESTORED',
            data: { level: garden.level, seed: garden.seed, status: garden.status },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('TURN_TERRACE', (state, action) =>
      applyGardenMove(state, 'turn', action.payload.tile),
    );

    kernel.registerHandler('LIFT_TERRACE', (state, action) =>
      applyGardenMove(state, 'lift', action.payload.tile),
    );

    kernel.registerHandler('RELEASE_SEED', (state) => {
      const g = state.entities.garden;
      if (!g || g.status !== 'playing') {
        return { nextState: state, events: [] };
      }
      const route = follow(g);
      const nextGarden = releaseSeed(g);
      const won = nextGarden.status === 'won';
      const bonus = won ? (g.budget - g.moves) * 150 + nextGarden.attempts * 200 : 0;
      const score = state.entities.score + bonus;
      const combo = won ? state.entities.combo : 0;

      return {
        nextState: {
          ...state,
          flags: {
            ...state.flags,
            status: nextGarden.status,
            attempts: nextGarden.attempts,
          },
          entities: {
            ...state.entities,
            garden: nextGarden,
            score,
            combo,
            lastMessage: route.reason,
          },
        },
        events: [
          {
            type:
              nextGarden.status === 'won'
                ? 'GARDEN_WON'
                : nextGarden.status === 'lost'
                  ? 'GARDEN_LOST'
                  : 'SEED_RELEASED',
            data: {
              status: nextGarden.status,
              score,
              medal: medal(nextGarden),
              reason: route.reason,
            },
            tick: state.tick + 1,
          },
        ],
      };
    });
  },
};

export function createFoldGardenHost(
  seed = foldGardenDefinition.defaultSeed,
): EngineHost<FoldGardenAction, FoldGardenSnapshot> {
  const host = new EngineHost(foldGardenDefinition);
  host.boot(seed);
  return host;
}
