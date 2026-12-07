import {
  EngineHost,
  computeStateChecksum,
  type DeterministicPRNG,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
  type TopologyGraph,
} from '@nullbound/core';
import {
  act,
  advance,
  build,
  buildCityTopology,
  demolish,
  fresh,
  research,
  setTax,
  validCity,
  type Action,
  type City,
  type Kind,
  type Mode,
} from '../city';

export type SunwardAction =
  | EngineAction<'START_CITY', { scenario: number; mode: Mode; seed?: number }>
  | EngineAction<'HYDRATE_CITY', { city: City }>
  | EngineAction<'BUILD', { index: number; kind: Kind }>
  | EngineAction<'DEMOLISH', { index: number }>
  | EngineAction<'RESEARCH', { index: number }>
  | EngineAction<'SET_TAX', { value: number }>
  | EngineAction<'ADVANCE', Record<string, never>>;

export type SunwardEntities = {
  readonly city: City;
  readonly rngState: number;
};

export type SunwardSnapshot = EngineSnapshot<TopologyGraph, SunwardEntities>;

function makeSnapshot(
  seed: number,
  tick: number,
  city: City,
  prng: DeterministicPRNG,
): SunwardSnapshot {
  return {
    seed,
    tick,
    topology: buildCityTopology(city),
    entities: {
      city,
      rngState: prng.getState(),
    },
    flags: {
      scenario: city.scenario,
      mode: city.mode ?? 'campaign',
      status: city.status,
      month: city.month,
    },
  };
}

export function toSunwardAction(action: Action): SunwardAction {
  switch (action.type) {
    case 'build':
      return { type: 'BUILD', payload: { index: action.index!, kind: action.kind! } };
    case 'demolish':
      return { type: 'DEMOLISH', payload: { index: action.index! } };
    case 'research':
      return { type: 'RESEARCH', payload: { index: action.index! } };
    case 'tax':
      return { type: 'SET_TAX', payload: { value: action.value! } };
    case 'advance':
      return { type: 'ADVANCE', payload: {} };
  }
}

export const sunwardDefinition: GameDefinition<SunwardAction, SunwardSnapshot> = {
  id: 'sunward-city',
  version: '1',
  defaultSeed: 1,
  initialStateFactory(seed, prng) {
    const city: City = { ...fresh(0, 'campaign'), seed };
    return makeSnapshot(seed, 0, city, prng);
  },
  registerHandlers(kernel) {
    kernel.registerHandler('START_CITY', (state, action, prng) => {
      const scenario = Number.isInteger(action.payload.scenario)
        ? Math.max(0, Math.min(35, action.payload.scenario))
        : 0;
      const mode = action.payload.mode ?? 'campaign';
      const seed = action.payload.seed ?? state.seed;
      const city: City = { ...fresh(scenario, mode), seed };
      const tick = state.tick + 1;
      const events: EngineEvent[] = [
        { type: 'CITY_STARTED', data: { scenario, mode, seed }, tick },
      ];
      return { nextState: makeSnapshot(state.seed, tick, city, prng), events };
    });

    kernel.registerHandler('HYDRATE_CITY', (state, action, prng) => {
      const candidate = action.payload.city;
      const city = validCity(candidate)
        ? structuredClone(candidate)
        : state.entities.city;
      const tick = state.tick + 1;
      const events: EngineEvent[] = [
        {
          type: 'CITY_HYDRATED',
          data: { scenario: city.scenario, month: city.month, status: city.status },
          tick,
        },
      ];
      return { nextState: makeSnapshot(state.seed, tick, city, prng), events };
    });

    kernel.registerHandler('BUILD', (state, action, prng) => {
      const prev = state.entities.city;
      const nextCity = build(prev, action.payload.index, action.payload.kind);
      const tick = state.tick + 1;
      const changed = nextCity !== prev && nextCity.cells[action.payload.index]?.kind === action.payload.kind;
      const events: EngineEvent[] = changed
        ? [
            {
              type: 'PARCEL_BUILT',
              data: {
                index: action.payload.index,
                kind: action.payload.kind,
                cash: nextCity.cash,
                combo: nextCity.combo ?? 0,
              },
              tick,
            },
          ]
        : [{ type: 'ACTION_REJECTED', data: { action: 'BUILD' }, tick }];
      return { nextState: makeSnapshot(state.seed, tick, nextCity, prng), events };
    });

    kernel.registerHandler('DEMOLISH', (state, action, prng) => {
      const prev = state.entities.city;
      const nextCity = demolish(prev, action.payload.index);
      const tick = state.tick + 1;
      const events: EngineEvent[] =
        nextCity !== prev
          ? [{ type: 'PARCEL_DEMOLISHED', data: { index: action.payload.index }, tick }]
          : [{ type: 'ACTION_REJECTED', data: { action: 'DEMOLISH' }, tick }];
      return { nextState: makeSnapshot(state.seed, tick, nextCity, prng), events };
    });

    kernel.registerHandler('RESEARCH', (state, action, prng) => {
      const prev = state.entities.city;
      const nextCity = research(prev, action.payload.index);
      const tick = state.tick + 1;
      const events: EngineEvent[] =
        nextCity !== prev
          ? [{ type: 'POLICY_ADOPTED', data: { index: action.payload.index }, tick }]
          : [{ type: 'ACTION_REJECTED', data: { action: 'RESEARCH' }, tick }];
      return { nextState: makeSnapshot(state.seed, tick, nextCity, prng), events };
    });

    kernel.registerHandler('SET_TAX', (state, action, prng) => {
      const prev = state.entities.city;
      const nextCity = setTax(prev, action.payload.value);
      const tick = state.tick + 1;
      const events: EngineEvent[] = [
        { type: 'TAX_UPDATED', data: { tax: nextCity.tax }, tick },
      ];
      return { nextState: makeSnapshot(state.seed, tick, nextCity, prng), events };
    });

    kernel.registerHandler('ADVANCE', (state, _action, prng) => {
      const prev = state.entities.city;
      const nextCity = advance(prev);
      const tick = state.tick + 1;
      const events: EngineEvent[] = [];
      if (nextCity.month > prev.month) {
        events.push({
          type: 'MONTH_ADVANCED',
          data: {
            month: nextCity.month,
            cash: nextCity.cash,
            population: nextCity.population ?? 0,
            status: nextCity.status,
          },
          tick,
        });
      }
      if (prev.status === 'active' && nextCity.status === 'won') {
        events.push({ type: 'CHARTER_WON', data: { scenario: nextCity.scenario }, tick });
      } else if (prev.status === 'active' && nextCity.status === 'lost') {
        events.push({ type: 'CHARTER_LOST', data: { scenario: nextCity.scenario }, tick });
      }
      return { nextState: makeSnapshot(state.seed, tick, nextCity, prng), events };
    });
  },
};

export function createSunwardHost(seed = sunwardDefinition.defaultSeed): EngineHost<SunwardAction, SunwardSnapshot> {
  const host = new EngineHost(sunwardDefinition);
  host.boot(seed);
  return host;
}

export function dispatchLegacyAction(
  host: EngineHost<SunwardAction, SunwardSnapshot>,
  action: Action,
): SunwardSnapshot {
  return host.dispatch(toSunwardAction(action)).snapshot;
}

export function snapshotChecksum(snapshot: SunwardSnapshot): number {
  return computeStateChecksum(snapshot);
}

export { act };
