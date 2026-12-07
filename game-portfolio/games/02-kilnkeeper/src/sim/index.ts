import {
  EngineHost,
  computeStateChecksum,
  type EngineAction,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import { act, fresh, select, valid, type Action, type State } from './rules';

export const DEFAULT_SEED = 20261203;
export type KilnAction =
  | EngineAction<'START', { readonly stage: number }>
  | EngineAction<'SELECT', { readonly id: number }>
  | EngineAction<'ACT', { readonly action: Action }>
  | EngineAction<'IMPORT_LEGACY', { readonly state: State }>;
export type KilnSnapshot = EngineSnapshot<null, Readonly<State>>;

/** Authored shelves have no random draws or movement graph. The host still owns
 * the seeded stream, action ticks, checkpoints and replay for every commission.
 * Domain `turn` counts spent moves; kernel `tick` also counts selections/restarts.
 */
const definition: GameDefinition<KilnAction, KilnSnapshot> = {
  id: 'kilnkeeper',
  version: '1',
  defaultSeed: DEFAULT_SEED,
  initialStateFactory: (seed, prng) => ({
    seed,
    tick: 0,
    topology: null,
    flags: { rngState: prng.getState() },
    entities: fresh(),
  }),
  registerHandlers(kernel) {
    const handler: Parameters<typeof kernel.registerHandler>[1] = (snapshot, action, prng) => {
      let state: State;
      switch (action.type) {
        case 'START':
          if (!Number.isInteger(action.payload.stage)) throw new Error('Invalid commission.');
          state = fresh(action.payload.stage);
          break;
        case 'SELECT':
          state = select(snapshot.entities, action.payload.id);
          break;
        case 'ACT':
          if (!['stoke', 'vent', 'fire'].includes(action.payload.action)) {
            throw new Error('Invalid kiln action.');
          }
          state = act(snapshot.entities, action.payload.action);
          break;
        case 'IMPORT_LEGACY':
          // A validated v5 save becomes an explicit, replayable state transition.
          if (!valid(action.payload.state)) throw new Error('Invalid legacy kiln save.');
          state = JSON.parse(JSON.stringify(action.payload.state)) as State;
          break;
      }
      return {
        nextState: { ...snapshot, entities: state, flags: { rngState: prng.getState() } },
        events:
          state === snapshot.entities
            ? []
            : [
                {
                  type: action.type,
                  data: { status: state.status, last: state.last },
                  tick: snapshot.tick + 1,
                },
              ],
      };
    };
    for (const type of ['START', 'SELECT', 'ACT', 'IMPORT_LEGACY'] as const) {
      kernel.registerHandler(type, handler);
    }
  },
};

export function createSimulation(seed = DEFAULT_SEED) {
  const host = new EngineHost(definition);
  host.boot(seed);
  return host;
}

/** Storage stays in the shell. Its v5 state remains a compatible read-only
 * projection, while the kernel checkpoint is authoritative for continuation.
 */
export function restoreSimulation(state: State, checkpoint?: string) {
  if (!valid(state)) throw new Error('Invalid kiln state.');
  const host = createSimulation();
  if (checkpoint === undefined) {
    host.dispatch({ type: 'IMPORT_LEGACY', payload: { state } });
  } else {
    const snapshot = host.load(checkpoint);
    if (
      !valid(snapshot.entities) ||
      snapshot.topology !== null ||
      !Number.isInteger(snapshot.flags?.rngState) ||
      Number(snapshot.flags.rngState) < 0 ||
      Number(snapshot.flags.rngState) > 0xffffffff ||
      computeStateChecksum(snapshot) !== computeStateChecksum({ ...snapshot, entities: state })
    ) {
      throw new Error('Kiln checkpoint does not match the saved state.');
    }
  }
  return host;
}

export function validSimulationSave(value: unknown, state: State): boolean {
  if (typeof value !== 'string') return false;
  try {
    restoreSimulation(state, value);
    return true;
  } catch {
    return false;
  }
}
