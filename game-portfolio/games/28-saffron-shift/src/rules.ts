import { DeterministicPRNG } from '@nullbound/core';

export type Station = 'grill' | 'oven' | 'pot';
export type Family = 'normal' | 'rush' | 'delicate' | 'allergy' | 'blackout' | 'vip';
export type Equipment = 'warming' | 'bell' | 'sharp' | 'backup';
export type Recipe = { id: number; name: string; station: Station; duration: number };
export type Shift = {
  id: number;
  family: Family;
  title: string;
  orders: number;
  limit: number;
  required: number;
};
export type Order = {
  id: number;
  recipe: number;
  release: number;
  deadline: number;
  vip: boolean;
  allergy: boolean;
  state: 'upcoming' | 'waiting' | 'cooking' | 'ready' | 'served' | 'failed';
  station?: Station;
};
export type Job = { order: number; readyAt: number; burnAt: number };
export type State = {
  shift: number;
  seed: number;
  mode: 'career' | 'endless';
  turn: number;
  limit: number;
  family: Family;
  required: number;
  lives: number;
  served: number;
  failed: number;
  loadout: Equipment[];
  orders: Order[];
  jobs: Record<Station, Job | null>;
  dirty: Record<Station, boolean>;
  backupUsed: boolean;
  combo: number;
  maxCombo: number;
  score: number;
  lastBonus: number;
  status: 'playing' | 'won' | 'lost';
  log: string[];
};
export type Action =
  | { type: 'start'; order: number }
  | { type: 'serve'; station: Station }
  | { type: 'clean'; station: Station }
  | { type: 'wait' };

export const RECIPES: Recipe[] = [
  ['charred aubergine', 'grill', 2],
  ['cumin skewers', 'grill', 3],
  ['lamb saffron', 'grill', 4],
  ['sumac halloumi', 'grill', 3],
  ['rose flatbread', 'oven', 2],
  ['apricot tagine', 'oven', 3],
  ['pistachio pie', 'oven', 4],
  ['zaatar parcels', 'oven', 3],
  ['lentil harira', 'pot', 2],
  ['saffron rice', 'pot', 3],
  ['cardamom stew', 'pot', 4],
  ['mint couscous', 'pot', 3],
].map(([name, station, duration], id) => ({
  id,
  name: name as string,
  station: station as Station,
  duration: duration as number,
}));
export const FAMILY_INFO: Record<Family, string> = {
  normal: 'Steady service: learn the three-station rhythm.',
  rush: 'Arrivals bunch together; keep several stations working.',
  delicate: 'Tight burn windows reward timely serving.',
  allergy: 'Clean a dirty station before allergy-safe orders.',
  blackout: 'A rotating station blackout changes the kitchen plan.',
  vip: 'VIP plates must take priority when they are ready.',
};
const stations: Station[] = ['grill', 'oven', 'pot'];
const families: Family[] = ['normal', 'rush', 'delicate', 'allergy', 'blackout', 'vip'];
const seedNumber = (s: number | string) =>
  typeof s === 'number'
    ? s >>> 0
    : [...s].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 0);
const recipe = (id: number) => RECIPES.find((r) => r.id === id)!;
export const SHIFTS: Shift[] = Array.from({ length: 48 }, (_, id) => {
  const family = families[Math.floor(id / 8)],
    n = id % 8,
    orders = 8 + Math.floor(n / 2) + (n === 7 ? 1 : 0);
  return {
    id: id + 1,
    family,
    title: `${['Market', 'Lantern', 'Copper', 'Jasmine', 'Midnight', 'Royal'][families.indexOf(family)]} Service ${n + 1}`,
    orders,
    limit: 34 + n * 2 + (family === 'rush' ? 3 : 0),
    required: Math.ceil(orders * 0.8),
  };
});
const emptyJobs = (): Record<Station, Job | null> => ({ grill: null, oven: null, pot: null });
const emptyDirty = (): Record<Station, boolean> => ({ grill: false, oven: false, pot: false });
function validLoadout(loadout: string[]): loadout is Equipment[] {
  return (
    loadout.length <= 2 &&
    new Set(loadout).size === loadout.length &&
    loadout.every((x) => ['warming', 'bell', 'sharp', 'backup'].includes(x))
  );
}
function isBlackout(s: State, station: Station) {
  return s.family === 'blackout' && (s.turn + s.shift) % 11 === stations.indexOf(station);
}
export function isOpen(s: State, station: Station) {
  return !isBlackout(s, station) || (s.loadout.includes('backup') && !s.backupUsed);
}
function generateOrders(shift: Shift, rng: DeterministicPRNG, loadout: Equipment[]): Order[] {
  const counts: Record<Station, number> = { grill: 0, oven: 0, pot: 0 };
  const maxPerStation = Math.ceil(shift.orders / 2);
  return Array.from({ length: shift.orders }, (_, id) => {
    const candidates = RECIPES.filter((r) => counts[r.station] < maxPerStation);
    const pool = candidates.length > 0 ? candidates : RECIPES;
    const rec = pool[rng.nextInt(0, pool.length - 1)];
    counts[rec.station]++;
    const release = Math.floor(id / 3) * 3 + (shift.family === 'rush' ? id % 2 : 0),
      vip = shift.family === 'vip' && (id % 3 === 0 || (id + shift.id) % 7 === 0),
      allergy = shift.family === 'allergy' && id % 2 === 0,
      patience =
        (shift.family === 'rush'
          ? 25
          : shift.family === 'delicate'
            ? 22
            : shift.family === 'blackout'
              ? 30
              : vip
                ? 24
                : 28) + (loadout.includes('bell') ? 2 : 0);
    return {
      id,
      recipe: rec.id,
      release,
      deadline: release + patience,
      vip,
      allergy,
      state: release === 0 ? 'waiting' : 'upcoming',
    };
  });
}
export function create(
  shiftNumber: number,
  seed: number | string = 1,
  loadout: string[] = [],
  mode: 'career' | 'endless' = 'career',
): State {
  const actualSeed = seedNumber(seed),
    rng = new DeterministicPRNG(actualSeed),
    shift =
      mode === 'endless'
        ? {
            id: 0,
            family: families[rng.nextInt(0, families.length - 1)],
            title: 'Endless Service',
            orders: 10 + rng.nextInt(0, 4),
            limit: 48,
            required: 9,
          }
        : SHIFTS[shiftNumber - 1];
  if (!shift) throw new Error('Shift must be 1..48');
  if (!validLoadout(loadout)) throw new Error('Choose up to two distinct equipment items');
  return {
    shift: mode === 'endless' ? 0 : shift.id,
    seed: actualSeed,
    mode,
    turn: 0,
    limit: shift.limit,
    family: shift.family,
    required: shift.required,
    lives: 3,
    served: 0,
    failed: 0,
    loadout: [...loadout],
    orders: generateOrders(shift, rng, loadout),
    jobs: emptyJobs(),
    dirty: emptyDirty(),
    backupUsed: false,
    combo: 0,
    maxCombo: 0,
    score: 0,
    lastBonus: 0,
    status: 'playing',
    log: [`${shift.title} begins.`],
  };
}
export function cloneState(s: State): State {
  return {
    ...s,
    loadout: [...s.loadout],
    orders: s.orders.map((o) => ({ ...o })),
    jobs: { ...s.jobs },
    dirty: { ...s.dirty },
    log: [...s.log],
  };
}
function finish(s: State) {
  if (s.served >= s.required) s.status = 'won';
  else if (s.lives <= 0 || s.turn >= s.limit) s.status = 'lost';
}
function fail(s: State, o: Order, message: string) {
  if (o.state === 'served' || o.state === 'failed') return;
  const station = o.station;
  o.state = 'failed';
  delete o.station;
  if (station && s.jobs[station]?.order === o.id) {
    s.jobs[station] = null;
    s.dirty[station] = true;
  }
  s.failed++;
  s.lives = Math.max(0, s.lives - 1);
  s.combo = 0;
  s.lastBonus = 0;
  s.log.push(message);
}
function advance(s: State) {
  s.turn++;
  for (const o of s.orders) if (o.state === 'upcoming' && o.release <= s.turn) o.state = 'waiting';
  for (const station of stations) {
    const job = s.jobs[station];
    if (!job) continue;
    const o = s.orders[job.order];
    if (s.turn >= job.burnAt) fail(s, o, `${recipe(o.recipe).name} burned.`);
    else if (s.turn >= job.readyAt && o.state === 'cooking') o.state = 'ready';
  }
  for (const o of s.orders)
    if (o.state !== 'served' && o.state !== 'failed' && s.turn > o.deadline)
      fail(s, o, `${recipe(o.recipe).name} deadline passed.`);
  finish(s);
}
function canStart(s: State, o: Order) {
  const r = recipe(o.recipe),
    blocked = isBlackout(s, r.station);
  return (
    o.state === 'waiting' &&
    s.jobs[r.station] === null &&
    (!blocked || (s.loadout.includes('backup') && !s.backupUsed)) &&
    (!o.allergy || !s.dirty[r.station])
  );
}
function canServe(s: State, station: Station) {
  const j = s.jobs[station];
  if (!j) return false;
  const o = s.orders[j.order];
  return (
    o.state === 'ready' &&
    s.turn < j.burnAt &&
    !s.orders.some((x) => x.vip && x.state === 'ready' && x.id !== o.id && x.deadline < o.deadline)
  );
}
export function legalActions(s: State): Action[] {
  if (s.status !== 'playing') return [];
  const out: Action[] = [];
  for (const o of s.orders) if (canStart(s, o)) out.push({ type: 'start', order: o.id });
  for (const station of stations) if (canServe(s, station)) out.push({ type: 'serve', station });
  for (const station of stations)
    if (s.jobs[station] === null && s.dirty[station]) out.push({ type: 'clean', station });
  out.push({ type: 'wait' });
  return out;
}
export function act(state: State, action: Action): State {
  if (!validState(state) || state.status !== 'playing') return state;
  const s = cloneState(state);
  if (action.type === 'start') {
    const o = s.orders[action.order];
    if (!o || !canStart(s, o)) return state;
    const r = recipe(o.recipe),
      duration = Math.max(1, r.duration - (s.loadout.includes('sharp') ? 1 : 0)),
      burnWindow = s.family === 'delicate' ? 3 : 5;
    if (isBlackout(s, r.station)) s.backupUsed = true;
    o.state = 'cooking';
    o.station = r.station;
    s.jobs[r.station] = {
      order: o.id,
      readyAt: s.turn + duration,
      burnAt: s.turn + duration + burnWindow + (s.loadout.includes('warming') ? 2 : 0),
    };
    s.lastBonus = 0;
    s.log.push(`Fired ${r.name}.`);
  } else if (action.type === 'serve') {
    if (!canServe(s, action.station)) return state;
    const j = s.jobs[action.station]!,
      o = s.orders[j.order];
    const activeOther = stations.filter((st) => st !== action.station && s.jobs[st] !== null).length;
    const sizzle = s.turn === j.readyAt || j.burnAt - s.turn <= 1 ? 50 : 0;
    s.combo++;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    const pts = 100 * s.combo + activeOther * 25 + sizzle + (o.vip ? 50 : 0);
    s.score += pts;
    s.lastBonus = pts;
    o.state = 'served';
    s.jobs[action.station] = null;
    s.dirty[action.station] = true;
    s.served++;
    s.log.push(`Served ${recipe(o.recipe).name} +${pts}${s.combo > 1 ? ` (${s.combo}x)` : ''}`);
  } else if (action.type === 'clean') {
    if (s.jobs[action.station] || !s.dirty[action.station]) return state;
    s.dirty[action.station] = false;
    s.lastBonus = 0;
    s.log.push(`Cleaned ${action.station}.`);
  } else {
    s.combo = 0;
    s.lastBonus = 0;
    s.log.push('Clock +1 beat.');
  }
  if (s.log.length > 80) s.log.splice(0, s.log.length - 80);
  advance(s);
  return s;
}
export function status(s: State) {
  return {
    state: s.status,
    turn: s.turn,
    limit: s.limit,
    served: s.served,
    required: s.required,
    failed: s.failed,
    lives: s.lives,
    remaining: s.orders.filter((o) => ['upcoming', 'waiting', 'cooking', 'ready'].includes(o.state))
      .length,
  };
}
export function validState(v: unknown): v is State {
  if (!v || typeof v !== 'object') return false;
  const s = v as State,
    integer = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && Number.isInteger(n);
  if (
    !integer(s.shift) ||
    !integer(s.seed) ||
    !integer(s.turn) ||
    !integer(s.limit) ||
    !integer(s.required) ||
    !integer(s.lives) ||
    !integer(s.served) ||
    !integer(s.failed) ||
    !integer(s.combo) ||
    !integer(s.maxCombo) ||
    !integer(s.score) ||
    !integer(s.lastBonus) ||
    s.combo < 0 ||
    s.maxCombo < 0 ||
    s.score < 0 ||
    s.lastBonus < 0 ||
    s.turn < 0 ||
    s.limit < 1 ||
    s.turn > s.limit ||
    s.required < 1 ||
    s.lives < 0 ||
    s.lives > 3 ||
    s.served < 0 ||
    s.failed < 0 ||
    (s.mode === 'career' && (s.shift < 1 || s.shift > 48)) ||
    (s.mode === 'endless' && s.shift !== 0) ||
    !families.includes(s.family) ||
    !['career', 'endless'].includes(s.mode) ||
    !['playing', 'won', 'lost'].includes(s.status) ||
    !Array.isArray(s.loadout) ||
    !validLoadout(s.loadout) ||
    !Array.isArray(s.orders) ||
    s.orders.length < 8 ||
    s.orders.length > 14 ||
    !Array.isArray(s.log) ||
    s.log.length > 80 ||
    !s.log.every((x) => typeof x === 'string')
  )
    return false;
  for (const [id, o] of s.orders.entries())
    if (
      o.id !== id ||
      !integer(o.recipe) ||
      !recipe(o.recipe) ||
      !integer(o.release) ||
      !integer(o.deadline) ||
      o.release < 0 ||
      o.deadline < o.release ||
      typeof o.vip !== 'boolean' ||
      typeof o.allergy !== 'boolean' ||
      !['upcoming', 'waiting', 'cooking', 'ready', 'served', 'failed'].includes(o.state)
    )
      return false;
  if (
    s.served !== s.orders.filter((o) => o.state === 'served').length ||
    s.failed !== s.orders.filter((o) => o.state === 'failed').length ||
    !s.jobs ||
    !s.dirty ||
    typeof s.backupUsed !== 'boolean'
  )
    return false;
  const active = new Set<number>();
  for (const st of stations) {
    const j = s.jobs[st];
    if (typeof s.dirty[st] !== 'boolean') return false;
    if (j !== null) {
      const o = s.orders[j.order];
      if (
        !j ||
        !integer(j.order) ||
        !integer(j.readyAt) ||
        !integer(j.burnAt) ||
        !o ||
        active.has(j.order) ||
        o.station !== st ||
        !['cooking', 'ready'].includes(o.state) ||
        j.readyAt > j.burnAt ||
        j.readyAt < 0
      )
        return false;
      active.add(j.order);
    }
  }
  return s.orders.every((o) => !['cooking', 'ready'].includes(o.state) || active.has(o.id));
}
