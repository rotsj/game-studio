import {
  EngineHost,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import {
  apply,
  daily,
  freshBoard,
  stage,
  type Action,
  type Board,
} from '../rules';

export type Mode = 'career' | 'daily' | 'endless';

export type Active = {
  stage: number;
  mode: Mode;
  board: Board;
  day: string;
  index: number;
  streak: number;
  total: number;
};

export type JunctionClaimed = {
  mode: Mode;
  stage: number;
  moves: number;
  score: number;
  day: string;
  streak: number;
  dailyFinished?: boolean;
  dailyTotal?: number;
  careerFinished?: boolean;
};

export type JunctionEntities = {
  readonly active: Active | null;
  readonly lastMessage: string;
  readonly lastOutcome: 'none' | 'win' | 'loss';
  readonly lastClaimed: JunctionClaimed | null;
};

export type JunctionSnapshot = EngineSnapshot<null, JunctionEntities>;

export type JunctionAction =
  | EngineAction<'START_RUN', { mode: Mode; stage?: number; day: string }>
  | EngineAction<'HYDRATE_RUN', { active: Active | null }>
  | EngineAction<'APPLY_ACTION', { action: Action }>
  | EngineAction<'CLAIM_STAGE', Record<string, never>>
  | EngineAction<'RETRY_STAGE', Record<string, never>>;

function cloneBoard(b: Board): Board {
  return {
    ...b,
    levers: [...b.levers],
    arrivals: [...b.arrivals],
    visits: [...b.visits],
    history: [...b.history],
    bonusStops: [...b.bonusStops],
  };
}

function cloneActive(a: Active): Active {
  return {
    ...a,
    board: cloneBoard(a.board),
  };
}

function makeActive(id: number, mode: Mode, day: string, carry?: Active): Active {
  return {
    stage: id,
    mode,
    board: freshBoard(stage(id)),
    day: carry?.day ?? day,
    index: carry?.index ?? 0,
    streak: carry?.streak ?? 0,
    total: carry?.total ?? 0,
  };
}

export const junctionDefinition: GameDefinition<JunctionAction, JunctionSnapshot> = {
  id: '27-junction-bloom',
  version: '1',
  defaultSeed: 27,
  initialStateFactory: (seed) => ({
    seed,
    tick: 0,
    topology: null,
    flags: {},
    entities: {
      active: null,
      lastMessage: '',
      lastOutcome: 'none',
      lastClaimed: null,
    },
  }),
  registerHandlers(kernel) {
    kernel.registerHandler('START_RUN', (state, action, prng) => {
      const { mode, day } = action.payload;
      const startId =
        mode === 'daily'
          ? daily(day)[0]
          : action.payload.stage !== undefined
            ? action.payload.stage
            : mode === 'endless'
              ? prng.nextInt(0, 47)
              : 0;
      const active = makeActive(startId, mode, day);
      const nextTick = state.tick + 1;
      return {
        nextState: {
          ...state,
          entities: {
            active,
            lastMessage: '',
            lastOutcome: 'none',
            lastClaimed: null,
          },
        },
        events: [
          {
            type: 'RUN_STARTED',
            data: { mode, stage: startId, day },
            tick: nextTick,
          },
        ],
      };
    });

    kernel.registerHandler('HYDRATE_RUN', (state, action) => {
      const active = action.payload.active ? cloneActive(action.payload.active) : null;
      const nextTick = state.tick + 1;
      return {
        nextState: {
          ...state,
          entities: {
            active,
            lastMessage: active?.board.failure ?? '',
            lastOutcome: active?.board.won ? 'win' : active?.board.failure ? 'loss' : 'none',
            lastClaimed: null,
          },
        },
        events: [
          {
            type: 'RUN_HYDRATED',
            data: { hasActive: active !== null, stage: active?.stage ?? null },
            tick: nextTick,
          },
        ],
      };
    });

    kernel.registerHandler('APPLY_ACTION', (state, action) => {
      const current = state.entities.active;
      if (!current) {
        return { nextState: state, events: [] };
      }
      const res = apply(stage(current.stage), current.board, action.payload.action);
      const nextActive: Active = {
        ...cloneActive(current),
        board: res.board,
      };
      const outcome: 'none' | 'win' | 'loss' = res.win ? 'win' : res.loss ? 'loss' : 'none';
      const nextTick = state.tick + 1;
      const events: EngineEvent[] = [
        {
          type: 'BOARD_ACTION',
          data: {
            kind: action.payload.action.kind,
            node: res.board.node,
            moves: res.board.moves,
            score: res.board.score,
          },
          tick: nextTick,
        },
      ];
      if (res.win) {
        events.push({
          type: 'STAGE_WON',
          data: { stage: current.stage, moves: res.board.moves, score: res.board.score },
          tick: nextTick,
        });
      } else if (res.loss) {
        events.push({
          type: 'STAGE_LOST',
          data: { stage: current.stage, message: res.message },
          tick: nextTick,
        });
      }
      return {
        nextState: {
          ...state,
          entities: {
            active: nextActive,
            lastMessage: res.message,
            lastOutcome: outcome,
            lastClaimed: null,
          },
        },
        events,
      };
    });

    kernel.registerHandler('CLAIM_STAGE', (state) => {
      const current = state.entities.active;
      if (!current || !current.board.won) {
        return { nextState: state, events: [] };
      }
      const nextTick = state.tick + 1;
      const claimed: JunctionClaimed = {
        mode: current.mode,
        stage: current.stage,
        moves: current.board.moves,
        score: current.board.score,
        day: current.day,
        streak: current.streak,
      };
      let nextActive: Active | null = null;

      if (current.mode === 'career') {
        if (current.stage === 47) {
          claimed.careerFinished = true;
          nextActive = null;
        } else {
          nextActive = makeActive(current.stage + 1, 'career', current.day);
        }
      } else if (current.mode === 'daily') {
        const nextTotal = current.total + current.board.moves;
        const nextIndex = current.index + 1;
        if (nextIndex === 4) {
          claimed.dailyFinished = true;
          claimed.dailyTotal = nextTotal;
          nextActive = null;
        } else {
          const carry: Active = {
            ...cloneActive(current),
            total: nextTotal,
            index: nextIndex,
          };
          nextActive = makeActive(daily(current.day)[nextIndex], 'daily', current.day, carry);
        }
      } else {
        const nextStreak = current.streak + 1;
        claimed.streak = nextStreak;
        const carry: Active = {
          ...cloneActive(current),
          streak: nextStreak,
        };
        nextActive = makeActive((current.stage + 11) % 48, 'endless', current.day, carry);
      }

      return {
        nextState: {
          ...state,
          entities: {
            active: nextActive,
            lastMessage: '',
            lastOutcome: 'none',
            lastClaimed: claimed,
          },
        },
        events: [
          {
            type: 'STAGE_CLAIMED',
            data: claimed,
            tick: nextTick,
          },
        ],
      };
    });

    kernel.registerHandler('RETRY_STAGE', (state) => {
      const current = state.entities.active;
      if (!current) {
        return { nextState: state, events: [] };
      }
      const nextActive =
        current.mode === 'endless'
          ? makeActive(0, 'endless', current.day)
          : makeActive(current.stage, current.mode, current.day, current);
      const nextTick = state.tick + 1;
      return {
        nextState: {
          ...state,
          entities: {
            active: nextActive,
            lastMessage: '',
            lastOutcome: 'none',
            lastClaimed: null,
          },
        },
        events: [
          {
            type: 'STAGE_RETRIED',
            data: { stage: current.stage, streak: nextActive.streak },
            tick: nextTick,
          },
        ],
      };
    });
  },
};

export function createJunctionHost(seed = 27): EngineHost<JunctionAction, JunctionSnapshot> {
  const host = new EngineHost(junctionDefinition);
  host.boot(seed);
  return host;
}
