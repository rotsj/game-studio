import {
  DeterministicPRNG,
  EngineHost,
  computeStateChecksum,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import { advance, createRun, press, release, songs, validRun, type Run } from './rules';

export type BellwetherAction =
  | EngineAction<'START', { level: number; practice: boolean; daily: boolean }>
  | EngineAction<'ADVANCE', { dt: number }>
  | EngineAction<'PRESS' | 'RELEASE', { pad: number; offset: number }>
  | EngineAction<'IMPORT_LEGACY', { run: Run }>;

export type BellwetherSnapshot = EngineSnapshot<null, Readonly<Run>> & {
  readonly flags: { readonly rngState: number };
};

const definition: GameDefinition<BellwetherAction, BellwetherSnapshot> = {
  id: 'bellwether',
  version: '1',
  defaultSeed: 0,
  initialStateFactory: (seed, prng) => ({
    seed, tick: 0, topology: null, entities: createRun(0),
    flags: { rngState: prng.getState() },
  }),
  registerHandlers(kernel) {
    for (const type of ['START', 'ADVANCE', 'PRESS', 'RELEASE', 'IMPORT_LEGACY'] as const) {
      kernel.registerHandler(type, (state, action, prng) => {
        let run = state.entities;
        const events: EngineEvent[] = [];
        switch (action.type) {
          case 'START': {
            const { level, practice, daily } = action.payload;
            if (!Number.isInteger(level) || level < 0 || level >= songs.length ||
                typeof practice !== 'boolean' || typeof daily !== 'boolean') {
              throw new RangeError('Invalid phrase selection.');
            }
            // Retry always starts the same phrase and random stream for this seed.
            prng.setState(new DeterministicPRNG(state.seed).getState());
            run = createRun(level, practice, daily ? state.seed : 0, prng);
            break;
          }
          case 'ADVANCE':
            if (!Number.isFinite(action.payload.dt)) throw new RangeError('Invalid elapsed time.');
            // Keep the existing 100ms catch-up cap and sub-frame rhythm timing.
            // RAF supplies elapsed time only; the host owns every simulation step.
            run = advance(run, action.payload.dt);
            break;
          case 'PRESS':
          case 'RELEASE': {
            const { pad, offset } = action.payload;
            if (!Number.isInteger(pad) || pad < 0 || pad >= 3 || !Number.isFinite(offset) || Math.abs(offset) > 0.15) {
              throw new RangeError('Invalid bell input.');
            }
            const result = action.type === 'PRESS' ? press(run, pad, offset) : release(run, pad, offset);
            run = result.run;
            events.push({ type: 'JUDGEMENT', data: { grade: result.grade }, tick: state.tick + 1 });
            break;
          }
          case 'IMPORT_LEGACY':
            if (!validRun(action.payload.run) || (action.payload.run.seed !== 0 && action.payload.run.seed !== state.seed)) {
              throw new Error('Invalid saved performance.');
            }
            // Do not regenerate a legacy daily: its stored seed retains the old layout.
            run = structuredClone(action.payload.run);
            break;
        }
        if (run.phase !== state.entities.phase) {
          events.push({ type: 'PHASE_CHANGED', data: { phase: run.phase }, tick: state.tick + 1 });
        }
        return { nextState: { ...state, entities: run, flags: { rngState: prng.getState() } }, events };
      });
    }
  },
};

export function createBellwetherHost(seed = 0) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Invalid run seed.');
  const host = new EngineHost(definition);
  host.boot(seed);
  return host;
}

/** Restore the kernel checkpoint, or import an existing version-4 run without losing progress. */
export function restoreBellwetherHost(run: Run, checkpoint?: string) {
  if (!validRun(run)) throw new Error('Invalid saved performance.');
  const host = createBellwetherHost(run.seed);
  if (typeof checkpoint === 'string') {
    try {
      const state = host.load(checkpoint);
      if (state.topology !== null || !validRun(state.entities) ||
          !Number.isInteger(state.flags?.rngState) || state.flags.rngState < 0 || state.flags.rngState > 0xffffffff ||
          (run.seed !== 0 && state.seed !== run.seed) ||
          computeStateChecksum(state) !== computeStateChecksum({ ...state, entities: run })) {
        throw new Error('Saved performance and checkpoint do not match.');
      }
      return host;
    } catch {
      // Older saves have no checkpoint; damaged checkpoints use the validated run mirror.
      host.boot(run.seed);
    }
  }
  host.dispatch({ type: 'IMPORT_LEGACY', payload: { run } });
  return host;
}
