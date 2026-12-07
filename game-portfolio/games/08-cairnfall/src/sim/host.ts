import {
  EngineHost,
  computeStateChecksum,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import { fresh, valid, trials, type Trial, type BodySave, type PhysicsEvent } from './state';

/** Matter stays outside the kernel. Each native 60 Hz step supplies plain observations. */
export type BodyObservation = BodySave & {
  id: number;
  speed: number;
  angularSpeed: number;
  bounds: { min: { x: number; y: number }; max: { x: number; y: number } };
};
export type StoneTracking = { rest: number; settled: boolean; impacted: boolean };
export type CairnSave = Trial & { kernel: string };
export type CairnAction =
  | EngineAction<'START', { trial: number }>
  | EngineAction<'IMPORT_LEGACY', { trial: Trial }>
  | EngineAction<'DROP', { body: BodySave }>
  | EngineAction<'STEP', { bodies: BodyObservation[] }>;
export type CairnSnapshot = EngineSnapshot<
  null,
  {
    trial: Trial;
    tracking: Record<number, StoneTracking>;
    nextStoneId: number;
  }
> & { readonly flags: { readonly rngState: number } };

const emptyTracking = (): StoneTracking => ({ rest: 0, settled: false, impacted: false });
const bodySave = (b: BodySave): BodySave => ({
  id: b.id,
  x: b.x,
  y: b.y,
  a: b.a,
  vx: b.vx,
  vy: b.vy,
  av: b.av,
  w: b.w,
  h: b.h,
  shape: b.shape,
});

function importTrial(value: Trial): CairnSnapshot['entities'] {
  if (!valid(value)) throw new Error('Invalid saved trial.');
  const trial = structuredClone(value) as Partial<CairnSave> & Trial;
  // The checkpoint is a storage envelope, never part of its own simulation state.
  delete trial.kernel;
  trial.bodies = trial.bodies.map((b, i) => bodySave({ ...b, id: b.id ?? i + 1 }));
  const ids = trial.bodies.map((b) => b.id!);
  if (new Set(ids).size !== ids.length || ids.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    throw new Error('Invalid stone identifiers.');
  }
  return {
    trial,
    tracking: Object.fromEntries(ids.map((id) => [id, emptyTracking()])),
    nextStoneId: Math.max(0, ...ids) + 1,
  };
}

function checkBody(b: BodySave) {
  if (
    !b ||
    !['x', 'y', 'a', 'vx', 'vy', 'av', 'w', 'h'].every((key) =>
      Number.isFinite(b[key as keyof BodySave]),
    ) ||
    b.w <= 0 ||
    b.h <= 0 ||
    !['slab', 'pillar', 'keystone', 'wedge'].includes(b.shape)
  ) {
    throw new Error('Invalid physics observation.');
  }
}

/** Pure scoring/objective rules. No solver, wall clock, renderer, or browser imports. */
function step(state: CairnSnapshot, observations: BodyObservation[]) {
  const old = state.entities;
  if (
    observations.length !== old.trial.bodies.length ||
    observations.some((b, i) => b.id !== old.trial.bodies[i].id)
  )
    throw new Error('Physics observation order changed.');
  for (const b of observations) {
    checkBody(b);
    if (
      ![
        b.speed,
        b.angularSpeed,
        b.bounds?.min.x,
        b.bounds?.min.y,
        b.bounds?.max.x,
        b.bounds?.max.y,
      ].every(Number.isFinite)
    ) {
      throw new Error('Invalid physics observation.');
    }
  }
  const trial = { ...old.trial, medals: [...old.trial.medals] };
  const tracking = Object.fromEntries(
    Object.entries(old.tracking).map(([id, t]) => [id, { ...t }]),
  );
  const events: PhysicsEvent[] = [];
  for (const b of observations) {
    const t = tracking[b.id];
    if (!t.impacted && b.y > 160 && b.speed < 1.2 && b.vy < 1.0) {
      t.impacted = true;
      events.push({ type: 'impact', x: b.x, y: b.y });
    }
    if (b.y > 530) {
      delete tracking[b.id];
      trial.combo = 0;
      events.push({ type: 'fall', x: b.x, y: 500 });
    }
  }
  const stones = observations.filter((b) => b.y <= 530);
  let stable = 0;
  for (const b of stones) {
    const t = tracking[b.id];
    const ok = b.y < 435 && b.speed < 0.15 && Math.abs(b.angularSpeed) < 0.02;
    t.rest = ok ? t.rest + 1 : 0;
    if (t.rest === 0) t.settled = false;
    if (t.rest >= 120) {
      stable++;
      if (!t.settled) {
        t.settled = true;
        const nextCombo = (trial.combo ?? 0) + 1;
        trial.combo = nextCombo;
        trial.maxCombo = Math.max(trial.maxCombo ?? 0, nextCombo);
        const pts = 10 * nextCombo + Math.abs(trial.gust) * 5;
        trial.score += pts;
        events.push({ type: 'settle', x: b.x, y: b.y, combo: nextCombo, points: pts });
      }
    }
  }
  trial.stable = stable;
  trial.score = Math.max(trial.score, stable * 10);
  trial.bodies = stones.map(bodySave);
  const bodies = stones.filter((b) => tracking[b.id].rest >= 120);
  const xs = bodies.map((b) => b.x);
  const roof = bodies.find(
    (b) => b.bounds.min.x < 191 && b.bounds.max.x > 229 && b.bounds.max.y < 395,
  );
  const doorwayClear =
    !!roof &&
    bodies
      .filter((b) => b !== roof)
      .every(
        (b) =>
          b.bounds.max.x <= 192 || b.bounds.min.x >= 228 || b.bounds.max.y <= roof.bounds.max.y,
      );
  const bridged = bodies.some((b) => b.bounds.min.x < 174 && b.bounds.max.x > 246 && b.y < 420);
  const tilted = bodies.some((b) => Math.abs(b.a) > 0.075 && Math.abs(b.a) < 0.45);
  const objective =
    stable >= trial.target &&
    (trial.objective === 'stack' ||
      (trial.objective === 'offset' &&
        (trial.trial % 2 ? xs.every((x) => x < 190) : xs.every((x) => x > 230))) ||
      (trial.objective === 'lean' && tilted) ||
      (trial.objective === 'span' && bridged) ||
      (trial.objective === 'shelter' && doorwayClear));
  if (objective) {
    trial.ended = 'won';
    const spare = trial.stones * 25;
    trial.spareBonus = spare;
    trial.score += spare;
    trial.unlocked = Math.max(trial.unlocked, Math.min(trials.length, trial.trial + 1));
    if (!trial.medals.includes(trial.trial)) trial.medals.push(trial.trial);
    events.push({ type: 'win', x: 210, y: 260, points: spare });
  } else if (trial.stones === 0 && stones.every((b) => tracking[b.id].rest >= 120)) {
    trial.ended = 'lost';
    events.push({ type: 'loss', x: 210, y: 260 });
  }
  return { entities: { trial, tracking, nextStoneId: old.nextStoneId }, events };
}

const definition: GameDefinition<CairnAction, CairnSnapshot> = {
  id: 'cairnfall',
  version: '1',
  defaultSeed: 8,
  initialStateFactory: (seed, prng) => ({
    seed,
    tick: 0,
    topology: null,
    entities: importTrial(fresh()),
    // Authored trials consume no random draws. Persist the host-owned stream nonetheless.
    flags: { rngState: prng.getState() },
  }),
  registerHandlers(kernel) {
    for (const type of ['START', 'IMPORT_LEGACY', 'DROP', 'STEP'] as const) {
      kernel.registerHandler(type, (state, action, prng) => {
        let entities = state.entities;
        const events: EngineEvent[] = [];
        switch (action.type) {
          case 'START': {
            const trial = action.payload.trial;
            if (!Number.isInteger(trial) || trial < 1 || trial > trials.length) {
              throw new RangeError('Invalid trial selection.');
            }
            entities = importTrial({
              ...fresh(trial),
              unlocked: Math.max(entities.trial.unlocked, trial),
              medals: [...entities.trial.medals],
            });
            break;
          }
          case 'IMPORT_LEGACY':
            entities = importTrial(action.payload.trial);
            break;
          case 'DROP': {
            if (entities.trial.ended || entities.trial.stones <= 0) break;
            checkBody(action.payload.body);
            const id = entities.nextStoneId;
            entities = {
              trial: {
                ...entities.trial,
                stones: entities.trial.stones - 1,
                bodies: [...entities.trial.bodies, bodySave({ ...action.payload.body, id })],
              },
              tracking: { ...entities.tracking, [id]: emptyTracking() },
              nextStoneId: id + 1,
            };
            break;
          }
          case 'STEP': {
            if (entities.trial.ended) break;
            const result = step(state, action.payload.bodies);
            entities = result.entities;
            events.push(
              ...result.events.map((event) => ({
                type: event.type,
                data: event,
                tick: state.tick + 1,
              })),
            );
            break;
          }
        }
        return { nextState: { ...state, entities, flags: { rngState: prng.getState() } }, events };
      });
    }
  },
};

export function createCairnHost(seed = 8) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new RangeError('Invalid run seed.');
  const host = new EngineHost(definition);
  host.boot(seed);
  return host;
}

export function restoreCairnHost(run: Trial, checkpoint?: string, seed = 8) {
  const imported = importTrial(run);
  const host = createCairnHost(seed);
  if (typeof checkpoint === 'string') {
    try {
      const state = host.load(checkpoint);
      const { trial, tracking, nextStoneId } = state.entities;
      if (
        !valid(trial) ||
        state.topology !== null ||
        !Number.isInteger(state.seed) ||
        state.seed < 0 ||
        state.seed > 0xffffffff ||
        !Number.isInteger(state.flags?.rngState) ||
        state.flags.rngState < 0 ||
        state.flags.rngState > 0xffffffff ||
        !Number.isSafeInteger(nextStoneId) ||
        nextStoneId <= Math.max(0, ...trial.bodies.map((b) => b.id ?? 0)) ||
        Object.keys(tracking).length !== trial.bodies.length ||
        trial.bodies.some((b) => {
          const t = tracking[b.id!];
          return (
            !t ||
            !Number.isSafeInteger(t.rest) ||
            t.rest < 0 ||
            typeof t.settled !== 'boolean' ||
            typeof t.impacted !== 'boolean'
          );
        }) ||
        computeStateChecksum(state) !==
          computeStateChecksum({ ...state, entities: { ...state.entities, trial: imported.trial } })
      ) {
        throw new Error('Saved trial and checkpoint do not match.');
      }
      return host;
    } catch {
      // Preserve the validated version-4 trial when a checkpoint is missing or damaged.
      host.boot(seed);
    }
  }
  host.dispatch({ type: 'IMPORT_LEGACY', payload: { trial: imported.trial } });
  return host;
}
