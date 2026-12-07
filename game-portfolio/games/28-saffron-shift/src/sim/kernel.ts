import {
  EngineHost,
  computeStateChecksum,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import { act, cloneState, create, validState, type Action, type State } from '../rules';

export type SaffronSnapshot = EngineSnapshot<null, State>;

export type SaffronAction =
  | EngineAction<
      'START_SHIFT',
      { shiftNumber: number; seed: number | string; loadout: string[]; mode: 'career' | 'endless' }
    >
  | EngineAction<'HYDRATE_SHIFT', { state: State }>
  | EngineAction<'ACT', { action: Action }>;

export const KERNEL_STORAGE_KEY = 'saffron-shift-kernel-v1';

export const saffronDefinition: GameDefinition<SaffronAction, SaffronSnapshot> = {
  id: 'saffron-shift',
  version: '1',
  defaultSeed: 1,
  initialStateFactory: (seed) => ({
    seed,
    tick: 0,
    topology: null,
    flags: {},
    entities: create(1, seed, [], 'career'),
  }),
  registerHandlers(kernel) {
    kernel.registerHandler('START_SHIFT', (state, action) => {
      const { shiftNumber, seed, loadout, mode } = action.payload;
      const next = create(shiftNumber, seed, loadout, mode);
      const nextTick = state.tick + 1;
      return {
        nextState: {
          ...state,
          seed: next.seed,
          entities: next,
        },
        events: [
          {
            type: 'SHIFT_STARTED',
            data: { shift: next.shift, mode: next.mode, seed: next.seed },
            tick: nextTick,
          },
        ],
      };
    });

    kernel.registerHandler('HYDRATE_SHIFT', (state, action) => {
      if (!validState(action.payload.state)) {
        throw new Error('Invalid Saffron Shift state for hydration');
      }
      const hydrated = cloneState(action.payload.state);
      const nextTick = state.tick + 1;
      return {
        nextState: {
          ...state,
          seed: hydrated.seed,
          entities: hydrated,
        },
        events: [
          {
            type: 'SHIFT_HYDRATED',
            data: { shift: hydrated.shift, turn: hydrated.turn, status: hydrated.status },
            tick: nextTick,
          },
        ],
      };
    });

    kernel.registerHandler('ACT', (state, action) => {
      const prev = state.entities;
      const next = act(prev, action.payload.action);
      if (next === prev) {
        return { nextState: state, events: [] };
      }
      const nextTick = state.tick + 1;
      const events: EngineEvent[] = [
        {
          type: 'ACTION_APPLIED',
          data: {
            action: action.payload.action.type,
            turn: next.turn,
            served: next.served,
            failed: next.failed,
            score: next.score,
          },
          tick: nextTick,
        },
      ];
      if (next.status !== prev.status) {
        events.push({
          type: next.status === 'won' ? 'SHIFT_WON' : 'SHIFT_LOST',
          data: { shift: next.shift, score: next.score, turn: next.turn },
          tick: nextTick,
        });
      }
      return {
        nextState: {
          ...state,
          entities: next,
        },
        events,
      };
    });
  },
};

export function createSaffronHost(seed = 1): EngineHost<SaffronAction, SaffronSnapshot> {
  const host = new EngineHost(saffronDefinition);
  host.boot(seed);
  return host;
}

export function tryLoadSaffronHost(
  serialized: string | null,
  fallbackState?: State,
): EngineHost<SaffronAction, SaffronSnapshot> {
  const host = createSaffronHost(fallbackState?.seed ?? 1);
  if (serialized) {
    try {
      const loaded = host.load(serialized);
      if (
        validState(loaded.entities) &&
        (!fallbackState ||
          computeStateChecksum(loaded) ===
            computeStateChecksum({ ...loaded, entities: fallbackState }))
      ) {
        return host;
      }
    } catch {
      /* Fall back to hydrating from save.active.game */
    }
  }
  if (fallbackState && validState(fallbackState)) {
    host.dispatch({ type: 'HYDRATE_SHIFT', payload: { state: fallbackState } });
  }
  return host;
}
