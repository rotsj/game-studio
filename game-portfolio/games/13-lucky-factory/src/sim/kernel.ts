import {
  DeterministicPRNG,
  EngineHost,
  computeStateChecksum,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
  type TopologyGraph,
} from '@nullbound/core';
import {
  addMachine,
  chooseDraft,
  continueEndless,
  removeSymbol,
  reroll,
  skipDraft,
  spin,
  starter,
  validFactory,
  type Factory,
  type ShiftReceipt,
} from './factory';
import { createCabinetTopology } from './topology';

export type FactoryAction =
  | EngineAction<
      'START',
      { starter: number; scenario: number; mode: Factory['mode'] }
    >
  | EngineAction<'IMPORT_LEGACY', { state: Factory }>
  | EngineAction<'CHOOSE_DRAFT', { id: string }>
  | EngineAction<'ADD_MACHINE', { id: string; replace?: number }>
  | EngineAction<'SKIP_DRAFT', Record<string, never>>
  | EngineAction<'REROLL', Record<string, never>>
  | EngineAction<'REMOVE_SYMBOL', { uid: number }>
  | EngineAction<'SPIN', Record<string, never>>
  | EngineAction<'CONTINUE_ENDLESS', Record<string, never>>;

export type FactorySnapshot = EngineSnapshot<TopologyGraph, Readonly<Factory>>;

const definition: GameDefinition<FactoryAction, FactorySnapshot> = {
  id: 'lucky-factory',
  version: '1',
  defaultSeed: 17,
  initialStateFactory: (seed) => ({
    seed,
    tick: 0,
    flags: {},
    topology: createCabinetTopology(),
    entities: starter(0, seed),
  }),
  registerHandlers(kernel) {
    const handler: Parameters<typeof kernel.registerHandler>[1] = (
      snapshot,
      action,
      prng,
    ) => {
      // Domain helpers mutate only this private draft, never the previous snapshot.
      let state = structuredClone(snapshot.entities) as Factory;
      let accepted = false;
      const events: EngineEvent[] = [];
      switch (action.type) {
        case 'START': {
          const { starter: kit, scenario, mode } = action.payload;
          if (
            !Number.isInteger(kit) ||
            kit < 0 ||
            kit >= 6 ||
            !Number.isInteger(scenario) ||
            scenario < 0 ||
            scenario >= 12 ||
            !['campaign', 'daily', 'endless'].includes(mode)
          ) {
            throw new Error('Invalid factory start parameters.');
          }
          state = starter(kit, snapshot.seed, scenario, mode);
          prng.setState(state.rngState!);
          accepted = true;
          break;
        }
        case 'IMPORT_LEGACY':
          if (
            !validFactory(action.payload.state) ||
            action.payload.state.seed !== snapshot.seed
          ) {
            throw new Error('Invalid factory save.');
          }
          state = structuredClone(action.payload.state);
          state.rngState ??= new DeterministicPRNG(state.seed).getState();
          prng.setState(state.rngState);
          accepted = true;
          break;
        case 'CHOOSE_DRAFT':
          accepted = chooseDraft(state, action.payload.id);
          break;
        case 'ADD_MACHINE':
          accepted = addMachine(
            state,
            action.payload.id,
            action.payload.replace,
          );
          break;
        case 'SKIP_DRAFT':
          accepted = skipDraft(state);
          break;
        case 'REROLL':
          accepted = reroll(state);
          break;
        case 'REMOVE_SYMBOL':
          accepted = removeSymbol(state, action.payload.uid);
          break;
        case 'CONTINUE_ENDLESS':
          accepted = continueEndless(state);
          break;
        case 'SPIN': {
          const receipt: ShiftReceipt = { records: [], values: {} };
          accepted = spin(state, prng, receipt);
          if (accepted)
            events.push({
              type: 'SPUN',
              data: receipt,
              tick: snapshot.tick + 1,
            });
          break;
        }
      }
      if (accepted)
        events.push({ type: action.type, data: {}, tick: snapshot.tick + 1 });
      return {
        nextState: {
          ...snapshot,
          entities: accepted ? state : snapshot.entities,
        },
        events,
      };
    };
    for (const type of [
      'START',
      'IMPORT_LEGACY',
      'CHOOSE_DRAFT',
      'ADD_MACHINE',
      'SKIP_DRAFT',
      'REROLL',
      'REMOVE_SYMBOL',
      'SPIN',
      'CONTINUE_ENDLESS',
    ] as const)
      kernel.registerHandler(type, handler);
  },
};

export function createSimulation(seed = 17) {
  const host = new EngineHost(definition);
  host.boot(seed);
  return host;
}

/** Restore the kernel checkpoint when valid; retain a valid v3 run on checkpoint failure. */
export function restoreSimulation(state: Factory, checkpoint?: string) {
  if (!validFactory(state)) throw new Error('Invalid factory save.');
  const normalized = structuredClone(state);
  normalized.rngState ??= new DeterministicPRNG(state.seed).getState();
  if (typeof checkpoint === 'string') {
    try {
      const host = createSimulation(state.seed);
      const snapshot = host.load(checkpoint);
      if (
        snapshot.seed !== state.seed ||
        !validFactory(snapshot.entities) ||
        computeStateChecksum(snapshot) !==
          computeStateChecksum({
            ...snapshot,
            entities: normalized,
            topology: createCabinetTopology(),
            flags: {},
          })
      )
        throw new Error('Factory checkpoint does not match the saved run.');
      return host;
    } catch {
      // The optional checkpoint must never erase an otherwise valid saved factory.
    }
  }
  const host = createSimulation(state.seed);
  host.dispatch({ type: 'IMPORT_LEGACY', payload: { state: normalized } });
  return host;
}
