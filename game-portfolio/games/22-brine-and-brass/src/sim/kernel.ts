import {
  EngineHost,
  computeStateChecksum,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import {
  buy, equip, fallback, redive, release, settle, start, steer, step, turn, valid,
  type Expedition, type Save,
} from './rules';

export type BrineAction =
  | EngineAction<'START', { seed: number; region: number; commission: number; mode: Expedition['mode'] }>
  | EngineAction<'IMPORT_SAVE', { save: Save }>
  | EngineAction<'STEER', { position: number; acknowledge?: boolean }>
  | EngineAction<'STEP', { hold: boolean }>
  | EngineAction<'BANK', { day: string }>
  | EngineAction<'BUY' | 'EQUIP', { id: number }>
  | EngineAction<'SETTINGS', { key: keyof Save['settings']; value: boolean }>
  | EngineAction<'RESTART' | 'SURFACE' | 'RELEASE' | 'REDIVE', Record<string, never>>;

export type BrineSnapshot = EngineSnapshot<null, Save> & { readonly randomState: number };

function progressOnly(saved: Save): Save {
  const progress = structuredClone(saved);
  delete progress.kernel;
  return progress;
}

export const brineDefinition: GameDefinition<BrineAction, BrineSnapshot> = {
  id: '22-brine-and-brass',
  version: '1',
  defaultSeed: 22022,
  initialStateFactory: (seed, prng) => ({
    seed, tick: 0, topology: null, flags: {}, entities: fallback(), randomState: prng.getState(),
  }),
  registerHandlers(kernel) {
    const types: BrineAction['type'][] = [
      'START', 'IMPORT_SAVE', 'STEER', 'STEP', 'BANK', 'BUY', 'EQUIP',
      'SETTINGS', 'RESTART', 'SURFACE', 'RELEASE', 'REDIVE',
    ];
    for (const type of types) kernel.registerHandler(type, (state, action, prng) => {
      let data = structuredClone(state.entities);
      const r = data.run;
      const events: EngineEvent[] = [];
      switch (action.type) {
        case 'IMPORT_SAVE':
          if (!valid(action.payload.save)) throw new Error('Invalid Brine & Brass progress');
          data = progressOnly(action.payload.save);
          // Legacy fish positions are already saved; never regenerate an active sea.
          // Subsequent START and REDIVE actions reset the stream to their own seed.
          prng.setState(data.run?.seed ?? state.seed);
          break;
        case 'START': {
          const { seed, region, commission, mode } = action.payload;
          data.run = start(seed, region, mode === 'daily' ? [] : data.loadout, commission, mode, prng);
          break;
        }
        case 'RESTART':
          if (r) data.run = start(r.seed, r.region, r.mode === 'daily' ? [] : data.loadout, r.commission, r.mode, prng);
          break;
        case 'STEER':
          if (r) {
            steer(r, action.payload.position);
            if (action.payload.acknowledge) data.seen = true;
          }
          break;
        case 'STEP':
          if (r) {
            const before = r.phase;
            step(r, action.payload.hold);
            if (before !== 'lost' && r.phase === 'lost') data.stats.lost++;
          }
          break;
        case 'SURFACE':
          if (r) turn(r);
          break;
        case 'RELEASE':
          if (r) release(r);
          break;
        case 'REDIVE':
          if (r) data.run = redive(r, prng) ?? r;
          break;
        case 'BANK':
          if (r?.phase === 'landed' && !r.banked) {
            const earned = settle(data, true, action.payload.day);
            events.push({ type: 'BANKED', data: { earned }, tick: state.tick + 1 });
            data.run = null;
          }
          break;
        case 'BUY':
          buy(data, action.payload.id);
          break;
        case 'EQUIP':
          equip(data, action.payload.id);
          break;
        case 'SETTINGS':
          data.settings[action.payload.key] = action.payload.value;
          break;
      }
      return {
        nextState: { ...state, entities: data, randomState: prng.getState() },
        events,
      };
    });
  },
};

export function createBrineHost(seed = brineDefinition.defaultSeed) {
  const host = new EngineHost(brineDefinition);
  host.boot(seed);
  return host;
}

/** A bad or stale optional checkpoint must never erase validated version-2 progress. */
export function restoreBrineHost(saved: Save) {
  const progress = progressOnly(saved);
  if (typeof saved.kernel === 'string') {
    try {
      const host = createBrineHost();
      const state = host.load(saved.kernel);
      if (
        valid(state.entities) &&
        Number.isInteger(state.randomState) && state.randomState >= 0 && state.randomState <= 0xffffffff &&
        computeStateChecksum(state) === computeStateChecksum({ ...state, entities: progress })
      ) return host;
    } catch { /* Import the independently validated legacy data below. */ }
  }
  const host = createBrineHost(progress.run?.seed);
  host.dispatch({ type: 'IMPORT_SAVE', payload: { save: progress } });
  return host;
}
