import {
  EngineHost,
  computeStateChecksum,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import {
  DEFAULT_SEED,
  chooseTalent,
  descend,
  move,
  newRun,
  type ClassId,
  type Run,
  useItem,
} from '../rules';

export type AshenOath = 'standard' | 'famine' | 'blackout';
export type AshenMode = 'campaign' | 'daily';

export type AshenAction =
  | EngineAction<
      'START_RUN',
      {
        classId: ClassId;
        oath: AshenOath;
        mode: AshenMode;
        seed?: number;
      }
    >
  | EngineAction<'HYDRATE_RUN', { run: Run }>
  | EngineAction<'MOVE', { dx: number; dy: number }>
  | EngineAction<'USE_ITEM', { index: number }>
  | EngineAction<'CHOOSE_TALENT', { index: number }>
  | EngineAction<'DESCEND', Record<string, never>>;

export type AshenState = EngineSnapshot<
  null,
  {
    readonly run: Run;
  }
>;

function cloneRun(run: Run): Run {
  return structuredClone(run);
}

export const ashenDefinition: GameDefinition<AshenAction, AshenState> = {
  id: 'ashen-expedition',
  version: '2',
  defaultSeed: DEFAULT_SEED,
  initialStateFactory: (seed, prng) => ({
    seed,
    tick: 0,
    topology: null,
    flags: {},
    entities: {
      run: newRun('vanguard', seed, prng),
    },
  }),
  registerHandlers(kernel) {
    kernel.registerHandler('START_RUN', (state, action, prng) => {
      const seed = action.payload.seed ?? state.seed;
      const nextRun = newRun(action.payload.classId, seed, prng);
      nextRun.oath = action.payload.oath;
      nextRun.mode = action.payload.mode;
      const tick = state.tick + 1;
      const events: EngineEvent[] = [
        {
          type: 'RUN_STARTED',
          data: {
            classId: action.payload.classId,
            oath: action.payload.oath,
            mode: action.payload.mode,
            seed,
          },
          tick,
        },
      ];
      return {
        nextState: {
          ...state,
          entities: { run: nextRun },
        },
        events,
      };
    });

    kernel.registerHandler('HYDRATE_RUN', (state, action) => {
      const nextRun = cloneRun(action.payload.run);
      const tick = state.tick + 1;
      return {
        nextState: {
          ...state,
          entities: { run: nextRun },
        },
        events: [
          {
            type: 'RUN_HYDRATED',
            data: { floor: nextRun.floor, turns: nextRun.turns },
            tick,
          },
        ],
      };
    });

    kernel.registerHandler('MOVE', (state, action, prng) => {
      const prev = state.entities.run;
      const nextRun = move(cloneRun(prev), action.payload.dx, action.payload.dy, prng);
      const tick = state.tick + 1;
      const events: EngineEvent[] = [
        {
          type: 'TURN_RESOLVED',
          data: {
            turns: nextRun.turns,
            floor: nextRun.floor,
            hp: nextRun.player.hp,
            status: nextRun.status,
          },
          tick,
        },
      ];
      if (prev.status === 'active' && nextRun.status !== 'active') {
        events.push({
          type: 'RUN_ENDED',
          data: { status: nextRun.status, floor: nextRun.floor, score: nextRun.score ?? 0 },
          tick,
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

    kernel.registerHandler('USE_ITEM', (state, action) => {
      const nextRun = useItem(cloneRun(state.entities.run), action.payload.index);
      const tick = state.tick + 1;
      return {
        nextState: {
          ...state,
          entities: { run: nextRun },
        },
        events: [
          {
            type: 'ITEM_USED',
            data: { index: action.payload.index, hp: nextRun.player.hp },
            tick,
          },
        ],
      };
    });

    kernel.registerHandler('CHOOSE_TALENT', (state, action) => {
      const nextRun = chooseTalent(cloneRun(state.entities.run), action.payload.index);
      const tick = state.tick + 1;
      return {
        nextState: {
          ...state,
          entities: { run: nextRun },
        },
        events: [
          {
            type: 'TALENT_CHOSEN',
            data: { index: action.payload.index, talents: nextRun.talents.length },
            tick,
          },
        ],
      };
    });

    kernel.registerHandler('DESCEND', (state, _action, prng) => {
      const prev = state.entities.run;
      const nextRun = descend(cloneRun(prev), prng);
      const tick = state.tick + 1;
      const events: EngineEvent[] = [
        {
          type: 'DESCENDED',
          data: { floor: nextRun.floor, biome: nextRun.biome, status: nextRun.status },
          tick,
        },
      ];
      if (prev.status === 'active' && nextRun.status !== 'active') {
        events.push({
          type: 'RUN_ENDED',
          data: { status: nextRun.status, floor: nextRun.floor, score: nextRun.score ?? 0 },
          tick,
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
  },
};

export function createAshenHost(seed = DEFAULT_SEED): EngineHost<AshenAction, AshenState> {
  const host = new EngineHost(ashenDefinition);
  host.boot(seed);
  return host;
}

export { computeStateChecksum };
