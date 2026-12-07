import {
  EngineHost,
  computeStateChecksum,
  type EngineAction,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import {
  bank,
  cases,
  deduce,
  fresh,
  inspect,
  reopen,
  stageRule,
  toggleRisk,
  valid,
  type Save,
} from './cases';

export const DEFAULT_SEED = 19260303;

export type SealAction =
  | EngineAction<'START', { readonly best: number; readonly unlocked: number }>
  | EngineAction<
      'SELECT_CASE',
      { readonly caseIndex: number; readonly best: number; readonly unlocked: number }
    >
  | EngineAction<'INSPECT', { readonly id: string }>
  | EngineAction<'DEDUCE', { readonly componentId: string; readonly answer: string }>
  | EngineAction<'BANK', Record<string, never>>
  | EngineAction<'TOGGLE_RISK', Record<string, never>>
  | EngineAction<'REOPEN', Record<string, never>>
  | EngineAction<'IMPORT_LEGACY', { readonly state: Save }>;

export type SealSnapshot = EngineSnapshot<null, Readonly<Save>>;

const validBest = (value: number) => Number.isInteger(value) && value >= 0 && value <= 100;
const validCaseIndex = (value: number) =>
  Number.isInteger(value) && value >= 0 && value < cases.length;

/**
 * Authored mystery dossiers use `DeterministicPRNG` for reproducible choice ordering
 * and route all investigation transitions, checkpoints, replay, and rewind through
 * `EngineHost`.
 */
const definition: GameDefinition<SealAction, SealSnapshot> = {
  id: 'the-ninth-seal',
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
      let state: Save;
      switch (action.type) {
        case 'START': {
          const { best, unlocked } = action.payload;
          if (!validBest(best) || !validCaseIndex(unlocked)) {
            throw new Error('Invalid archive start parameters.');
          }
          state = { ...fresh(best, unlocked), started: true };
          break;
        }
        case 'SELECT_CASE': {
          const { caseIndex, best, unlocked } = action.payload;
          if (!validCaseIndex(caseIndex) || !validBest(best) || !validCaseIndex(unlocked)) {
            throw new Error('Invalid dossier selection.');
          }
          state = {
            ...fresh(best, unlocked),
            started: true,
            caseIndex,
            solved: caseIndex,
            integrity: stageRule(caseIndex).integrity,
          };
          break;
        }
        case 'INSPECT':
          state = inspect(snapshot.entities, action.payload.id);
          break;
        case 'DEDUCE':
          state = deduce(snapshot.entities, action.payload.componentId, action.payload.answer);
          break;
        case 'BANK':
          state = bank(snapshot.entities);
          break;
        case 'TOGGLE_RISK':
          state = toggleRisk(snapshot.entities);
          break;
        case 'REOPEN':
          state = reopen(snapshot.entities);
          break;
        case 'IMPORT_LEGACY':
          if (!valid(action.payload.state)) {
            throw new Error('Invalid legacy archive save.');
          }
          state = JSON.parse(JSON.stringify(action.payload.state)) as Save;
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
                  data: {
                    caseIndex: state.caseIndex,
                    solved: state.solved,
                    score: state.score,
                    ended: state.ended,
                    failed: state.failed,
                  },
                  tick: snapshot.tick + 1,
                },
              ],
      };
    };
    for (const type of [
      'START',
      'SELECT_CASE',
      'INSPECT',
      'DEDUCE',
      'BANK',
      'TOGGLE_RISK',
      'REOPEN',
      'IMPORT_LEGACY',
    ] as const) {
      kernel.registerHandler(type, handler);
    }
  },
};

export function createSimulation(seed = DEFAULT_SEED) {
  const host = new EngineHost(definition);
  host.boot(seed);
  return host;
}

/**
 * Storage remains in the shell (`ninth-seal-save` for Arcade Hub and legacy compatibility),
 * while the kernel checkpoint (`ninth-seal-checkpoint`) is authoritative for continuation.
 */
export function restoreSimulation(state: Save, checkpoint?: string) {
  if (!valid(state)) throw new Error('Invalid archive state.');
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
      throw new Error('Archive checkpoint does not match the saved state.');
    }
  }
  return host;
}

export function validSimulationSave(value: unknown, state: Save): boolean {
  if (typeof value !== 'string') return false;
  try {
    restoreSimulation(state, value);
    return true;
  } catch {
    return false;
  }
}
