import {
  EngineHost,
  computeStateChecksum,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import {
  choose,
  chooseLegacy,
  freshDynasty,
  newReign,
  nextEra,
  record,
  successor,
  type Dynasty,
  type Mode,
  type Reign,
} from '../rules';

export type CrownEntities = {
  readonly reign: Reign;
  readonly dynasty: Dynasty;
};

export type CrownSnapshot = EngineSnapshot<null, CrownEntities>;

export type StartReignAction = EngineAction<
  'START_REIGN',
  { mode: Mode; trait: string; era: number; dynasty?: Dynasty }
>;
export type HydrateReignAction = EngineAction<
  'HYDRATE_REIGN',
  { reign: Reign; dynasty?: Dynasty }
>;
export type ChooseAction = EngineAction<'CHOOSE', { side: 'left' | 'right' }>;
export type AdvanceAction = EngineAction<'ADVANCE', { trait: string }>;
export type ChooseLegacyAction = EngineAction<'CHOOSE_LEGACY', { endingId: string }>;

export type CrownAction =
  | StartReignAction
  | HydrateReignAction
  | ChooseAction
  | AdvanceAction
  | ChooseLegacyAction;

function flagsRecord(reign: Reign): Record<string, boolean> {
  return Object.fromEntries(reign.flags.map((f) => [f, true]));
}

export const crownDefinition: GameDefinition<CrownAction, CrownSnapshot> = {
  id: 'crown-and-consequence',
  version: '1',
  defaultSeed: 7183,
  initialStateFactory: (seed) => {
    const reign = newReign(seed, 'campaign', 'listener', 0);
    return {
      seed,
      tick: 0,
      topology: null,
      flags: flagsRecord(reign),
      entities: {
        reign,
        dynasty: freshDynasty(),
      },
    };
  },
  registerHandlers(kernel) {
    kernel.registerHandler('START_REIGN', (state, action, prng) => {
      const reign = newReign(
        state.seed,
        action.payload.mode,
        action.payload.trait,
        action.payload.era,
        prng,
      );
      const dynasty = action.payload.dynasty
        ? structuredClone(action.payload.dynasty)
        : structuredClone(state.entities.dynasty);
      const nextTick = state.tick + 1;
      const events: EngineEvent[] = [
        {
          type: 'REIGN_STARTED',
          data: { mode: reign.mode, era: reign.era, trait: reign.trait },
          tick: nextTick,
        },
      ];
      return {
        nextState: {
          ...state,
          flags: flagsRecord(reign),
          entities: { reign, dynasty },
        },
        events,
      };
    });

    kernel.registerHandler('HYDRATE_REIGN', (state, action) => {
      const reign = structuredClone(action.payload.reign);
      const dynasty = action.payload.dynasty
        ? structuredClone(action.payload.dynasty)
        : structuredClone(state.entities.dynasty);
      return {
        nextState: {
          ...state,
          seed: reign.seed,
          flags: flagsRecord(reign),
          entities: { reign, dynasty },
        },
        events: [{ type: 'REIGN_HYDRATED', data: { year: reign.year }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('CHOOSE', (state, action, prng) => {
      const reign = structuredClone(state.entities.reign);
      const dynasty = structuredClone(state.entities.dynasty);
      const prevCard = reign.card;
      const applied = choose(reign, action.payload.side, prng);
      if (applied) {
        record(dynasty, reign);
      }
      const nextTick = state.tick + 1;
      const events: EngineEvent[] = applied
        ? [
            {
              type: 'CHOICE_MADE',
              data: {
                side: action.payload.side,
                card: prevCard,
                year: reign.year,
                status: reign.status,
              },
              tick: nextTick,
            },
          ]
        : [];
      return {
        nextState: {
          ...state,
          flags: flagsRecord(reign),
          entities: { reign, dynasty },
        },
        events,
      };
    });

    kernel.registerHandler('ADVANCE', (state, action, prng) => {
      const reign = structuredClone(state.entities.reign);
      const dynasty = structuredClone(state.entities.dynasty);
      const wasDead = reign.status === 'dead';
      const applied = wasDead
        ? successor(reign, action.payload.trait, prng)
        : nextEra(reign, action.payload.trait, prng);
      const nextTick = state.tick + 1;
      const events: EngineEvent[] = applied
        ? [
            {
              type: wasDead ? 'SUCCESSOR_CROWNED' : 'ERA_ENTERED',
              data: { era: reign.era, ruler: reign.ruler, trait: reign.trait },
              tick: nextTick,
            },
          ]
        : [];
      return {
        nextState: {
          ...state,
          flags: flagsRecord(reign),
          entities: { reign, dynasty },
        },
        events,
      };
    });

    kernel.registerHandler('CHOOSE_LEGACY', (state, action) => {
      const reign = structuredClone(state.entities.reign);
      const dynasty = structuredClone(state.entities.dynasty);
      const applied = chooseLegacy(reign, action.payload.endingId);
      if (applied) {
        record(dynasty, reign);
      }
      const nextTick = state.tick + 1;
      return {
        nextState: {
          ...state,
          flags: flagsRecord(reign),
          entities: { reign, dynasty },
        },
        events: applied
          ? [
              {
                type: 'LEGACY_CHOSEN',
                data: { ending: reign.ending },
                tick: nextTick,
              },
            ]
          : [],
      };
    });
  },
};

export function createCrownHost(): EngineHost<CrownAction, CrownSnapshot> {
  return new EngineHost(crownDefinition);
}

export { computeStateChecksum };
