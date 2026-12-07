import { DeterministicPRNG } from '@nullbound/core';

export const REGIONS = [
  'Gloam Shelf',
  'Kelp Furnace',
  'Glass Thermocline',
  'Choir Trench',
  'Silt Cathedral',
  'Midnight Rift',
] as const;
export const REGION_RULES = [
  { depth: 90, shear: 6, rule: 'Rolling tide: broad, slow currents.' },
  { depth: 150, shear: 8, rule: 'Thermal vents: alternating hot pulses.' },
  { depth: 210, shear: 9, rule: 'Mirror layers: the current reverses with depth.' },
  { depth: 270, shear: 11, rule: 'Choir pulses: two rhythms beat against one another.' },
  { depth: 330, shear: 12, rule: 'Silt windows: sonar reveals only the nearby water.' },
  { depth: 390, shear: 14, rule: 'Predator rifts: faster currents and dangerous crowns.' },
];
export type Shape = 'dart' | 'ray' | 'orb' | 'eel' | 'crab' | 'crown';
const names = [
  ['Glowtail', 'Velvet Ray', 'Bell Jelly', 'Candle Eel', 'Crown Crab', 'Glass Monarch'],
  ['Emberfin', 'Furnace Ray', 'Cinder Bell', 'Coal Eel', 'Kiln Crab', 'Ash Monarch'],
  ['Prism Darter', 'Mirror Ray', 'Lens Jelly', 'Silver Eel', 'Shard Crab', 'Crystal Crown'],
  ['Chorus Dart', 'Choir Ray', 'Tenor Bell', 'Chime Eel', 'Organ Crab', 'Cantor Crown'],
  ['Silt Darter', 'Shroud Ray', 'Ghost Bell', 'Cathedral Eel', 'Ivory Crab', 'Veiled Crown'],
  ['Voidfin', 'Midnight Ray', 'Black Bell', 'Rift Eel', 'Obsidian Crab', 'Abyss Sovereign'],
];
const traits = [
  'fast weaving shoal',
  'pulls the line sideways',
  'cools the reel',
  'thrashes: +18 tension',
  'repairs 7 hull',
  'heavy: 3 cargo slots',
];
export const SPECIES = names.flatMap((row, region) =>
  row.map((name, n) => ({
    id: region * 6 + n,
    name,
    region,
    value: 24 + region * 12 + n * 6,
    shape: (['dart', 'ray', 'orb', 'eel', 'crab', 'crown'] as Shape[])[n],
    trait: traits[n],
  })),
);
export type Commission = {
  id: number;
  region: number;
  kind: 'tag' | 'salvage' | 'release' | 'deep';
  goal: number;
  reward: number;
  label: string;
};
export const COMMISSIONS: Commission[] = Array.from({ length: 48 }, (_, id) => {
  const region = Math.floor(id / 8),
    n = id % 8,
    kind = (['tag', 'salvage', 'release', 'deep'] as const)[n % 4];
  return {
    id,
    region,
    kind,
    goal:
      kind === 'salvage'
        ? 100 + region * 45 + (n >= 4 ? 90 : 0)
        : kind === 'deep'
          ? Math.round(REGION_RULES[region].depth * (n >= 4 ? 0.95 : 0.75))
          : n >= 4
            ? 3
            : 2,
    reward: 75 + region * 40 + n * 15,
    label: `${['Living atlas', 'Cargo warrant', 'Return to the sea', 'Pressure survey'][n % 4]} ${n >= 4 ? 'II' : 'I'}`,
  };
});
export type Mod = {
  capacity: number;
  radius: number;
  speed: number;
  strength: number;
  heat: number;
  reel: number;
  vision: number;
  drift: number;
  value: number;
};
const base = (): Mod => ({
  capacity: 7,
  radius: 0.075,
  speed: 1,
  strength: 100,
  heat: 1,
  reel: 1,
  vision: 1,
  drift: 1,
  value: 1,
});
export const RIGS = [
  {
    name: 'Broad hook',
    kind: 0,
    cost: 75,
    detail: 'Wide capture +30%; 1 less cargo',
    mod: { radius: 0.025, capacity: -1 },
  },
  {
    name: 'Cradle hook',
    kind: 0,
    cost: 120,
    detail: '2 more cargo; narrower capture',
    mod: { capacity: 2, radius: -0.015 },
  },
  {
    name: 'Surgical barb',
    kind: 0,
    cost: 170,
    detail: 'Specimens worth 25% more; narrow capture',
    mod: { value: 0.25, radius: -0.02 },
  },
  {
    name: 'Feather hook',
    kind: 0,
    cost: 210,
    detail: '20% slower descent; 1 less cargo',
    mod: { speed: -0.2, capacity: -1 },
  },
  {
    name: 'Dredge fork',
    kind: 0,
    cost: 260,
    detail: '3 more cargo; 20% faster descent',
    mod: { capacity: 3, speed: 0.2 },
  },
  {
    name: 'Tidal lure',
    kind: 0,
    cost: 300,
    detail: 'Wide capture; 15% stronger drift',
    mod: { radius: 0.035, drift: 0.15 },
  },
  {
    name: 'Braided line',
    kind: 1,
    cost: 100,
    detail: '30 more hull; reel 12% slower',
    mod: { strength: 30, reel: -0.12 },
  },
  {
    name: 'Silk line',
    kind: 1,
    cost: 145,
    detail: 'Heat rises 20% slower; 15 less hull',
    mod: { heat: -0.2, strength: -15 },
  },
  {
    name: 'Winch chain',
    kind: 1,
    cost: 195,
    detail: 'Reel 25% faster; heat rises 20% faster',
    mod: { reel: 0.25, heat: 0.2 },
  },
  {
    name: 'Spring tether',
    kind: 1,
    cost: 235,
    detail: 'Drift 35% weaker; 10 less hull',
    mod: { drift: -0.35, strength: -10 },
  },
  {
    name: 'Insulated line',
    kind: 1,
    cost: 275,
    detail: 'Heat rises 30% slower; reel 15% slower',
    mod: { heat: -0.3, reel: -0.15 },
  },
  {
    name: 'Armored cable',
    kind: 1,
    cost: 325,
    detail: '50 more hull; stronger drift',
    mod: { strength: 50, drift: 0.3 },
  },
  {
    name: 'Wide sonar',
    kind: 2,
    cost: 90,
    detail: 'See 60% farther; 10% faster descent',
    mod: { vision: 0.6, speed: 0.1 },
  },
  {
    name: 'Quiet lantern',
    kind: 2,
    cost: 135,
    detail: 'Drift 20% weaker; see 15% less',
    mod: { drift: -0.2, vision: -0.15 },
  },
  {
    name: 'Cold beacon',
    kind: 2,
    cost: 180,
    detail: 'Heat rises 15% slower; see 10% less',
    mod: { heat: -0.15, vision: -0.1 },
  },
  {
    name: 'Archive lens',
    kind: 2,
    cost: 220,
    detail: 'Specimens worth 20% more; stronger drift',
    mod: { value: 0.2, drift: 0.15 },
  },
  {
    name: 'Pressure lamp',
    kind: 2,
    cost: 265,
    detail: '20 more hull; 10% slower descent',
    mod: { strength: 20, speed: -0.1 },
  },
  {
    name: 'Sunken star',
    kind: 2,
    cost: 310,
    detail: 'Double sonar range; 1 less cargo',
    mod: { vision: 1, capacity: -1 },
  },
].map((r, id) => ({ ...r, id, mod: r.mod as Partial<Mod> }));
export type Catch = {
  species: number;
  weight: number;
  damaged: boolean;
  /** Fixed at hook time so a later miss cannot rewrite a haul's earned value. */
  value?: number;
};
export type Fish = {
  id: number;
  species: number;
  depth: number;
  x: number;
  phase: number;
  taken: boolean;
};
export type Expedition = {
  seed: number;
  region: number;
  depth: number;
  maxDepth: number;
  line: number;
  target: number;
  tension: number;
  integrity: number;
  phase: 'descent' | 'ascent' | 'landed' | 'lost';
  catches: Catch[];
  released: number;
  tagged: number[];
  score: number;
  tick: number;
  message: string;
  banked: boolean;
  commission: number;
  gear: Mod;
  fish: Fish[];
  chain: number;
  catchCombo: number;
  bestCatchCombo: number;
  mode: 'survey' | 'daily' | 'endless';
};
export type Save = {
  version: 2;
  /** Optional deterministic checkpoint; legacy progress remains readable. */
  kernel?: string;
  credits: number;
  unlocked: number;
  rigs: number[];
  loadout: number[];
  codex: number[];
  completed: number[];
  stats: {
    dives: number;
    catches: number;
    bestDepth: number;
    lost: number;
    bestChain: number;
    daily: Record<string, number>;
  };
  settings: { music: boolean; sfx: boolean; reducedMotion: boolean };
  run: Expedition | null;
  seen: boolean;
};
export const fallback = (): Save => ({
  version: 2,
  credits: 75,
  unlocked: 0,
  rigs: [],
  loadout: [],
  codex: [],
  completed: [],
  stats: { dives: 0, catches: 0, bestDepth: 0, lost: 0, bestChain: 0, daily: {} },
  settings: {
    music: true,
    sfx: true,
    reducedMotion: false,
  },
  run: null,
  seen: false,
});
const finite = (x: unknown, a = 0, b = 1e9): x is number =>
  typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b;
const ints = (x: unknown, max: number): x is number[] =>
  Array.isArray(x) && x.length <= 100 && x.every((n) => Number.isInteger(n) && n >= 0 && n <= max);
export function valid(x: unknown): x is Save {
  const s = x as Save;
  if (
    !s ||
    s.version !== 2 ||
    !finite(s.credits) ||
    !Number.isInteger(s.unlocked) ||
    !finite(s.unlocked, 0, 5) ||
    !ints(s.rigs, 17) ||
    !ints(s.loadout, 17) ||
    s.loadout.some((n) => !s.rigs.includes(n)) ||
    new Set(s.loadout.map((n) => RIGS[n].kind)).size !== s.loadout.length ||
    !ints(s.codex, 35) ||
    !ints(s.completed, 47) ||
    !s.stats ||
    !['dives', 'catches', 'bestDepth', 'lost', 'bestChain'].every((k) =>
      finite(s.stats[k as 'dives']),
    ) ||
    !s.stats.daily ||
    !Object.values(s.stats.daily).every((n) => finite(n)) ||
    !s.settings ||
    !['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as 'music'] === 'boolean',
    ) ||
    typeof s.seen !== 'boolean'
  )
    return false;
  if (s.run === null) return true;
  const r = s.run;
  return (
    !!r &&
    Number.isInteger(r.region) &&
    finite(r.region, 0, 5) &&
    Number.isInteger(r.commission) &&
    finite(r.commission, 0, 47) &&
    ['descent', 'ascent', 'landed', 'lost'].includes(r.phase) &&
    ['survey', 'daily', 'endless'].includes(r.mode) &&
    [
      'seed',
      'depth',
      'maxDepth',
      'line',
      'target',
      'tension',
      'integrity',
      'released',
      'score',
      'tick',
      'chain',
    ].every((k) => finite(r[k as 'depth'])) &&
    (r.catchCombo === undefined || finite(r.catchCombo, 0, 9)) &&
    (r.bestCatchCombo === undefined || finite(r.bestCatchCombo, 0, 9)) &&
    r.line <= 1 &&
    r.target <= 1 &&
    typeof r.banked === 'boolean' &&
    typeof r.message === 'string' &&
    ints(r.tagged, 35) &&
    Array.isArray(r.catches) &&
    r.catches.length <= 12 &&
    r.catches.every(
      (c) =>
        Number.isInteger(c.species) &&
        finite(c.species, 0, 35) &&
        finite(c.weight, 1, 3) &&
        typeof c.damaged === 'boolean' &&
        (c.value === undefined || finite(c.value, 0, 1e6)),
    ) &&
    !!r.gear &&
    Object.keys(base()).every((k) => finite(r.gear[k as keyof Mod], 0, 200)) &&
    Array.isArray(r.fish) &&
    r.fish.length <= 30 &&
    r.fish.every(
      (f) =>
        Number.isInteger(f.species) &&
        finite(f.species, 0, 35) &&
        finite(f.depth) &&
        finite(f.x, 0, 1) &&
        finite(f.phase) &&
        typeof f.taken === 'boolean',
    )
  );
}
export function dailySeed(day: string) {
  let n = 2166136261;
  for (const c of day) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
}
export function modifiers(loadout: number[]) {
  const m = base();
  for (const id of loadout) {
    const r = RIGS[id];
    if (r) for (const [k, v] of Object.entries(r.mod)) m[k as keyof Mod] += v;
  }
  return m;
}
export function start(
  seed: number,
  region: number,
  loadout: number[] = [],
  commission = region * 8,
  mode: Expedition['mode'] = 'survey',
  random = new DeterministicPRNG(seed),
): Expedition {
  // START/retry/redive reset the host stream to this voyage's saved seed.
  random.setState(seed);
  const gear = modifiers(loadout),
    count = 18;
  return {
    seed: seed >>> 0,
    region,
    depth: 0,
    maxDepth: 0,
    line: 0.5,
    target: 0.5,
    tension: 0,
    integrity: gear.strength,
    phase: 'descent',
    catches: [],
    released: 0,
    tagged: [],
    score: 0,
    tick: 0,
    message: REGION_RULES[region].rule,
    banked: false,
    commission,
    gear,
    chain: 1,
    catchCombo: 0,
    bestCatchCombo: 0,
    mode,
    fish: Array.from({ length: count }, (_, id) => ({
      id,
      species: region * 6 + ((id + seed) % 6),
      depth: 10 + ((REGION_RULES[region].depth - 16) * (id + 0.3)) / count,
      x: 0.15 + random.nextFloat() * 0.7,
      phase: random.nextFloat() * Math.PI * 2,
      taken: false,
    })),
  };
}
export function current(r: Expedition) {
  const d = r.depth / 20,
    t = r.tick / 10;
  return (
    [
      Math.sin(t * 0.6) * 0.012,
      Math.sin(t * 1.4) > 0.3 ? 0.022 : -0.008,
      Math.floor(d) % 2 ? 0.018 : -0.018,
      Math.sin(t * 1.6) * 0.012 + Math.cos(t * 0.7) * 0.01,
      Math.sin(d * 1.7 + t * 0.2) * 0.025,
      ((t % 3) / 3 - 0.5) * 0.07,
    ][r.region] * r.gear.drift
  );
}
export function fishX(r: Expedition, f: Fish) {
  const shape = SPECIES[f.species].shape,
    amp = shape === 'dart' ? 0.055 : shape === 'ray' ? 0.035 : 0.015;
  return Math.max(
    0.07,
    Math.min(0.93, f.x + Math.sin(r.tick / (shape === 'dart' ? 6 : 14) + f.phase) * amp),
  );
}
export function hazardX(r: Expedition) {
  return (
    0.5 + Math.sin(r.depth / (r.region === 2 ? 9 : 17) + r.tick / (r.region === 5 ? 9 : 25)) * 0.36
  );
}
export const cargo = (r: Expedition) => r.catches.reduce((a, c) => a + c.weight, 0);
export function steer(r: Expedition, position: number) {
  if (['landed', 'lost'].includes(r.phase) || !Number.isFinite(position)) return;
  r.target = Math.max(0.04, Math.min(0.96, position));
}
export const comboMultiplier = (combo: number) => Math.min(3, 1 + Math.max(0, combo - 1) * 0.25);
export function breakCombo(r: Expedition) {
  r.catchCombo = 0;
}
export function release(r: Expedition) {
  if (!r.catches.length || r.banked || r.phase === 'lost') return false;
  r.catches.pop();
  r.released++;
  r.tension = Math.max(0, r.tension - 12);
  r.message = 'Released alive. Less cargo, less tension, one promise kept.';
  return true;
}
export function turn(r: Expedition) {
  if (r.phase !== 'descent') return false;
  r.phase = 'ascent';
  r.message = 'Ascending. Hold REEL below coral tension; release to cool.';
  return true;
}
export function step(r: Expedition, hold = false) {
  if (['landed', 'lost'].includes(r.phase)) return;
  // Version 2 saves made before catch chains omit these fields.
  r.catchCombo ??= 0;
  r.bestCatchCombo ??= 0;
  r.tick++;
  r.line = Math.max(
    0.04,
    Math.min(0.96, r.line + Math.max(-0.075, Math.min(0.075, r.target - r.line)) + current(r)),
  );
  const old = r.depth;
  if (r.phase === 'descent') {
    r.depth += 0.85 * r.gear.speed * (1 + r.region * 0.1);
    r.maxDepth = Math.max(r.maxDepth, r.depth);
    if (Math.floor(r.depth / 8) !== Math.floor(old / 8) && Math.abs(r.line - hazardX(r)) < 0.08) {
      r.integrity -= REGION_RULES[r.region].shear;
      breakCombo(r);
      r.message = 'CORAL STRIKE. The moving red shear cuts the rig.';
    }
    for (const f of r.fish) {
      if (f.taken || f.depth < old || f.depth > r.depth) continue;
      const s = SPECIES[f.species],
        weight = s.shape === 'crown' ? 3 : s.shape === 'ray' ? 2 : 1;
      if (Math.abs(r.line - fishX(r, f)) <= r.gear.radius && cargo(r) + weight <= r.gear.capacity) {
        f.taken = true;
        r.catchCombo = Math.min(9, r.catchCombo + 1);
        r.bestCatchCombo = Math.max(r.bestCatchCombo, r.catchCombo);
        const multiplier = comboMultiplier(r.catchCombo);
        r.catches.push({
          species: f.species,
          weight,
          damaged: false,
          value: Math.round(s.value * weight * r.gear.value * multiplier),
        });
        if (!r.tagged.includes(f.species)) r.tagged.push(f.species);
        r.score += Math.round(s.value * r.gear.value * multiplier);
        if (s.shape === 'eel') r.tension += 18;
        if (s.shape === 'ray') r.line = Math.max(0.04, Math.min(0.96, r.line + 0.15));
        if (s.shape === 'orb') r.tension = Math.max(0, r.tension - 18);
        if (s.shape === 'crab') r.integrity = Math.min(r.gear.strength, r.integrity + 7);
        r.message = `${s.name.toUpperCase()} · ${multiplier.toFixed(2)}× catch chain · ${s.trait}`;
      } else {
        breakCombo(r);
      }
    }
    if (r.depth >= REGION_RULES[r.region].depth) turn(r);
  } else {
    r.depth = Math.max(0, r.depth - (hold ? 2 * r.gear.reel : 0.4));
    r.tension = Math.max(
      0,
      Math.min(120, r.tension + (hold ? (4.3 + cargo(r) * 0.14) * r.gear.heat : -7)),
    );
    if (r.tension > 90) {
      r.integrity -= 7;
      r.catches.forEach((c) => (c.damaged = true));
      breakCombo(r);
      r.message = 'LINE SCREAMING. Release the reel!';
    }
    if (r.depth === 0) {
      r.phase = 'landed';
      r.message = 'At the deck. Bank safely, or risk the whole haul in another descent.';
    }
  }
  r.integrity = Math.max(0, r.integrity);
  if (r.integrity === 0) {
    r.phase = 'lost';
    r.message = 'The line broke. This haul is lost; your research remains.';
  }
}
export function haulValue(r: Expedition) {
  return Math.floor(
    r.catches.reduce(
      (n, c) =>
        n +
        (c.value ?? SPECIES[c.species].value * c.weight * r.gear.value) * (c.damaged ? 0.45 : 1),
      0,
    ) *
      (1 + (r.chain - 1) * 0.15),
  );
}
/** Awarded only for a cool, intact return; redive leaves the whole amount at risk. */
export function safeReturnBonus(r: Expedition) {
  if (r.phase !== 'landed' || r.tension > 28 || !r.catches.length || r.maxDepth <= 0) return 0;
  return (
    Math.floor(Math.max(0, r.integrity) / 10) * 2 + Math.max(0, (r.bestCatchCombo ?? 0) - 1) * 8
  );
}
export function progress(r: Expedition, c = COMMISSIONS[r.commission]) {
  return c.kind === 'tag'
    ? new Set(r.tagged.filter((id) => SPECIES[id].region === c.region)).size
    : c.kind === 'salvage'
      ? haulValue(r)
      : c.kind === 'release'
        ? r.released
        : Math.min(r.maxDepth, r.catches.length >= 2 ? Infinity : 0);
}
export function settle(s: Save, bank = true, day?: string) {
  const r = s.run;
  if (!r || r.phase !== 'landed' || r.banked || !bank) return 0;
  r.banked = true;
  let earned = haulValue(r) + safeReturnBonus(r),
    c = COMMISSIONS[r.commission];
  if (r.mode === 'survey' && !s.completed.includes(c.id) && progress(r, c) >= c.goal) {
    earned += c.reward;
    s.completed.push(c.id);
  }
  s.credits += earned;
  s.stats.dives++;
  s.stats.catches += r.catches.length;
  s.stats.bestDepth = Math.max(s.stats.bestDepth, r.maxDepth);
  s.stats.bestChain = Math.max(s.stats.bestChain, r.chain);
  s.codex = [...new Set([...s.codex, ...r.tagged])];
  if (
    s.completed.filter((id) => COMMISSIONS[id].region === r.region).length >= 2 &&
    r.region === s.unlocked
  )
    s.unlocked = Math.min(5, s.unlocked + 1);
  // The platform supplies the UTC day as recorded action data.
  if (r.mode === 'daily' && day) {
    s.stats.daily[day] = Math.max(s.stats.daily[day] ?? 0, earned);
  }
  return earned;
}
export function redive(r: Expedition, random?: DeterministicPRNG) {
  if (r.phase !== 'landed' || r.banked || r.integrity <= 12 || !r.fish.some((fish) => fish.taken))
    return null;
  const n = start(r.seed + 7919, r.region, [], r.commission, r.mode, random);
  n.gear = { ...r.gear };
  n.integrity = r.integrity - 12;
  n.catches = structuredClone(r.catches);
  n.tagged = [...r.tagged];
  n.released = r.released;
  n.chain = r.chain + 1;
  n.maxDepth = r.maxDepth;
  n.score = r.score;
  n.gear.heat += 0.2;
  n.catchCombo = r.catchCombo ?? 0;
  n.bestCatchCombo = r.bestCatchCombo ?? 0;
  n.message = `Descent ${n.chain}: the haul stays at risk; the winch starts hotter.`;
  return n;
}
export function buy(s: Save, id: number) {
  const x = RIGS[id];
  if (!x || s.rigs.includes(id) || s.credits < x.cost) return false;
  s.credits -= x.cost;
  s.rigs.push(id);
  equip(s, id);
  return true;
}
export function equip(s: Save, id: number) {
  if (!s.rigs.includes(id)) return false;
  s.loadout = s.loadout.filter((n) => RIGS[n].kind !== RIGS[id].kind);
  s.loadout.push(id);
  return true;
}
export function contentFingerprint(seed: number) {
  const r = start(seed, seed % 6);
  return JSON.stringify(r.fish.map((f) => [f.species, f.depth, f.x]));
}
