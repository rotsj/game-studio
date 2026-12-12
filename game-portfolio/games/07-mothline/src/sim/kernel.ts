import {
  DeterministicPRNG,
  EngineHost,
  computeStateChecksum,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import {
  gardens,
  initial,
  medal,
  place,
  release,
  sell,
  tick,
  upgrade,
  validGarden,
  type Contact,
  type Garden,
  type Lamp,
} from '../rules';

export type MothlineAction =
  | EngineAction<'START_GARDEN', { garden: number }>
  | EngineAction<'HYDRATE_GARDEN', { garden: Garden }>
  | EngineAction<'PLACE_LAMP', { slot: number; kind: Lamp['kind'] }>
  | EngineAction<'UPGRADE_LAMP', { slot: number; branch?: Lamp['branch'] }>
  | EngineAction<'SELL_LAMP', { slot: number }>
  | EngineAction<'RELEASE_WAVE', { risk: boolean }>
  | EngineAction<'TICK', { dt: number }>;

export type MothlineSnapshot = EngineSnapshot<null, Garden>;

export const MOTHLINE_DEFAULT_SEED = 7;

function clampGardenIndex(garden: number): number {
  if (!Number.isInteger(garden)) return 0;
  return Math.max(0, Math.min(gardens.length - 1, garden));
}

function transitionEvents(prev: Garden, next: Garden, nextTick: number): EngineEvent[] {
  const events: EngineEvent[] = [];
  if (next.kills > prev.kills) {
    events.push({
      type: 'MOTH_KILLED',
      data: {
        count: next.kills - prev.kills,
        chain: next.chain ?? 0,
        score: next.score ?? 0,
      },
      tick: nextTick,
    });
  }
  if (next.health < prev.health) {
    events.push({
      type: 'GLASS_BREACHED',
      data: {
        count: prev.health - next.health,
        health: next.health,
      },
      tick: nextTick,
    });
  }
  if (prev.status === 'wave' && next.status !== 'wave') {
    if (next.status === 'build') {
      events.push({
        type: 'WAVE_CLEARED',
        data: {
          wave: next.wave,
          waveBonus: next.waveBonus ?? 0,
          energy: next.energy,
        },
        tick: nextTick,
      });
    } else if (next.status === 'win') {
      events.push({
        type: 'GARDEN_WON',
        data: {
          garden: next.garden,
          medal: medal(next),
          score: next.score ?? 0,
        },
        tick: nextTick,
      });
    } else if (next.status === 'loss') {
      events.push({
        type: 'GARDEN_LOST',
        data: {
          garden: next.garden,
          wave: next.wave,
          remaining: next.moths.length,
        },
        tick: nextTick,
      });
    }
  }
  return events;
}

function definition(
  observe?: (contact: Contact) => void,
): GameDefinition<MothlineAction, MothlineSnapshot> {
  return {
    id: 'mothline',
    version: '3',
    defaultSeed: MOTHLINE_DEFAULT_SEED,
    initialStateFactory(seed: number, _prng: DeterministicPRNG): MothlineSnapshot {
      const garden = initial(0);
      return {
        seed,
        tick: 0,
        topology: null,
        entities: garden,
        flags: {
          garden: garden.garden,
          status: garden.status,
        },
      };
    },
    registerHandlers(kernel) {
      kernel.registerHandler('START_GARDEN', (state, action) => {
        const gardenIndex = clampGardenIndex(action.payload.garden);
        const next = initial(gardenIndex);
        const nextTick = state.tick + 1;
        return {
          nextState: {
            ...state,
            entities: next,
            flags: { garden: next.garden, status: next.status },
          },
          events: [
            {
              type: 'GARDEN_STARTED',
              data: { garden: next.garden },
              tick: nextTick,
            },
          ],
        };
      });

      kernel.registerHandler('HYDRATE_GARDEN', (state, action) => {
        const candidate = action.payload.garden;
        if (!validGarden(candidate)) {
          return { nextState: state, events: [] };
        }
        const nextTick = state.tick + 1;
        return {
          nextState: {
            ...state,
            entities: candidate,
            flags: { garden: candidate.garden, status: candidate.status },
          },
          events: [
            {
              type: 'GARDEN_HYDRATED',
              data: { garden: candidate.garden, status: candidate.status },
              tick: nextTick,
            },
          ],
        };
      });

      kernel.registerHandler('PLACE_LAMP', (state, action) => {
        const prev = state.entities;
        const next = place(prev, action.payload.slot, action.payload.kind);
        if (next === prev) {
          return { nextState: state, events: [] };
        }
        const nextTick = state.tick + 1;
        return {
          nextState: {
            ...state,
            entities: next,
            flags: { garden: next.garden, status: next.status },
          },
          events: [
            {
              type: 'LAMP_PLACED',
              data: { slot: action.payload.slot, kind: action.payload.kind },
              tick: nextTick,
            },
          ],
        };
      });

      kernel.registerHandler('UPGRADE_LAMP', (state, action) => {
        const prev = state.entities;
        const next = upgrade(prev, action.payload.slot, action.payload.branch);
        if (next === prev) {
          return { nextState: state, events: [] };
        }
        const upgraded = next.lamps.find((l) => l.slot === action.payload.slot);
        const nextTick = state.tick + 1;
        return {
          nextState: {
            ...state,
            entities: next,
            flags: { garden: next.garden, status: next.status },
          },
          events: upgraded
            ? [
                {
                  type: 'LAMP_UPGRADED',
                  data: {
                    slot: upgraded.slot,
                    level: upgraded.level,
                    branch: upgraded.branch,
                  },
                  tick: nextTick,
                },
              ]
            : [],
        };
      });

      kernel.registerHandler('SELL_LAMP', (state, action) => {
        const prev = state.entities;
        const next = sell(prev, action.payload.slot);
        if (next === prev) {
          return { nextState: state, events: [] };
        }
        const nextTick = state.tick + 1;
        return {
          nextState: {
            ...state,
            entities: next,
            flags: { garden: next.garden, status: next.status },
          },
          events: [
            {
              type: 'LAMP_SOLD',
              data: { slot: action.payload.slot },
              tick: nextTick,
            },
          ],
        };
      });

      kernel.registerHandler('RELEASE_WAVE', (state, action) => {
        const prev = state.entities;
        const next = release(prev, action.payload.risk);
        if (next === prev) {
          return { nextState: state, events: [] };
        }
        const nextTick = state.tick + 1;
        return {
          nextState: {
            ...state,
            entities: next,
            flags: { garden: next.garden, status: next.status },
          },
          events: [
            {
              type: 'WAVE_RELEASED',
              data: {
                wave: next.wave,
                risk: Boolean(next.risk),
                mothCount: next.moths.length,
              },
              tick: nextTick,
            },
          ],
        };
      });

      kernel.registerHandler('TICK', (state, action) => {
        const prev = state.entities;
        const next = tick(prev, action.payload.dt, observe);
        if (next === prev) {
          return { nextState: state, events: [] };
        }
        const nextTick = state.tick + 1;
        return {
          nextState: {
            ...state,
            entities: next,
            flags: { garden: next.garden, status: next.status },
          },
          events: transitionEvents(prev, next, nextTick),
        };
      });
    },
  };
}
export const mothlineDefinition = definition();

export function createMothlineHost(
  seed = MOTHLINE_DEFAULT_SEED,
  observe?: (contact: Contact) => void,
): EngineHost<MothlineAction, MothlineSnapshot> {
  const host = new EngineHost(observe ? definition(observe) : mothlineDefinition);
  host.boot(seed);
  return host;
}

export { computeStateChecksum, DeterministicPRNG, EngineHost };
