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
  chooseBand,
  fresh,
  openGate,
  registerHit,
  registerStorm,
  stations,
  tickMission,
  type Save,
  type Snapshot,
  type TableEvent,
} from './rules';

export type RicochetState = EngineSnapshot<null, Save>;

export type StartStationPayload = {
  station: number;
  mode: Save['mode'];
  career?: Partial<
    Pick<
      Save,
      'unlocked' | 'tuned' | 'circuits' | 'daily' | 'chain' | 'bestChain' | 'best' | 'settings'
    >
  >;
};

export type StepObservationPayload = {
  events: readonly TableEvent[];
  drainedCount: number;
  physics: Snapshot | null;
  dayKey?: string;
};

export type RicochetAction =
  | EngineAction<'START_STATION', StartStationPayload>
  | EngineAction<'HYDRATE_SAVE', { save: Save }>
  | EngineAction<'STEP_OBSERVATION', StepObservationPayload>
  | EngineAction<'SET_SETTINGS', { settings: Save['settings'] }>;

export function seedFromDayKey(dayKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dayKey.length; i++) {
    h ^= dayKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

export function pickDailyStation(dayKey: string): number {
  const rng = new DeterministicPRNG(seedFromDayKey(dayKey));
  return rng.nextInt(0, stations.length - 1);
}

export function applyPhysicsObservation(
  current: Save,
  payload: StepObservationPayload,
  nextTick: number,
): { nextSave: Save; events: EngineEvent[] } {
  const nextSave = structuredClone(current);
  const events: EngineEvent[] = [];

  if (nextSave.ended) {
    return { nextSave, events };
  }

  for (let i = 0; i < payload.drainedCount; i++) {
    nextSave.streak = 0;
    nextSave.streakTimer = 0;
    nextSave.cleanChain = 0;
    nextSave.lives = Math.max(0, nextSave.lives - 1);
    events.push({ type: 'DRAINED', data: { lives: nextSave.lives }, tick: nextTick });
    if (nextSave.lives === 0) {
      nextSave.ended = 'lost';
    }
  }

  tickMission(nextSave);

  for (const e of payload.events) {
    if (e.type === 'relay') {
      registerHit(
        nextSave,
        e.relay,
        100 * Math.max(1, nextSave.mission),
        e.carrier,
        payload.dayKey,
      );
      events.push({ type: 'RELAY', data: { relay: e.relay, carrier: e.carrier }, tick: nextTick });
    } else if (e.type === 'gate') {
      openGate(nextSave, e.key);
      events.push({ type: 'GATE', data: { key: e.key }, tick: nextTick });
    } else if (e.type === 'storm') {
      registerStorm(nextSave);
      events.push({ type: 'STORM', data: {}, tick: nextTick });
    } else {
      chooseBand(nextSave, e.type);
      events.push({ type: 'CHOICE', data: { band: e.type }, tick: nextTick });
    }
  }

  nextSave.physics = payload.physics ? structuredClone(payload.physics) : null;

  if (nextSave.ended && !current.ended) {
    events.push({
      type: 'ENDED',
      data: { outcome: nextSave.ended, score: nextSave.score },
      tick: nextTick,
    });
  }

  return { nextSave, events };
}

export const ricochetDefinition: GameDefinition<RicochetAction, RicochetState> = {
  id: 'ricochet-radio',
  version: '2',
  defaultSeed: 21,
  initialStateFactory: (seed) => ({
    seed,
    tick: 0,
    topology: null,
    flags: {},
    entities: fresh(0),
  }),
  registerHandlers(kernel) {
    kernel.registerHandler('START_STATION', (state, action) => {
      const { station, mode, career } = action.payload;
      const clampedStation = Math.max(0, Math.min(stations.length - 1, Math.trunc(station)));
      const prev = state.entities;
      const next: Save = {
        ...fresh(clampedStation),
        unlocked: career?.unlocked ?? prev.unlocked,
        tuned: career?.tuned ?? prev.tuned,
        circuits: career?.circuits ? [...career.circuits] : [...prev.circuits],
        daily: career?.daily ? { ...career.daily } : { ...prev.daily },
        chain:
          career?.chain ??
          (mode === 'endless' && prev.mode === 'endless' && prev.ended === 'won'
            ? prev.chain + 1
            : 0),
        bestChain: career?.bestChain ?? prev.bestChain,
        active: true,
        best: career?.best ? [...career.best] : [...prev.best],
        settings: career?.settings ? { ...career.settings } : { ...prev.settings },
        mode,
      };
      return {
        nextState: {
          ...state,
          topology: null,
          entities: next,
        },
        events: [
          {
            type: 'STATION_STARTED',
            data: { station: clampedStation, mode },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('HYDRATE_SAVE', (state, action) => {
      const next = structuredClone(action.payload.save);
      return {
        nextState: {
          ...state,
          topology: null,
          entities: next,
        },
        events: [
          {
            type: 'SAVE_HYDRATED',
            data: { station: next.station, mode: next.mode },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('STEP_OBSERVATION', (state, action) => {
      const { nextSave, events } = applyPhysicsObservation(
        state.entities,
        action.payload,
        state.tick + 1,
      );
      return {
        nextState: {
          ...state,
          topology: null,
          entities: nextSave,
        },
        events,
      };
    });

    kernel.registerHandler('SET_SETTINGS', (state, action) => {
      const next = structuredClone(state.entities);
      next.settings = { ...action.payload.settings };
      return {
        nextState: {
          ...state,
          topology: null,
          entities: next,
        },
        events: [
          {
            type: 'SETTINGS_UPDATED',
            data: { ...next.settings },
            tick: state.tick + 1,
          },
        ],
      };
    });
  },
};

export function createRicochetHost(seed = ricochetDefinition.defaultSeed): EngineHost<
  RicochetAction,
  RicochetState
> {
  const host = new EngineHost(ricochetDefinition);
  host.boot(seed);
  return host;
}

export function saveChecksum(state: RicochetState): number {
  return computeStateChecksum(state);
}
