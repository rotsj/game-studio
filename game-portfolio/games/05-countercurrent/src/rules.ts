import {
  DeterministicPRNG,
  EngineHost,
  computeStateChecksum,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';

export { DeterministicPRNG, EngineHost, computeStateChecksum };

export type Grammar = 'slalom' | 'fork' | 'rapids';
export type Gate = {
  z: number;
  x: number;
  width: number;
  route?: 'port' | 'starboard';
  safeX?: number;
  safeWidth?: number;
};
export type Hazard = {
  z: number;
  x: number;
  range: number;
  phase: number;
  kind: 'barge' | 'buoy' | 'breaker';
};
export type Course = {
  name: string;
  subtitle: string;
  title: string;
  modifier: string;
  grammar: Grammar;
  length: number;
  timeLimit: number;
  gates: Gate[];
  rocks: { z: number; x: number }[];
  hazards: Hazard[];
  current: number;
  gold: number;
  palette: string[];
};
const names = [
  'Harbor Wake',
  'Signal Cut',
  'Cinder Swerve',
  'North Fork',
  'Turbine Run',
  'Whitecap Mile',
  'Splitwater',
  'Steel Mouth',
  'Sluice Ghost',
  'Breaker Bay',
  'Redline Canal',
  'Night Rapids',
  'Twin Locks',
  'Gale Bridge',
  'Floodplain',
  'Iron Estuary',
  'Final Current',
  'Renegade Loop',
];
const grammarFor = (i: number): Grammar => (['slalom', 'fork', 'rapids'] as Grammar[])[i % 3];
function buildCourse(i: number): Course {
  const grammar = grammarFor(i),
    count = 8 + Math.floor(i / 3),
    length = 360 + i * 14;
  const gates = Array.from({ length: count }, (_, j) => {
    const z = 48 + j * ((length - 82) / (count - 1));
    if (grammar === 'fork') {
      const route: 'port' | 'starboard' = (j + i) % 2 ? 'port' : 'starboard';
      // The fast and safe lanes use the same bounds as the renderer. Keep a
      // physical water gap between them so the visible lane choice is honest.
      return {
        z,
        x: route === 'port' ? -0.82 : 0.82,
        width: 0.36,
        route,
        safeX: 0,
        safeWidth: 0.4,
      };
    }
    return {
      z,
      x: j === 0 ? (i % 2 ? 0.22 : -0.16) : Math.sin(j * 1.61 + i * 0.47) * 1.05,
      width: grammar === 'rapids' ? 0.64 : 0.6,
    };
  });
  const titles = ['OPEN WATER', 'CROSS CURRENT', 'WHITE LINE'];
  return {
    name: names[i],
    title: titles[i % 3],
    modifier:
      grammar === 'fork' ? 'FAST LANES PAY' : grammar === 'rapids' ? 'HULL MATTERS' : 'CHAIN GATES',
    subtitle:
      grammar === 'slalom'
        ? 'Link clean gates to charge the foil.'
        : grammar === 'fork'
          ? 'Take the side line for speed and score.'
          : 'Keep the wake clean through rough water.',
    grammar,
    length,
    // Early heats allow a careful clean line. Later reaches are deliberately
    // tighter: chaining gates into a surge becomes the reliable way through.
    timeLimit: [32, 29, 45, 35, 25, 55, 30, 25, 33, 34, 27, 35, 37, 31, 37, 41, 37, 40][i],
    gates,
    rocks: Array.from({ length: 3 + Math.floor(i / 5) }, (_, j) => ({
      z: 104 + j * 92,
      x: (j % 2 ? 1 : -1) * 1.55,
    })),
    hazards: Array.from({ length: 1 + Math.floor(i / 6) }, (_, j) => ({
      z: 150 + j * 130,
      x: j % 2 ? -1.15 : 1.15,
      range: 0.42,
      phase: i * 0.73 + j,
      kind: (['barge', 'buoy', 'breaker'] as const)[(i + j) % 3],
    })),
    current: 0.12 + i * 0.008,
    gold: 31 + Math.floor(i / 3) * 2,
    palette: i % 2 ? ['#173d3b', '#6e9585'] : ['#314641', '#90a77b'],
  };
}
export const courses = Array.from({ length: 18 }, (_, i) => buildCourse(i));
export type Hull = 'dart' | 'bulwark' | 'drifter';
export const hulls: Record<
  Hull,
  { label: string; detail: string; handling: number; armor: number; seam: number }
> = {
  dart: {
    label: 'DART',
    detail: 'fast seam gain, little armor',
    handling: 1.2,
    armor: 3,
    seam: 1.35,
  },
  bulwark: {
    label: 'BULWARK',
    detail: 'five strikes, slow turn',
    handling: 0.76,
    armor: 5,
    seam: 0.78,
  },
  drifter: { label: 'DRIFTER', detail: 'stable fork lines', handling: 0.96, armor: 4, seam: 1 },
};
export type RaceEvent = '' | 'gate' | 'perfect' | 'miss' | 'hit' | 'boost' | 'finish';
export type Race = {
  version: 4;
  course: number;
  hullType: Hull;
  z: number;
  x: number;
  velocity: number;
  speed: number;
  hull: number;
  gates: number;
  nextGate: number;
  time: number;
  cooldown: number;
  status: 'race' | 'win' | 'loss';
  reason: string;
  seed: number;
  routeHits: number;
  forkCommit: 'fast' | 'safe' | '';
  combo: number;
  bestCombo: number;
  score: number;
  charge: number;
  boosting: boolean;
  event: RaceEvent;
};
export const initial = (course = 0, seed = 0, hullType: Hull = 'drifter'): Race => ({
  version: 4,
  course,
  hullType,
  z: 0,
  x: 0,
  velocity: 0,
  speed: 12,
  hull: hulls[hullType].armor,
  gates: 0,
  nextGate: 0,
  time: 0,
  cooldown: 0,
  status: 'race',
  reason: '',
  seed,
  routeHits: 0,
  forkCommit: '',
  combo: 0,
  bestCombo: 0,
  score: 0,
  charge: 0,
  boosting: false,
  event: '',
});
export function gateX(r: Race, g: Gate) {
  return g.x + (r.seed ? Math.sin(r.seed * 0.17 + g.z) * 0.13 : 0);
}
/** Keep both fork lanes on the same seeded current offset. */
export function safeGateX(r: Race, g: Gate) {
  return (g.safeX ?? 0) + (gateX(r, g) - g.x);
}
export function hazardX(r: Race, h: Hazard) {
  return (
    h.x + Math.sin(r.time * (h.kind === 'barge' ? 1.15 : 2.2) + h.phase + r.seed * 0.01) * h.range
  );
}
export function currentAt(r: Race) {
  const c = courses[r.course];
  return (
    Math.sin(r.z * 0.042 + r.course) * c.current +
    (c.grammar === 'rapids' ? Math.sin(r.z * 0.13) * 0.08 : 0)
  );
}
export const requiredGates = (course: Course) =>
  Math.ceil(course.gates.length * (course.grammar === 'rapids' ? 0.7 : 0.82));
export const requiredRoutes = (course: Course) =>
  course.grammar === 'fork' ? Math.ceil(course.gates.length * 0.5) : 0;
const short = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} short`;
export function qualification(r: Race) {
  const c = courses[r.course];
  if (r.gates < requiredGates(c)) return short(requiredGates(c) - r.gates, 'gate');
  if (r.routeHits < requiredRoutes(c)) return short(requiredRoutes(c) - r.routeHits, 'fast line');
  if (c.grammar === 'rapids' && r.hull < 2) return short(2 - r.hull, 'hull bar');
  return '';
}
export function step(r: Race, input: number, dt = 1 / 60, wantsBoost = false): Race {
  if (r.status !== 'race' || dt <= 0) return r;
  dt = Math.min(dt, 0.05);
  const c = courses[r.course],
    t = hulls[r.hullType],
    boost = wantsBoost && r.charge > 0;
  const velocity =
    (r.velocity +
      (Math.max(-1, Math.min(1, input)) * (boost ? 7.4 : 6) * t.handling + currentAt(r)) * dt) *
    Math.pow(boost ? 0.045 : 0.075, dt);
  const x = Math.max(-1.95, Math.min(1.95, r.x + velocity * dt));
  const seam = Math.sin(r.z * 0.035 + r.course * 0.7) * 0.65;
  let speed = Math.min(
    boost ? 30 : 25,
    Math.max(
      8,
      r.speed + ((Math.abs(x - seam) < 0.52 ? 2.1 * t.seam : -0.95) + (boost ? 5.5 : 0)) * dt,
    ),
  );
  const z = r.z + speed * dt;
  let hull = r.hull,
    cooldown = Math.max(0, r.cooldown - dt),
    gates = r.gates,
    nextGate = r.nextGate,
    routeHits = r.routeHits,
    forkCommit = r.forkCommit,
    combo = r.combo,
    bestCombo = r.bestCombo,
    score = r.score,
    charge = Math.max(0, r.charge - (boost ? 25 * dt : 0)),
    reason = '',
    event: RaceEvent = boost ? 'boost' : '';
  const hazardHit = c.hazards.some(
    (h) =>
      r.z < h.z + 1 &&
      z >= h.z - 1 &&
      Math.abs(x - hazardX(r, h)) < (h.kind === 'barge' ? 0.42 : 0.3),
  );
  if (
    cooldown === 0 &&
    (Math.abs(x) > (boost ? 1.64 : 1.74) ||
      hazardHit ||
      c.rocks.some((k) => r.z < k.z + 1 && z >= k.z - 1 && Math.abs(x - k.x) < 0.32))
  ) {
    hull--;
    cooldown = 1.1;
    combo = 0;
    charge = Math.max(0, charge - 25);
    reason = hazardHit ? 'wake collision' : 'bank strike';
    event = 'hit';
  }
  if (nextGate < c.gates.length && z >= c.gates[nextGate].z) {
    const gate = c.gates[nextGate],
      gx = gateX(r, gate),
      fast = !!gate.route && Math.abs(x - gx) <= gate.width,
      safe = !!gate.route && Math.abs(x - safeGateX(r, gate)) <= (gate.safeWidth ?? 0),
      clear = gate.route ? fast || safe : Math.abs(x - gx) <= gate.width;
    if (clear) {
      gates++;
      combo++;
      bestCombo = Math.max(bestCombo, combo);
      const perfect =
        Math.abs(x - (fast ? gx : gate.route ? safeGateX(r, gate) : gx)) < gate.width * 0.34;
      score += (perfect ? 180 : 100) * combo + (fast ? 90 : 0);
      charge = Math.min(100, charge + (perfect ? 24 : 14) + (fast ? 10 : 0));
      if (fast) {
        routeHits++;
        speed = Math.min(boost ? 30 : 25, speed + 2.2);
      }
      reason = perfect
        ? `${combo}× perfect`
        : fast
          ? `${combo}× fast line`
          : `${combo}× clean gate`;
      event = perfect ? 'perfect' : 'gate';
    } else {
      combo = 0;
      charge = Math.max(0, charge - 12);
      reason = 'gate missed';
      event = 'miss';
    }
    nextGate++;
    forkCommit = '';
  }
  const complete: Race = {
    ...r,
    z,
    x,
    velocity,
    speed,
    hull: Math.max(0, hull),
    gates,
    nextGate,
    time: r.time + dt,
    cooldown,
    routeHits,
    forkCommit,
    combo,
    bestCombo,
    score,
    charge,
    boosting: boost,
    reason: reason || r.reason,
    event,
  };
  const finished = z >= c.length,
    // A fixed step can land exactly on the clock. Count that finish; only time
    // beyond the limit is late.
    timedOut = complete.time > c.timeLimit,
    failed = finished ? qualification(complete) : '',
    deadlineReason = `${Math.max(1, Math.ceil(c.length - z))}m short of the finish`;
  const status: Race['status'] =
    hull <= 0 || timedOut || !!failed ? 'loss' : finished ? 'win' : 'race';
  if (hull <= 0) reason = 'hull gave way';
  else if (timedOut) reason = finished ? 'clock expired at the line' : deadlineReason;
  else if (failed) reason = failed;
  else if (finished) {
    score += hull * 500 + Math.max(0, Math.round((c.timeLimit - complete.time) * 100));
    reason = 'heat clear';
    event = 'finish';
  }
  return { ...complete, status, score, reason: reason || complete.reason, event };
}
export function medal(r: Race) {
  const c = courses[r.course];
  if (r.status !== 'win') return 0;
  return r.gates === c.gates.length &&
    r.time <= c.gold &&
    r.hull >= Math.max(2, hulls[r.hullType].armor - 1)
    ? 3
    : r.gates >= Math.ceil(c.gates.length * 0.85)
      ? 2
      : 1;
}
export function validRace(v: unknown): v is Race {
  if (!v || typeof v !== 'object') return false;
  const r = v as Race;
  return (
    r.version === 4 &&
    Number.isInteger(r.course) &&
    r.course >= 0 &&
    r.course < courses.length &&
    ['dart', 'bulwark', 'drifter'].includes(r.hullType) &&
    ['race', 'win', 'loss'].includes(r.status) &&
    ['', 'fast', 'safe'].includes(r.forkCommit) &&
    ['', 'gate', 'perfect', 'miss', 'hit', 'boost', 'finish'].includes(r.event) &&
    [
      'z',
      'x',
      'velocity',
      'speed',
      'hull',
      'gates',
      'nextGate',
      'time',
      'cooldown',
      'seed',
      'routeHits',
      'combo',
      'bestCombo',
      'score',
      'charge',
    ].every((k) => Number.isFinite(r[k as keyof Race])) &&
    r.z >= 0 &&
    r.z <= courses[r.course].length + 1.6 &&
    Math.abs(r.velocity) <= 10 &&
    r.speed >= 8 &&
    r.speed <= 30 &&
    r.cooldown >= 0 &&
    r.cooldown <= 1.1 &&
    Number.isInteger(r.seed) &&
    r.seed >= 0 &&
    r.seed <= 99999999 &&
    typeof r.reason === 'string' &&
    r.reason.length <= 120 &&
    ['hull', 'gates', 'nextGate', 'routeHits', 'combo', 'bestCombo', 'score'].every((key) =>
      Number.isInteger(r[key as keyof Race]),
    ) &&
    Math.abs(r.x) <= 2 &&
    r.hull >= 0 &&
    r.hull <= hulls[r.hullType].armor &&
    r.routeHits >= 0 &&
    r.routeHits <= r.gates &&
    r.gates >= 0 &&
    r.gates <= courses[r.course].gates.length &&
    r.nextGate >= r.gates &&
    r.nextGate <= courses[r.course].gates.length &&
    r.time >= 0 &&
    r.time <= 600 &&
    r.combo >= 0 &&
    r.bestCombo >= r.combo &&
    r.bestCombo <= r.gates &&
    r.score >= 0 &&
    r.score <= 10000000 &&
    r.charge >= 0 &&
    r.charge <= 100 &&
    typeof r.boosting === 'boolean'
  );
}

export type CountercurrentAction =
  | EngineAction<'START_RACE', { course: number; hullType: Hull; seed?: number }>
  | EngineAction<'STEP_TICK', { input: number; dt?: number; wantsBoost?: boolean }>
  | EngineAction<'RESTORE_RACE', { race: Race }>;

export type CountercurrentSnapshot = EngineSnapshot<
  null,
  {
    readonly race: Race;
    readonly prngState: number;
  }
>;

export const countercurrentDefinition: GameDefinition<
  CountercurrentAction,
  CountercurrentSnapshot
> = {
  id: 'countercurrent',
  version: '4',
  defaultSeed: 0,
  initialStateFactory: (seed, prng) => ({
    seed,
    tick: 0,
    topology: null,
    flags: {},
    entities: {
      race: initial(0, seed, 'drifter'),
      prngState: prng.getState(),
    },
  }),
  registerHandlers(kernel) {
    kernel.registerHandler('START_RACE', (state, action, prng) => {
      const raceSeed = action.payload.seed ?? state.seed;
      const race = initial(action.payload.course, raceSeed, action.payload.hullType);
      return {
        nextState: {
          ...state,
          seed: raceSeed,
          entities: { race, prngState: prng.getState() },
        },
        events: [
          {
            type: 'RACE_STARTED',
            data: { course: race.course, hullType: race.hullType, seed: race.seed },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('STEP_TICK', (state, action, prng) => {
      const prev = state.entities.race;
      const next = step(
        prev,
        action.payload.input,
        action.payload.dt ?? 1 / 60,
        action.payload.wantsBoost ?? false,
      );
      const events: EngineEvent[] = [];
      const nextTick = state.tick + 1;
      if (next.gates !== prev.gates) {
        events.push({
          type: next.event === 'perfect' ? 'PERFECT_GATE' : 'GATE_LINKED',
          data: { gates: next.gates, combo: next.combo, score: next.score },
          tick: nextTick,
        });
      } else if (next.hull !== prev.hull) {
        events.push({
          type: 'HULL_STRIKE',
          data: { hull: next.hull, reason: next.reason },
          tick: nextTick,
        });
      } else if (next.nextGate !== prev.nextGate) {
        events.push({
          type: 'GATE_MISSED',
          data: { nextGate: next.nextGate },
          tick: nextTick,
        });
      }
      if (prev.status === 'race' && next.status !== 'race') {
        events.push({
          type: next.status === 'win' ? 'RACE_WON' : 'RACE_LOST',
          data: { status: next.status, score: next.score, reason: next.reason },
          tick: nextTick,
        });
      }
      return {
        nextState: {
          ...state,
          entities: { race: next, prngState: prng.getState() },
        },
        events,
      };
    });

    kernel.registerHandler('RESTORE_RACE', (state, action, prng) => ({
      nextState: {
        ...state,
        seed: action.payload.race.seed,
        entities: { race: action.payload.race, prngState: prng.getState() },
      },
      events: [
        {
          type: 'RACE_RESTORED',
          data: { course: action.payload.race.course, z: action.payload.race.z },
          tick: state.tick + 1,
        },
      ],
    }));
  },
};

export function createCountercurrentHost(seed = 0) {
  const host = new EngineHost(countercurrentDefinition);
  host.boot(seed);
  return host;
}
