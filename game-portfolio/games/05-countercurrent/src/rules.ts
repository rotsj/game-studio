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
  grammar: Grammar;
  length: number;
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
    length = 470 + i * 28,
    count = 8 + Math.floor(i / 2);
  const gates: Gate[] = Array.from({ length: count }, (_, j) => {
    const z = 58 + j * ((length - 95) / (count - 1));
    if (grammar === 'fork') {
      const route: 'port' | 'starboard' = (j + i) % 2 ? 'port' : 'starboard',
        x = route === 'port' ? -0.72 : 0.72;
      return { z, x, width: 0.4, route, safeX: 0, safeWidth: 0.78 };
    }
    return grammar === 'rapids'
      ? { z, x: Math.sin(j * 2.3 + i) * 1.18, width: 0.6 + (j % 3) * 0.06 }
      : { z, x: Math.sin(j * 1.71 + i * 0.61) * 1.12, width: 0.6 };
  });
  return {
    name: names[i],
    subtitle:
      grammar === 'slalom'
        ? 'Link clean gates through the wake.'
        : grammar === 'fork'
          ? 'Choose the narrow fast lane or wide safe water.'
          : 'Read the breaks before they close.',
    grammar,
    length,
    gates,
    rocks: Array.from({ length: 4 + Math.floor(i / 3) }, (_, j) => ({
      z: 90 + j * 74,
      x: (j % 2 ? 1 : -1) * (1.35 + (j % 3) * 0.13),
    })),
    hazards: Array.from({ length: 2 + Math.floor(i / 4) }, (_, j) => ({
      z: 135 + j * 115,
      x: j % 2 ? -0.9 : 0.9,
      range: 0.7 + (j % 2) * 0.25,
      phase: i * 0.73 + j,
      kind: (['barge', 'buoy', 'breaker'] as const)[(i + j) % 3],
    })),
    current: 0.14 + i * 0.012,
    gold: 35 + i * 1.8,
    palette: i % 2 ? ['#263849', '#718ba0'] : ['#34465a', '#93aec2'],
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
export type Race = {
  version: 3;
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
};
export const initial = (course = 0, seed = 0, hullType: Hull = 'drifter'): Race => ({
  version: 3,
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
});
export function gateX(r: Race, g: Gate) {
  return g.x + (r.seed ? Math.sin(r.seed * 0.17 + g.z) * 0.13 : 0);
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
  Math.ceil(course.gates.length * (course.grammar === 'rapids' ? 0.55 : 0.7));
export const requiredRoutes = (course: Course) =>
  course.grammar === 'fork' ? Math.ceil(course.gates.length * 0.5) : 0;
export function qualification(r: Race) {
  const c = courses[r.course],
    gates = requiredGates(c);
  if (r.gates < gates) return `Need ${gates} gates through the ${c.grammar} line.`;
  if (c.grammar === 'fork' && r.routeHits < requiredRoutes(c))
    return `Need ${requiredRoutes(c)} committed fork calls.`;
  if (c.grammar === 'rapids' && r.hull < 2)
    return 'Rapids qualification needs two hull bars intact.';
  return '';
}
export function step(r: Race, input: number, dt = 1 / 60): Race {
  if (r.status !== 'race' || dt <= 0) return r;
  dt = Math.min(dt, 0.05);
  const c = courses[r.course],
    t = hulls[r.hullType],
    velocity =
      (r.velocity + (Math.max(-1, Math.min(1, input)) * 6 * t.handling + currentAt(r)) * dt) *
      Math.pow(0.075, dt),
    x = Math.max(-1.95, Math.min(1.95, r.x + velocity * dt)),
    seam = Math.sin(r.z * 0.035 + r.course * 0.7) * 0.65;
  let speed = Math.min(
      25,
      Math.max(8, r.speed + (Math.abs(x - seam) < 0.52 ? 2.1 * t.seam : -0.95) * dt),
    ),
    z = r.z + speed * dt,
    hull = r.hull,
    cooldown = Math.max(0, r.cooldown - dt),
    reason = '',
    gates = r.gates,
    nextGate = r.nextGate,
    routeHits = r.routeHits,
    forkCommit = r.forkCommit;
  const g = c.gates[nextGate];
  if (g?.route && r.z < g.z - 32 && z >= g.z - 32) {
    forkCommit =
      Math.abs(x - gateX(r, g)) <= g.width
        ? 'fast'
        : Math.abs(x - (g.safeX ?? 0)) <= (g.safeWidth ?? 0)
          ? 'safe'
          : '';
    reason =
      forkCommit === 'fast'
        ? `Fast ${g.route} line committed — speed gain if held.`
        : forkCommit === 'safe'
          ? 'Safe line committed — hold steady.'
          : 'Fork not committed — choose a lane early.';
  }
  const hazardHit = c.hazards.some(
    (h) =>
      r.z < h.z + 1 &&
      z >= h.z - 1 &&
      Math.abs(x - hazardX(r, h)) < (h.kind === 'barge' ? 0.42 : 0.3),
  );
  if (
    cooldown === 0 &&
    (Math.abs(x) > 1.74 ||
      hazardHit ||
      c.rocks.some((k) => r.z < k.z + 1 && z >= k.z - 1 && Math.abs(x - k.x) < 0.32))
  ) {
    hull--;
    cooldown = 1.1;
    reason = hazardHit
      ? 'Moving obstacle impact — choose open water.'
      : 'Hull strike — leave the bank.';
  }
  if (nextGate < c.gates.length && z >= c.gates[nextGate].z) {
    const gate = c.gates[nextGate],
      fast = gate.route && forkCommit === 'fast' && Math.abs(x - gateX(r, gate)) <= gate.width,
      safe =
        gate.route &&
        forkCommit === 'safe' &&
        Math.abs(x - (gate.safeX ?? 0)) <= (gate.safeWidth ?? 0),
      clear = gate.route ? fast || safe : Math.abs(x - gateX(r, gate)) <= gate.width;
    if (clear) {
      gates++;
      if (fast) {
        routeHits++;
        speed = Math.min(25, speed + 2.4);
        reason = `Fast ${gate.route} line clear — wake boost.`;
      } else reason = gate.route ? 'Safe fork clear — no wake boost.' : 'Gate clear.';
    } else
      reason = gate.route
        ? 'Fork missed — commit before the split.'
        : 'Gate missed — set up earlier.';
    nextGate++;
    forkCommit = '';
  }
  const finished = z >= c.length,
    complete = {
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
      reason: reason || r.reason,
      routeHits,
      forkCommit,
    };
  const failedQualification = finished && qualification(complete);
  const status = hull <= 0 || failedQualification ? 'loss' : finished ? 'win' : 'race';
  if (hull <= 0) reason = 'The hull gave way.';
  else if (failedQualification) reason = failedQualification;
  return { ...complete, status, reason: reason || r.reason };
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
    r.version === 3 &&
    Number.isInteger(r.course) &&
    r.course >= 0 &&
    r.course < courses.length &&
    ['dart', 'bulwark', 'drifter'].includes(r.hullType) &&
    ['race', 'win', 'loss'].includes(r.status) &&
    ['', 'fast', 'safe'].includes(r.forkCommit) &&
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
    ].every((k) => Number.isFinite(r[k as keyof Race])) &&
    r.z >= 0 &&
    r.z <= 1200 &&
    Math.abs(r.x) <= 2 &&
    r.hull >= 0 &&
    r.hull <= 5 &&
    r.gates >= 0 &&
    r.gates <= courses[r.course].gates.length &&
    r.nextGate >= r.gates &&
    r.nextGate <= courses[r.course].gates.length &&
    r.time >= 0 &&
    r.time <= 600
  );
}
