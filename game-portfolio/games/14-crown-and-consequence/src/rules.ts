import { DeterministicPRNG } from '@nullbound/core';
import {
  ARCS,
  CARDS,
  CARDS_BY_ARC,
  CHARACTERS,
  ERAS,
  TRAITS,
  ENDINGS,
  type Card,
  type Choice,
  type Vector,
} from './content';
export type Mode = 'campaign' | 'daily' | 'endless';
export type Due = { year: number; delta: Vector; text: string; flag?: string; source: string };
export type Reign = {
  version: 1;
  mode: Mode;
  seed: number;
  era: number;
  cycle: number;
  year: number;
  reignYear: number;
  ruler: number;
  trait: string;
  resources: Vector;
  steps: Record<string, number>;
  flags: string[];
  memory: Record<string, number>;
  queue: Due[];
  card: string;
  status: 'court' | 'era' | 'dead' | 'won';
  cause: string;
  ending: string | null;
  history: { year: number; card: string; choice: 'left' | 'right'; text: string }[];
  announcements: string[];
  choices: number;
  promises: number;
  fulfilled: number;
  deaths: number;
  rescues: number;
  peak: number[];
  trough: number[];
};
export type Dynasty = {
  version: 1;
  unlockedEra: number;
  unlockedTraits: string[];
  endings: string[];
  bestYears: number;
  completed: number;
  reigns: number;
  chronicle: { ruler: number; year: number; era: number; cause: string; ending: string | null }[];
  records: Record<string, number>;
};
export const AXES = ['Rites', 'People', 'Guard', 'Treasury'];
export const freshDynasty = (): Dynasty => ({
  version: 1,
  unlockedEra: 0,
  unlockedTraits: ['listener', 'steward'],
  endings: [],
  bestYears: 0,
  completed: 0,
  reigns: 0,
  chronicle: [],
  records: {},
});
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const has = (r: Reign, f: string) => r.flags.includes(f);
function flag(r: Reign, f: string) {
  if (!has(r, f)) r.flags.push(f);
}
export function newReign(
  seed = 7183,
  mode: Mode = 'campaign',
  trait = 'listener',
  era = 0,
  prng?: DeterministicPRNG,
): Reign {
  const rng = prng ?? new DeterministicPRNG(seed);
  const t = TRAITS.find((t) => t.id === trait) ?? TRAITS[0],
    resources = [49, 49, 49, 54].map(
      (n, i) => n + (t.modifier[i] ?? 0) + rng.nextInt(-2, 2),
    ) as Vector;
  const r: Reign = {
    version: 1,
    mode,
    seed,
    era: clamp(Math.floor(era), 0, 5),
    cycle: 0,
    year: 1,
    reignYear: 0,
    ruler: 1,
    trait: t.id,
    resources,
    steps: Object.fromEntries(ARCS.map((a) => [a.id, 0])),
    flags: [],
    memory: Object.fromEntries(CHARACTERS.map((c) => [c.id, 0])),
    queue: [],
    card: '',
    status: 'court',
    cause: '',
    ending: null,
    history: [],
    announcements: [
      'Four powers share your throne. A deserted faction and an overmighty faction can both end a reign.',
    ],
    choices: 0,
    promises: 0,
    fulfilled: 0,
    deaths: 0,
    rescues: 0,
    peak: [...resources],
    trough: [...resources],
  };
  draw(r, rng);
  return r;
}
function draw(r: Reign, prng?: DeterministicPRNG) {
  const arcs = ERAS[r.era].arcs.filter((id) => r.steps[id] < 10);
  if (!arcs.length) {
    r.status = r.era === 5 && r.mode !== 'endless' ? 'won' : 'era';
    if (r.status === 'won') {
      settle(r, Infinity);
      if (!collapse(r)) {
        r.ending = endingFor(r);
        r.cause = 'The last festival has ended. The next generation inherits your choices.';
      }
    }
    return;
  }
  const rng = prng ?? new DeterministicPRNG(r.seed + r.year * 7);
  const ties = new Map(arcs.map((id) => [id, rng.nextInt(0, 10)]));
  const order = arcs
    .slice()
    .sort((a, b) => r.steps[a] - r.steps[b] || (ties.get(a) ?? 0) - (ties.get(b) ?? 0));
  const arc = order[0];
  let step = r.steps[arc];
  while (step < 10) {
    const card = CARDS_BY_ARC[arc][step];
    if (!card.requires || card.requires.every((f) => has(r, f))) {
      r.card = card.id;
      return;
    }
    step++;
    r.steps[arc] = step;
  }
  draw(r, rng);
}
export function currentCard(r: Reign): Card {
  const base = CARDS.find((c) => c.id === r.card) ?? CARDS[0];
  if (base.conditional && has(r, base.conditional.flag))
    return {
      ...base,
      text: base.conditional.text,
      left: base.conditional.left ?? base.left,
      right: base.conditional.right ?? base.right,
    };
  return base;
}
export function choiceDelta(r: Reign, choice: Choice, card = currentCard(r)): Vector {
  const d = [...choice.delta] as Vector;
  if (r.trait === 'listener' && d[1] < 0) d[1] = Math.ceil(d[1] * 0.8);
  if (r.trait === 'steward' && d[3] < 0) d[3] = Math.min(0, d[3] + 2);
  if (r.trait === 'devout' && d[0] > 0) d[0] += 2;
  if (r.trait === 'veteran' && d[2] < 0) d[2] = Math.min(0, d[2] + 1);
  if (r.trait === 'curious' && ['press', 'clock', 'mirror'].includes(card.arc)) {
    d[3] += 2;
    d[1] -= 1;
  }
  if (r.trait === 'merciful') {
    if (d[1] > 0) d[1] += 2;
    else if (d[1] < 0) d[1] -= 1;
  }
  if (r.trait === 'gardener' && ['canal', 'border', 'roots', 'winter'].includes(card.arc)) {
    d[1] += 2;
    if (d[3] < 0) d[3]++;
  }
  const memory = r.memory[card.character] ?? 0;
  if (memory >= 4 && d[3] < 0) d[3]++;
  if (memory <= -4) d[2]--;
  return d;
}
function apply(r: Reign, delta: Vector) {
  for (let i = 0; i < 4; i++) {
    r.resources[i] = Math.round((r.resources[i] + delta[i]) * 10) / 10;
    r.peak[i] = Math.max(r.peak[i], r.resources[i]);
    r.trough[i] = Math.min(r.trough[i], r.resources[i]);
  }
}
function settle(r: Reign, year: number) {
  const due = r.queue.filter((q) => q.year <= year);
  r.queue = r.queue.filter((q) => q.year > year);
  for (const q of due) {
    const delta = q.delta.map((n) =>
      r.trait === 'resolute' && n < 0 ? Math.ceil(n * 0.55) : n,
    ) as Vector;
    apply(r, delta);
    if (q.flag) flag(r, q.flag);
    r.announcements.unshift(q.text);
    r.fulfilled++;
  }
  r.announcements = r.announcements.slice(0, 6);
}
const low = [
  'The rites abandon your name. No one swears your laws again.',
  'The wards rise. The crowd carries the gates away.',
  'The guard deserts its posts. A border captain takes the throne.',
  'The treasury is empty. Creditors buy the palace keys.',
];
const high = [
  'The temples crown their own voice. You are kept as a sacred ornament.',
  'The city makes you a legend while refusing to obey a living ruler.',
  'The army no longer needs a crown to issue commands.',
  'Hoarded wealth stops circulating. The merchant houses close the city around you.',
];
function collapse(r: Reign) {
  const index = r.resources.findIndex((n) => n <= 0 || n >= 100);
  if (index < 0) return false;
  r.status = 'dead';
  r.cause = r.resources[index] <= 0 ? low[index] : high[index];
  r.ending = 'crown-of-ash';
  r.deaths++;
  return true;
}
export function choose(r: Reign, side: 'left' | 'right', prng?: DeterministicPRNG) {
  if (r.status !== 'court') return false;
  const card = currentCard(r),
    choice = card[side],
    other = card[side === 'left' ? 'right' : 'left'];
  r.announcements = [];
  apply(r, choiceDelta(r, choice, card));
  if (other.flag) r.flags = r.flags.filter((f) => f !== other.flag);
  if (choice.flag) flag(r, choice.flag);
  r.memory[card.character] = clamp(
    (r.memory[card.character] ?? 0) + Math.sign(choice.delta[1] + choice.delta[0] * 0.5),
    -6,
    6,
  );
  if (choice.delay) {
    r.queue.push({
      year: r.year + choice.delay.after,
      delta: [...choice.delay.delta],
      text: choice.delay.text,
      flag: choice.delay.flag,
      source: card.id,
    });
    r.promises++;
    r.announcements.push(
      `A consequence from ${CHARACTERS.find((c) => c.id === card.character)?.name ?? 'court'} is due in ${choice.delay.after} years.`,
    );
  }
  r.history.push({ year: r.year, card: card.id, choice: side, text: choice.text });
  r.history = r.history.slice(-120);
  r.steps[card.arc] = Math.max(r.steps[card.arc], card.step);
  r.choices++;
  r.year++;
  r.reignYear++;
  // A transparent annual budget: trade brings coin; ceremony and patrols need upkeep.
  apply(r, [-1, -0.8, -0.8, 1.2]);
  settle(r, r.year);
  if (!collapse(r)) draw(r, prng);
  return true;
}
export function nextEra(r: Reign, trait = r.trait, prng?: DeterministicPRNG) {
  if (r.status !== 'era' || !TRAITS.some((t) => t.id === trait)) return false;
  r.era++;
  if (r.era > 5) {
    r.era = 0;
    r.cycle++;
    r.steps = Object.fromEntries(ARCS.map((a) => [a.id, 0]));
    apply(r, [-3, -3, -3, -3]);
    r.announcements = ['Another century opens. Old promises return in new mouths.'];
  }
  r.ruler++;
  r.reignYear = 0;
  r.trait = trait;
  r.status = 'court';
  r.cause = '';
  r.ending = null;
  const t = TRAITS.find((t) => t.id === trait)!;
  apply(r, t.modifier.map((n) => Number(n ?? 0) * 0.5) as Vector);
  if (!collapse(r)) draw(r, prng);
  return true;
}
export function successor(r: Reign, trait = r.trait, prng?: DeterministicPRNG) {
  if (r.status !== 'dead' || !TRAITS.some((t) => t.id === trait)) return false;
  r.ruler++;
  r.reignYear = 0;
  r.year++;
  r.trait = trait;
  r.resources = [48, 48, 48, 52];
  r.status = 'court';
  r.cause = '';
  r.ending = null;
  r.rescues++;
  r.announcements = [
    'An heir takes the chair. Promises, relationships and unfinished petitions survive the funeral.',
  ];
  settle(r, r.year);
  if (!collapse(r)) draw(r, prng);
  return true;
}
export function eligibleEndings(r: Reign) {
  if (r.status === 'dead') return ['crown-of-ash'];
  const [faith, folk, guard, coin] = r.resources;
  const candidates: [string, boolean, number][] = [
    ['garden-republic', has(r, 'living-grove') && has(r, 'assembly-compact'), folk],
    ['water-crown', has(r, 'chartered-water') && has(r, 'crown-veto'), coin],
    ['mercy-ledger', has(r, 'care-houses'), (faith + folk) / 2],
    ['fortress-spring', has(r, 'border-fort') && has(r, 'guarded-grain'), guard],
    [
      'paper-constellation',
      has(r, 'free-press') && has(r, 'open-future'),
      55 + (has(r, 'open-record') ? 15 : 0),
    ],
    [
      'brass-compact',
      has(r, 'worker-looms') && has(r, 'assembly-compact'),
      50 + (has(r, 'worker-ledger') ? 15 : 0),
    ],
    [
      'salt-league',
      has(r, 'harbour-league') && has(r, 'orchard-peace'),
      50 + (has(r, 'city-treaty') ? 16 : 0),
    ],
    ['candle-law', has(r, 'open-bells') && has(r, 'quarantine-law'), faith],
    [
      'heir-of-questions',
      has(r, 'rowan-succession') && has(r, 'youth-seat'),
      50 + (has(r, 'ward-walk') ? 15 : 0),
    ],
    [
      'council-dawn',
      has(r, 'council-succession') && has(r, 'open-debates'),
      50 + (has(r, 'law-salute') ? 12 : 0),
    ],
    ['quiet-harbour', has(r, 'naval-charter'), 100 - Math.abs(coin - guard) - Math.abs(coin - 50)],
    ['many-voices', has(r, 'many-vigil'), 100 - Math.abs(faith - folk) - Math.abs(faith - 50)],
    ['iron-calendar', has(r, 'iron-legacy') && has(r, 'master-looms'), guard + 10],
    ['open-table', has(r, 'shared-grain') && has(r, 'common-canal'), folk + 8],
    ['unfinished-city', true, 20],
  ];
  return candidates
    .filter(([, ok]) => ok)
    .sort((a, b) => b[2] - a[2])
    .map(([id]) => id);
}
export function endingFor(r: Reign) {
  return eligibleEndings(r)[0];
}
export function chooseLegacy(r: Reign, id: string) {
  if (r.status !== 'won' || !eligibleEndings(r).includes(id)) return false;
  r.ending = id;
  return true;
}
export function record(d: Dynasty, r: Reign) {
  d.unlockedEra = Math.max(d.unlockedEra, r.era);
  d.bestYears = Math.max(d.bestYears, r.year - 1);
  d.reigns = Math.max(d.reigns, r.ruler);
  for (const trait of TRAITS.slice(0, Math.min(8, 2 + r.era)))
    if (!d.unlockedTraits.includes(trait.id)) d.unlockedTraits.push(trait.id);
  const key = `${r.seed}:${r.mode}:${r.ruler}:${r.year}:${r.status}`;
  if (r.ending && !d.endings.includes(r.ending)) d.endings.push(r.ending);
  if (d.records[key] !== undefined) return;
  d.records[key] = r.choices;
  if (r.status === 'dead' || r.status === 'won' || r.status === 'era') {
    d.chronicle.push({
      ruler: r.ruler,
      year: r.year,
      era: r.era,
      cause: r.cause || `${ERAS[r.era].name} settled.`,
      ending: r.ending,
    });
    d.chronicle = d.chronicle.slice(-80);
  }
  if (r.status === 'won') {
    d.completed++;
    for (const t of TRAITS) if (!d.unlockedTraits.includes(t.id)) d.unlockedTraits.push(t.id);
  }
  if (r.ending && !d.endings.includes(r.ending)) d.endings.push(r.ending);
}
export function forecast(r: Reign, side: 'left' | 'right') {
  const next = structuredClone(r);
  choose(next, side);
  return next;
}
export function policy(r: Reign) {
  const score = (x: Reign) => {
    if (x.status === 'dead') return -1e8;
    const future = [...x.resources];
    for (const q of x.queue) for (let i = 0; i < 4; i++) future[i] += q.delta[i] * 0.7;
    return (
      -future.reduce(
        (sum, n) => sum + Math.pow((n - 50) / 20, 4) * 10 + Math.pow((n - 50) / 20, 2),
        0,
      ) +
      x.fulfilled * 0.01
    );
  };
  const left = forecast(r, 'left'),
    right = forecast(r, 'right');
  return score(left) >= score(right) ? 'left' : 'right';
}
export function validReign(v: unknown): v is Reign {
  if (!v || typeof v !== 'object') return false;
  const r = v as Reign;
  const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
  return (
    r.version === 1 &&
    ['campaign', 'daily', 'endless'].includes(r.mode) &&
    Number.isInteger(r.seed) &&
    r.seed >= 0 &&
    Number.isInteger(r.era) &&
    r.era >= 0 &&
    r.era < 6 &&
    Number.isInteger(r.cycle) &&
    r.cycle >= 0 &&
    Number.isInteger(r.year) &&
    r.year >= 1 &&
    Number.isInteger(r.ruler) &&
    r.ruler >= 1 &&
    TRAITS.some((t) => t.id === r.trait) &&
    Array.isArray(r.resources) &&
    r.resources.length === 4 &&
    r.resources.every((n) => finite(n) && n >= -100 && n <= 200) &&
    !!r.steps &&
    ARCS.every(
      (a) => Number.isInteger(r.steps[a.id]) && r.steps[a.id] >= 0 && r.steps[a.id] <= 10,
    ) &&
    Array.isArray(r.flags) &&
    r.flags.length <= 300 &&
    r.flags.every((f) => typeof f === 'string' && f.length < 100) &&
    !!r.memory &&
    CHARACTERS.every((c) => finite(r.memory[c.id]) && Math.abs(r.memory[c.id]) <= 6) &&
    Array.isArray(r.queue) &&
    r.queue.length <= 120 &&
    r.queue.every(
      (q) =>
        Number.isInteger(q.year) &&
        q.year >= 1 &&
        Array.isArray(q.delta) &&
        q.delta.length === 4 &&
        q.delta.every(finite) &&
        typeof q.text === 'string' &&
        typeof q.source === 'string',
    ) &&
    CARDS.some((c) => c.id === r.card) &&
    ['court', 'era', 'dead', 'won'].includes(r.status) &&
    typeof r.cause === 'string' &&
    (r.ending === null || ENDINGS.some((e) => e.id === r.ending)) &&
    Array.isArray(r.history) &&
    r.history.length <= 120 &&
    r.history.every(
      (e) =>
        Number.isInteger(e.year) &&
        CARDS.some((c) => c.id === e.card) &&
        ['left', 'right'].includes(e.choice),
    ) &&
    Array.isArray(r.announcements) &&
    r.announcements.every((s) => typeof s === 'string') &&
    ['choices', 'promises', 'fulfilled', 'deaths', 'rescues', 'reignYear'].every(
      (k) => finite(r[k as keyof Reign]) && Number(r[k as keyof Reign]) >= 0,
    ) &&
    Array.isArray(r.peak) &&
    r.peak.length === 4 &&
    r.peak.every(finite) &&
    Array.isArray(r.trough) &&
    r.trough.length === 4 &&
    r.trough.every(finite)
  );
}
export function validDynasty(v: unknown): v is Dynasty {
  if (!v || typeof v !== 'object') return false;
  const d = v as Dynasty;
  return (
    d.version === 1 &&
    Number.isInteger(d.unlockedEra) &&
    d.unlockedEra >= 0 &&
    d.unlockedEra < 6 &&
    Array.isArray(d.unlockedTraits) &&
    d.unlockedTraits.every((id) => TRAITS.some((t) => t.id === id)) &&
    Array.isArray(d.endings) &&
    d.endings.every((id) => ENDINGS.some((e) => e.id === id)) &&
    ['bestYears', 'completed', 'reigns'].every(
      (k) =>
        typeof d[k as keyof Dynasty] === 'number' &&
        Number.isFinite(d[k as keyof Dynasty]) &&
        Number(d[k as keyof Dynasty]) >= 0,
    ) &&
    Array.isArray(d.chronicle) &&
    d.chronicle.length <= 80 &&
    !!d.records &&
    Object.values(d.records).every((n) => Number.isFinite(n) && n >= 0)
  );
}
