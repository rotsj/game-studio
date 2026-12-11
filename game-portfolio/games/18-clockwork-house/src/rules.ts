export const WIDTH = 7,
  HEIGHT = 9,
  LAYER = 63;
export type Direction = 'up' | 'right' | 'down' | 'left';
export type Action = Direction | 'wait' | 'interact' | 'lamp' | 'chime';
export const ACTIONS: Action[] = [
  'up',
  'right',
  'down',
  'left',
  'wait',
  'interact',
  'lamp',
  'chime',
];
export type GuardKind = 'patrol' | 'sentry' | 'listener' | 'lantern' | 'hunter';
export type Guard = { kind: GuardKind; path: number[]; start: number; facing: number };
export type Room = {
  id: number;
  wing: number;
  name: string;
  open: number[];
  start: number;
  exit: number;
  key: number;
  relic: number;
  crate: number;
  plate: number;
  gate: number;
  lever: number;
  lift: number;
  gateRule: 'plate' | 'lever' | 'clock' | 'both' | 'none';
  gears: number[];
  shadows: number[];
  bell: number;
  guards: Guard[];
  par: number;
};
export type GuardState = {
  at: number;
  index: number;
  facing: number;
  alert: number;
  target: number;
};
export type Snapshot = {
  at: number;
  crate: number;
  key: boolean;
  relic: boolean;
  lever: boolean;
  lamp: boolean;
  turn: number;
  bell: number;
  guards: GuardState[];
};
export type State = Snapshot & {
  version: 1;
  room: Room;
  status: 'active' | 'won' | 'lost';
  history: Snapshot[];
  undos: number;
  log: string;
  mode: 'campaign' | 'daily' | 'workshop';
  seed: number;
};
export const WINGS = [
  'The Service Halls',
  'The Brass Gallery',
  'The Sleepless Ward',
  'The Upper Works',
  'The Listening Rooms',
  'The Last Mechanism',
];
export const GUARDS: Record<GuardKind, string> = {
  patrol: 'The Warden follows its route and watches three tiles ahead.',
  sentry: 'The Eye turns clockwise each beat. Cross behind it.',
  listener: 'The Listener follows a ringing bell or a pushed crate.',
  lantern: 'The Lamplighter reveals nearby shadows, even with your lamp closed.',
  hunter: 'The Hound follows your lit lantern. Close it to break the pursuit.',
};
const xy = (n: number) => ({ x: n % 7, y: Math.floor((n % 63) / 7), z: Math.floor(n / 63) });
const distance = (a: number, b: number) => {
  const p = xy(a),
    q = xy(b);
  return p.z === q.z ? Math.abs(p.x - q.x) + Math.abs(p.y - q.y) : 99;
};
const neighbor = (n: number, d: number) => {
  const p = xy(n),
    ds = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ][d],
    x = p.x + ds[0],
    y = p.y + ds[1];
  return x >= 0 && x < 7 && y >= 0 && y < 9 ? p.z * 63 + y * 7 + x : -1;
};
export const snapshot = (s: State): Snapshot => ({
  at: s.at,
  crate: s.crate,
  key: s.key,
  relic: s.relic,
  lever: s.lever,
  lamp: s.lamp,
  turn: s.turn,
  bell: s.bell,
  guards: s.guards.map((g) => ({ ...g })),
});
export const clone = (s: State): State => ({ ...s, ...snapshot(s), history: [] });
export function newGame(room: Room, mode: State['mode'] = 'campaign', seed = 73): State {
  return {
    version: 1,
    room: structuredClone(room),
    at: room.start,
    crate: room.crate,
    key: false,
    relic: false,
    lever: false,
    lamp: true,
    turn: 0,
    bell: 0,
    guards: room.guards.map((g) => ({
      at: g.path[g.start % g.path.length],
      index: g.start % g.path.length,
      facing: g.facing,
      alert: 0,
      target: -1,
    })),
    status: 'active',
    history: [],
    undos: 0,
    log: 'The house moves only when you do.',
    mode,
    seed,
  };
}
export function exitUnlocked(s: State) {
  return s.key && (s.mode !== 'workshop' || s.relic);
}
export function gateOpen(s: State) {
  const r = s.room;
  if (r.gateRule === 'none') return true;
  if (r.gateRule === 'plate') return s.crate === r.plate || s.at === r.plate;
  if (r.gateRule === 'lever') return s.lever;
  if (r.gateRule === 'clock') return s.lever && s.turn % 4 < 2;
  return s.lever && (s.crate === r.plate || s.at === r.plate);
}
function walkable(s: State, n: number) {
  return s.room.open.includes(n) && (n !== s.room.gate || gateOpen(s));
}
function sight(s: State, from: number, to: number) {
  const a = xy(from),
    b = xy(to);
  if (a.z !== b.z || (a.x !== b.x && a.y !== b.y)) return false;
  const d = a.x === b.x ? (a.y > b.y ? 0 : 2) : a.x > b.x ? 3 : 1;
  let n = from;
  for (let i = 0; i < 8; i++) {
    n = neighbor(n, d);
    if (n === to) return true;
    if (!walkable(s, n) || n === s.crate) return false;
  }
  return false;
}
function pathStep(s: State, from: number, to: number) {
  const q = [from],
    prev = new Map<number, number>(),
    seen = new Set([from]);
  for (let i = 0; i < q.length; i++) {
    const at = q[i];
    if (at === to) {
      let n = at;
      while (prev.has(n) && prev.get(n) !== from) n = prev.get(n)!;
      return n;
    }
    for (let d = 0; d < 4; d++) {
      const n = neighbor(at, d);
      if (walkable(s, n) && n !== s.crate && !seen.has(n)) {
        seen.add(n);
        prev.set(n, at);
        q.push(n);
      }
    }
  }
  return from;
}
function updateGuards(s: State, noise: number) {
  for (let i = 0; i < s.guards.length; i++) {
    const g = s.guards[i],
      spec = s.room.guards[i],
      old = g.at;
    if (spec.kind === 'listener') {
      if (s.bell > 0) {
        g.target = s.room.bell;
        g.alert = 5;
      } else if (noise >= 0 && distance(g.at, noise) <= 5) {
        g.target = noise;
        g.alert = 4;
      }
      if (g.alert > 0) {
        g.at = pathStep(s, g.at, g.target);
        g.alert--;
      } else {
        g.index = (g.index + 1) % spec.path.length;
        const next = spec.path[g.index];
        if (walkable(s, next) && next !== s.crate) g.at = next;
      }
    } else if (spec.kind === 'sentry') g.facing = (g.facing + 1) % 4;
    else if (spec.kind === 'hunter' && s.lamp && distance(g.at, s.at) <= 6) {
      g.at = pathStep(s, g.at, s.at);
      g.alert = 2;
    } else {
      g.index = (g.index + 1) % spec.path.length;
      const next = spec.path[g.index];
      if (walkable(s, next) && next !== s.crate) g.at = next;
    }
    if (g.at !== old) {
      const a = xy(old),
        b = xy(g.at);
      g.facing = b.x > a.x ? 1 : b.x < a.x ? 3 : b.y > a.y ? 2 : 0;
    }
    const dist = distance(g.at, s.at);
    if (dist === 0) {
      s.status = 'lost';
      s.log = 'A clockwork hand closes around your lantern.';
      return;
    }
    const lit = s.lamp || (spec.kind === 'lantern' && dist <= 3),
      shadow = s.room.shadows.includes(s.at) && !lit,
      range = shadow ? 1 : lit ? 3 : 2;
    const p = xy(g.at),
      q = xy(s.at),
      ahead =
        g.facing === 0
          ? q.y < p.y && q.x === p.x
          : g.facing === 1
            ? q.x > p.x && q.y === p.y
            : g.facing === 2
              ? q.y > p.y && q.x === p.x
              : q.x < p.x && q.y === p.y;
    if (spec.kind !== 'listener' && dist <= range && ahead && sight(s, g.at, s.at)) {
      s.status = 'lost';
      s.log = `${spec.kind === 'sentry' ? 'The Eye' : 'The keeper'} catches the lantern in its sightline.`;
      return;
    }
  }
}
export function act(s: State, action: Action, record = true) {
  if (s.status !== 'active') return false;
  const previous = snapshot(s),
    r = s.room;
  let noise = -1;
  s.log = 'The mechanism advances one beat.';
  const d = (['up', 'right', 'down', 'left'] as Action[]).indexOf(action);
  if (d >= 0) {
    const n = neighbor(s.at, d);
    if (!walkable(s, n)) return false;
    if (n === s.crate) {
      const beyond = neighbor(n, d);
      if (
        !walkable(s, beyond) ||
        beyond === s.at ||
        beyond === r.exit ||
        s.guards.some((g) => g.at === beyond)
      )
        return false;
      s.crate = beyond;
      noise = n;
      s.log = 'The crate scrapes loudly across the floor.';
    }
    s.at = n;
  } else if (action === 'interact') {
    if (distance(s.at, r.lever) <= 1) {
      s.lever = !s.lever;
      s.log = s.lever
        ? 'The brass switch opens its circuit.'
        : 'The brass switch closes its circuit.';
    } else if (r.lift >= 0 && (s.at === r.lift || s.at === r.lift + 63) && s.lever) {
      s.at = s.at < 63 ? s.at + 63 : s.at - 63;
      s.log = 'The lift carries you to another level.';
    } else return false;
  } else if (action === 'lamp') {
    s.lamp = !s.lamp;
    s.log = s.lamp
      ? 'The lantern opens. Keys and relics catch its light.'
      : 'The lantern closes. Shadows hide you better.';
  } else if (action === 'chime') {
    if (r.bell < 0 || s.bell > 0) return false;
    s.bell = 5;
    s.log = 'A distant bell draws listening feet.';
  }
  if (record) {
    s.history.push(previous);
    if (s.history.length > 80) s.history.shift();
  }
  s.turn++;
  if (s.at === r.key && !s.key && s.lamp) {
    s.key = true;
    s.log = 'The brass key warms in your palm.';
  }
  if (s.at === r.relic && !s.relic && s.lamp) {
    s.relic = true;
    s.log = 'A lost memory joins your collection.';
  }
  if (r.gears.includes(s.at) && s.turn % 4 === 0) {
    s.status = 'lost';
    s.log = 'The exposed gear closes on the fourth beat.';
    return true;
  }
  updateGuards(s, noise);
  s.bell = Math.max(0, s.bell - 1);
  if (s.status === 'active' && s.at === r.exit && s.key && (s.mode !== 'workshop' || s.relic)) {
    s.status = 'won';
    s.log = 'The next door opens. The house has not finished with you.';
  }
  return true;
}
export function undo(s: State) {
  const prior = s.history.pop();
  if (!prior) return false;
  Object.assign(s, prior);
  s.status = 'active';
  s.undos++;
  s.log = 'The clock turns back one beat.';
  return true;
}
/** Presentation footprint for the actual capture rule, including crate occlusion,
 * lamp range and the Lamplighter's ability to reveal shadow cells. The historical
 * forecast used for combo scoring and onboarding remains part of the save contract.
 */
export function visibleThreatTiles(s: State): Set<number> {
  const tiles = new Set<number>();
  s.guards.forEach((g, index) => {
    const kind = s.room.guards[index].kind;
    if (kind === 'listener') return;
    let n = g.at;
    for (let d = 1; d <= 3; d++) {
      n = neighbor(n, g.facing);
      if (!walkable(s, n) || n === s.crate) break;
      const lit = s.lamp || kind === 'lantern';
      const range = lit ? 3 : s.room.shadows.includes(n) ? 1 : 2;
      if (d <= range && sight(s, g.at, n)) tiles.add(n);
    }
  });
  return tiles;
}
export function sightlineTiles(s: State): Set<number> {
  const seen = new Set(s.room.open);
  const tiles = new Set<number>();
  s.guards.forEach((g, index) => {
    if (s.room.guards[index].kind === 'listener') return;
    for (let d = 1; d <= 3; d++) {
      const x = (g.at % 7) + [0, 1, 0, -1][g.facing] * d;
      const y = Math.floor((g.at % 63) / 7) + [-1, 0, 1, 0][g.facing] * d;
      const tile = Math.floor(g.at / 63) * 63 + y * 7 + x;
      if (x < 0 || x >= 7 || !seen.has(tile) || (tile === s.room.gate && !gateOpen(s))) break;
      tiles.add(tile);
    }
  });
  return tiles;
}
export function previewAction(
  s: State,
  action: Action,
): { valid: boolean; target: number; crateTarget: number; dangerous: boolean; closeShave: boolean } {
  if (s.status !== 'active') {
    return { valid: false, target: -1, crateTarget: -1, dangerous: false, closeShave: false };
  }
  const sim = clone(s);
  if (!act(sim, action, false)) {
    return { valid: false, target: -1, crateTarget: -1, dangerous: false, closeShave: false };
  }
  const sightAfter = sightlineTiles(sim);
  const dangerous = sim.status === 'lost' || sightAfter.has(sim.at);
  const nearSight =
    !dangerous &&
    [0, 1, 2, 3].some((d) => {
      const nb = neighbor(sim.at, d);
      return nb >= 0 && sightAfter.has(nb);
    });
  return {
    valid: true,
    target: sim.at,
    crateTarget: sim.crate !== s.crate ? sim.crate : -1,
    dangerous,
    closeShave: nearSight || (s.room.shadows.includes(sim.at) && sim.guards.length > 0),
  };
}
export function firstSafeDirection(s: State): Direction | null {
  const dirs: Direction[] = ['up', 'right', 'down', 'left'];
  const goal = s.key ? s.room.exit : s.room.key;
  let best: Direction | null = null;
  let bestDist = 999;
  for (const dir of dirs) {
    const p = previewAction(s, dir);
    if (!p.valid || p.dangerous) continue;
    const d = distance(p.target, goal);
    if (d < bestDist) {
      bestDist = d;
      best = dir;
    }
  }
  return best;
}
export function distanceToGoal(s: State): number {
  return distance(s.at, s.key ? s.room.exit : s.room.key);
}
export function keyOf(s: State) {
  return `${s.at},${s.crate},${+s.key},${+s.relic},${+s.lever},${+s.lamp},${s.room.gateRule === 'clock' || s.room.gears.length ? s.turn % 4 : 0},${s.bell}|${s.guards.map((g) => `${g.at},${g.index},${g.facing},${g.alert},${g.target}`).join(';')}`;
}
export function solve(initial: State, limit = 100000, collectRelic = false): Action[] | null {
  if (initial.status === 'won') return [];
  const q: { s: State; parent: number; a: Action | null }[] = [
      { s: clone(initial), parent: -1, a: null },
    ],
    seen = new Set([keyOf(initial)]);
  for (let index = 0; index < q.length && index < limit; index++) {
    const s = q[index].s;
    if (s.turn - initial.turn > 90) continue;
    for (const a of ACTIONS) {
      if (!s.room.guards.length && (a === 'lamp' || a === 'chime')) continue;
      const c = clone(s);
      if (!act(c, a, false) || c.status === 'lost') continue;
      const k = keyOf(c);
      if (seen.has(k)) continue;
      seen.add(k);
      q.push({ s: c, parent: index, a });
      if (c.status === 'won' && (!collectRelic || c.relic)) {
        const route: Action[] = [];
        let i = q.length - 1;
        while (q[i].parent >= 0) {
          route.push(q[i].a!);
          i = q[i].parent;
        }
        return route.reverse();
      }
    }
  }
  return null;
}
export function validState(v: unknown): v is State {
  if (!v || typeof v !== 'object') return false;
  const s = v as State,
    r = s.room;
  const int = (n: unknown, lo: number, hi: number) =>
    Number.isInteger(n) && Number(n) >= lo && Number(n) <= hi;
  const cell = (n: unknown) => int(n, -1, 125);
  if (
    !r ||
    !int(r.id, 0, 59) ||
    !int(r.wing, 0, 5) ||
    typeof r.name !== 'string' ||
    r.name.length > 100 ||
    !Array.isArray(r.open) ||
    r.open.length < 1 ||
    r.open.length > 126 ||
    !r.open.every((n) => int(n, 0, 125)) ||
    new Set(r.open).size !== r.open.length
  )
    return false;
  if (
    !['start', 'exit', 'key', 'relic', 'crate', 'plate', 'gate', 'lever', 'lift', 'bell'].every(
      (k) => cell(r[k as keyof Room]),
    ) ||
    !['start', 'exit', 'key', 'relic'].every((k) => r.open.includes(Number(r[k as keyof Room]))) ||
    !['plate', 'lever', 'clock', 'both', 'none'].includes(r.gateRule) ||
    !int(r.par, 0, 1000)
  )
    return false;
  if (
    !Array.isArray(r.guards) ||
    r.guards.length > 3 ||
    !r.guards.every(
      (g) =>
        g &&
        Object.keys(GUARDS).includes(g.kind) &&
        Array.isArray(g.path) &&
        g.path.length > 0 &&
        g.path.length <= 126 &&
        g.path.every((n) => r.open.includes(n)) &&
        int(g.start, 0, g.path.length - 1) &&
        int(g.facing, 0, 3),
    )
  )
    return false;
  if (
    !Array.isArray(r.gears) ||
    !r.gears.every((n) => r.open.includes(n)) ||
    !Array.isArray(r.shadows) ||
    !r.shadows.every((n) => r.open.includes(n))
  )
    return false;
  const snap = (h: Snapshot) =>
    !!h &&
    r.open.includes(h.at) &&
    cell(h.crate) &&
    ['key', 'relic', 'lever', 'lamp'].every((k) => typeof h[k as keyof Snapshot] === 'boolean') &&
    int(h.turn, 0, 1000000) &&
    int(h.bell, 0, 5) &&
    Array.isArray(h.guards) &&
    h.guards.length === r.guards.length &&
    h.guards.every(
      (g, i) =>
        g &&
        r.open.includes(g.at) &&
        int(g.index, 0, r.guards[i].path.length - 1) &&
        int(g.facing, 0, 3) &&
        int(g.alert, 0, 5) &&
        cell(g.target),
    );
  return (
    s.version === 1 &&
    snap(s) &&
    ['active', 'won', 'lost'].includes(s.status) &&
    Array.isArray(s.history) &&
    s.history.length <= 80 &&
    s.history.every(snap) &&
    int(s.undos, 0, 1000000) &&
    ['campaign', 'daily', 'workshop'].includes(s.mode) &&
    Number.isInteger(s.seed) &&
    typeof s.log === 'string' &&
    s.log.length <= 1000
  );
}
