import {
  DeterministicPRNG,
  EngineHost,
  computeStateChecksum,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import type { School } from '../content';
import {
  breakLaw,
  buyRest,
  collect,
  continueChapter,
  copy,
  endBeat,
  finish,
  freshCareer,
  makeRun,
  playCard,
  revise,
  sealCard,
  type Career,
  type Mode,
  type Run,
} from '../rules';

export type VellumEntities = {
  readonly career: Career;
  readonly run: Run | null;
};

export type VellumSnapshot = EngineSnapshot<null, VellumEntities>;

export type VellumAction =
  | EngineAction<'HYDRATE_STATE', { career: Career; run: Run | null }>
  | EngineAction<
      'START_RUN',
      {
        school: School;
        mode: Mode;
        seed?: number;
        start?: number;
        ascension?: number;
        day?: string;
      }
    >
  | EngineAction<'PLAY_CARD', { index: number }>
  | EngineAction<'SEAL_CARD', { index: number }>
  | EngineAction<'BREAK_LAW', { index: number }>
  | EngineAction<'END_BEAT', Record<string, never>>
  | EngineAction<'REVISE', { choice: string; route?: Run['route'] }>
  | EngineAction<'CONTINUE_CHAPTER', Record<string, never>>
  | EngineAction<'BUY_REST', Record<string, never>>;

function rejected(state: VellumSnapshot, actionType: string): {
  nextState: VellumSnapshot;
  events: EngineEvent[];
} {
  return {
    nextState: state,
    events: [{ type: 'ACTION_REJECTED', data: { action: actionType }, tick: state.tick + 1 }],
  };
}

function applyRunMutation(
  state: VellumSnapshot,
  actionType: string,
  mutate: (run: Run, career: Career) => boolean,
): { nextState: VellumSnapshot; events: EngineEvent[] } {
  if (!state.entities.run) return rejected(state, actionType);
  const career = copy(state.entities.career);
  const run = copy(state.entities.run);
  const beforeStatus = run.status;
  if (!mutate(run, career)) return rejected(state, actionType);
  collect(run, career);
  finish(run, career);
  const tick = state.tick + 1;
  const events: EngineEvent[] = [{ type: actionType, data: { status: run.status }, tick }];
  if (run.status !== beforeStatus) {
    events.push({ type: 'STATUS_CHANGED', data: { from: beforeStatus, to: run.status }, tick });
  }
  return {
    nextState: {
      ...state,
      entities: { career, run },
    },
    events,
  };
}

export const vellumDefinition: GameDefinition<VellumAction, VellumSnapshot> = {
  id: 'vellum-oath',
  version: '1',
  defaultSeed: 1,
  initialStateFactory: (seed) => ({
    seed: seed >>> 0,
    tick: 0,
    topology: null,
    flags: {},
    entities: {
      career: freshCareer(),
      run: null,
    },
  }),
  registerHandlers(kernel) {
    kernel.registerHandler('HYDRATE_STATE', (state, action, prng) => {
      const career = copy(action.payload.career);
      const run = action.payload.run ? copy(action.payload.run) : null;
      if (run) {
        prng.setState(run.rng >>> 0);
      }
      return {
        nextState: {
          ...state,
          entities: { career, run },
        },
        events: [{ type: 'STATE_HYDRATED', data: { hasRun: run !== null }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('START_RUN', (state, action, prng) => {
      const { school, mode, seed = state.seed, start = 0, ascension = 0, day = '' } = action.payload;
      const runSeed = seed >>> 0;
      prng.setState(new DeterministicPRNG(runSeed).getState());
      const career = copy(state.entities.career);
      const run = makeRun(school, mode, runSeed, start, ascension, day, prng);
      return {
        nextState: {
          ...state,
          entities: { career, run },
        },
        events: [
          {
            type: 'RUN_STARTED',
            data: { school, mode, seed: runSeed, start, ascension },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('PLAY_CARD', (state, action, prng) =>
      applyRunMutation(state, 'PLAY_CARD', (run) => playCard(run, action.payload.index, prng)),
    );

    kernel.registerHandler('SEAL_CARD', (state, action) =>
      applyRunMutation(state, 'SEAL_CARD', (run) => sealCard(run, action.payload.index)),
    );

    kernel.registerHandler('BREAK_LAW', (state, action, prng) =>
      applyRunMutation(state, 'BREAK_LAW', (run) => breakLaw(run, action.payload.index, prng)),
    );

    kernel.registerHandler('END_BEAT', (state, _action, prng) =>
      applyRunMutation(state, 'END_BEAT', (run) => endBeat(run, prng)),
    );

    kernel.registerHandler('REVISE', (state, action, prng) =>
      applyRunMutation(state, 'REVISE', (run) =>
        revise(run, action.payload.choice, action.payload.route ?? 'open', prng),
      ),
    );

    kernel.registerHandler('CONTINUE_CHAPTER', (state, _action, prng) =>
      applyRunMutation(state, 'CONTINUE_CHAPTER', (run) => continueChapter(run, prng)),
    );

    kernel.registerHandler('BUY_REST', (state) =>
      applyRunMutation(state, 'BUY_REST', (run) => buyRest(run)),
    );
  },
};

export function createVellumHost(seed?: number): EngineHost<VellumAction, VellumSnapshot> {
  const host = new EngineHost(vellumDefinition);
  host.boot(seed);
  return host;
}

export { computeStateChecksum };
