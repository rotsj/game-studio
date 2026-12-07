import { DeterministicPRNG } from '@nullbound/core';

export type Family = 'gallery' | 'mint' | 'observatory' | 'archive' | 'conservatory' | 'casino';
export type Tool = 'velvetGlove' | 'wireCutter' | 'falseBadge' | 'luckyCharm';
export type Mode = 'run' | 'daily' | 'endless';
export type Contract = {
  id: string;
  family: Family;
  name: string;
  target: number;
  heat: number;
  rule: string;
  reward: number;
};
export type Chapter = { name: string; rule: string; rerollHeat: number; targetBonus: number };
export type Assessment = {
  valid: boolean;
  target: number;
  reward: number;
  heat: number;
  bonus: number;
  multiplier: number;
};
export type Game = {
  seed: number;
  day: number;
  stage: number;
  heat: number;
  score: number;
  rerolls: number;
  dice: number[];
  locked: boolean[];
  tools: Tool[];
  hand: number[];
  secured: string[];
  log: string[];
  status: 'playing' | 'won' | 'lost';
  mode: Mode;
  combo: number;
  bestCombo: number;
  lastGain: number;
  lastBonus: number;
  misses: number;
  attempts: number;
};
const F: Family[] = ['gallery', 'mint', 'observatory', 'archive', 'conservatory', 'casino'];
const N: Record<Family, string[]> = {
  gallery: [
    'Velvet Frame',
    'Saffron Idol',
    'Silent Portrait',
    'Crown of Glass',
    'Mercury Triptych',
    'Ivory Mask',
    'Ruby Saint',
    'Midnight Canvas',
  ],
  mint: [
    'Copper Press',
    'Obsidian Coin',
    'Ledger Stamp',
    'Golden Die',
    'Counterfeit Plate',
    'Silver Echelon',
    'Cobalt Token',
    'Vaulted Bar',
  ],
  observatory: [
    'Lunar Lens',
    'Solar Orrery',
    'Comet Dial',
    'Star Map',
    'Aperture Key',
    'Zenith Prism',
    'Orbit Clock',
    'Eclipse Mirror',
  ],
  archive: [
    'Redacted Folio',
    'Cipher Cabinet',
    'Ashen Index',
    'Witness Reel',
    'Atlas of Knots',
    'Sealed Margin',
    'Ink Reliquary',
    'Last Testament',
  ],
  conservatory: [
    'Orchid Bell',
    'Glass Fern',
    'Moth Orchid',
    'Thorned Crown',
    'Winter Rose',
    'Canary Cage',
    'Moss Reliquary',
    'Vine Compass',
  ],
  casino: [
    'Gilded Chip',
    'Roulette Heart',
    'Dealer Bell',
    'Loaded Crown',
    'Velour Card',
    'House Key',
    'Fortune Wheel',
    'Lucky Rabbit',
  ],
};
export const contracts: Contract[] = F.flatMap((family, fi) =>
  N[family].map((name, i) => ({
    id: `${family}-${i + 1}`,
    family,
    name,
    target: 10 + (i % 4) + Math.floor(fi / 2),
    heat: 2 + (i % 2),
    reward: 3 + i + fi,
    rule: ['pairs', 'ascending', 'even', 'low', 'high', 'sum'][fi],
  })),
);
export const costs: Record<Tool, number> = {
  velvetGlove: 6,
  wireCutter: 8,
  falseBadge: 7,
  luckyCharm: 9,
};
const chapters: Chapter[] = [
  { name: 'QUIET WING', rule: 'Clean recasts', rerollHeat: 0, targetBonus: 0 },
  { name: 'LASER WING', rule: 'Each recast raises heat', rerollHeat: 1, targetBonus: 0 },
  { name: 'HIGH STAKES', rule: 'Tighter totals, hotter recasts', rerollHeat: 1, targetBonus: 2 },
];
export const chapter = (g: Pick<Game, 'stage'>): Chapter =>
  chapters[Math.min(2, Math.floor(g.stage / 4))];
export const hashDay = (iso: string) => {
  let h = 2166136261;
  for (const c of iso) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};
export const rollWithPrng = (prng: DeterministicPRNG): number[] =>
  Array.from({ length: 5 }, () => prng.nextInt(1, 6));
export const roll = (seed: number) => rollWithPrng(new DeterministicPRNG(seed));
const handFor = (seed: number, stage: number, attempts = 0) =>
  stage === 0 && attempts === 0
    ? [0, 9, 33]
    : F.map(
        (_, i) => i * 8 + (((Math.abs(seed + stage * 5 + attempts * 11) % 8) + i * 3 + stage) % 8),
      )
        .filter((_, i) => i % 2 === stage % 2)
        .slice(0, 3);
const recasts = (tools: Tool[]) => 2 + Number(tools.includes('velvetGlove'));
export const initial = (
  seed = Date.now(),
  mode: Mode = 'run',
  tools: Tool[] = [],
  day = new Date().getUTCDate(),
): Game => {
  const kit = [...new Set(tools)].slice(0, 2);
  return {
    seed,
    day,
    stage: 0,
    heat: 0,
    score: 0,
    rerolls: recasts(kit),
    dice: [2, 2, 3, 4, 5],
    locked: [false, false, false, false, false],
    tools: kit,
    hand: handFor(seed, 0),
    secured: [],
    log: ['The first lock is already in reach.'],
    status: 'playing',
    mode,
    combo: 0,
    bestCombo: 0,
    lastGain: 0,
    lastBonus: 0,
    misses: 0,
    attempts: 0,
  };
};
export const available = (g: Game) => g.hand.map((i) => contracts[i]);
export function valid(c: Contract, d: number[]) {
  const sum = d.reduce((a, b) => a + b, 0),
    faces = new Set(d).size;
  if (c.rule === 'pairs') return faces < d.length && sum >= c.target;
  if (c.rule === 'ascending') return faces >= 4 && sum >= c.target;
  if (c.rule === 'even') return d.filter((x) => x % 2 === 0).length >= 3 && sum >= c.target;
  if (c.rule === 'low') return d.filter((x) => x <= 2).length >= 2 && sum >= c.target;
  if (c.rule === 'high') return d.filter((x) => x >= 5).length >= 2 && sum >= c.target;
  return sum >= c.target;
}
export const assess = (g: Game, idx: number): Assessment => {
  const c = contracts[idx],
    wing = chapter(g);
  if (!c) return { valid: false, target: 0, reward: 0, heat: 0, bonus: 0, multiplier: 1 };
  const target = Math.max(1, c.target + wing.targetBonus - Number(g.tools.includes('luckyCharm')));
  const rule =
    g.tools.includes('wireCutter') && ['pairs', 'ascending'].includes(c.rule) ? 'sum' : c.rule;
  const multiplier = Math.min(4, g.combo + 1),
    bonus = g.rerolls * multiplier;
  return {
    valid: valid({ ...c, rule, target }, g.dice),
    target,
    reward: c.reward * multiplier + bonus,
    heat: Math.max(1, c.heat - Number(g.tools.includes('falseBadge'))),
    bonus,
    multiplier,
  };
};
export const toggle = (g: Game, i: number): Game =>
  g.status !== 'playing' || !Number.isInteger(i) || i < 0 || i >= 5
    ? g
    : {
        ...g,
        locked: g.locked.map((v, x) => (x === i ? !v : v)),
        log: [`Die ${i + 1} ${g.locked[i] ? 'released' : 'locked'}.`, ...g.log].slice(0, 4),
      };
export const reroll = (g: Game, prng?: DeterministicPRNG): Game => {
  if (g.status !== 'playing' || g.rerolls < 1 || g.locked.every(Boolean)) return g;
  const wing = chapter(g),
    heat = g.heat + wing.rerollHeat,
    status: Game['status'] = heat >= 10 ? 'lost' : 'playing';
  const rolled = prng
    ? rollWithPrng(prng)
    : roll(g.seed + g.stage * 31 + g.attempts * 17 + g.rerolls);
  return {
    ...g,
    heat,
    status,
    dice: rolled.map((v, i) => (g.locked[i] ? g.dice[i] : v)),
    rerolls: g.rerolls - 1,
    log: [
      wing.rerollHeat
        ? 'The lasers notice the recast: +1 heat.'
        : 'The crew recasts the loose dice.',
      ...g.log,
    ].slice(0, 4),
  };
};
export function attempt(g: Game, idx: number, prng?: DeterministicPRNG): Game {
  if (g.status !== 'playing' || !g.hand.includes(idx)) return g;
  const c = contracts[idx],
    check = assess(g, idx),
    nextAttempt = g.attempts + 1;
  if (!check.valid) {
    const heat = g.heat + check.heat,
      status: Game['status'] = heat >= 10 ? 'lost' : 'playing';
    const nextDice = prng
      ? rollWithPrng(prng)
      : roll(g.seed + g.stage * 97 + nextAttempt * 13);
    return {
      ...g,
      heat,
      status,
      combo: 0,
      lastGain: 0,
      lastBonus: 0,
      misses: g.misses + 1,
      attempts: nextAttempt,
      hand: handFor(g.seed, g.stage, nextAttempt),
      dice: nextDice,
      locked: [false, false, false, false, false],
      rerolls: recasts(g.tools),
      log: [
        `${c.name}: ${Math.max(0, check.target - g.dice.reduce((sum, die) => sum + die, 0)) > 0 ? `${check.target - g.dice.reduce((sum, die) => sum + die, 0)} short of the total` : 'pattern missed'}. +${check.heat} heat.`,
        ...g.log,
      ].slice(0, 4),
    };
  }
  const stage = g.stage + 1,
    combo = g.combo + 1,
    heat = Math.max(0, g.heat - 1),
    status: Game['status'] = stage >= 12 && g.mode !== 'endless' ? 'won' : 'playing';
  const nextDice = prng
    ? rollWithPrng(prng)
    : roll(g.seed + stage * 97 + nextAttempt * 13);
  return {
    ...g,
    stage,
    heat,
    score: g.score + check.reward,
    status,
    combo,
    bestCombo: Math.max(g.bestCombo, combo),
    lastGain: check.reward,
    lastBonus: check.bonus,
    secured: [...new Set([...g.secured, c.id])],
    attempts: nextAttempt,
    hand: handFor(g.seed, stage, nextAttempt),
    dice: nextDice,
    locked: [false, false, false, false, false],
    rerolls: recasts(g.tools),
    log: [
      `${c.name} secured: +${check.reward} cache · x${check.multiplier} chain.`,
      ...g.log,
    ].slice(0, 4),
  };
}
export const buy = (g: Game, t: Tool): Game =>
  g.status !== 'playing' || g.tools.includes(t) || g.tools.length >= 2 || g.score < costs[t]
    ? g
    : { ...g, score: g.score - costs[t], tools: [...g.tools, t] };
const integer = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && Number.isInteger(x);
export const saveValid = (x: unknown): x is Game => {
  if (!x || typeof x !== 'object') return false;
  const g = x as Partial<Game>;
  return (
    [
      'seed',
      'day',
      'stage',
      'heat',
      'score',
      'rerolls',
      'combo',
      'bestCombo',
      'lastGain',
      'lastBonus',
      'misses',
      'attempts',
    ].every((k) => integer(g[k as keyof Game]) && (g[k as keyof Game] as number) >= 0) &&
    g.day! >= 1 &&
    g.day! <= 31 &&
    g.stage! <= 1000000 &&
    g.heat! <= 12 &&
    g.rerolls! <= 3 &&
    g.combo! <= g.stage! &&
    g.bestCombo! <= g.stage! &&
    Array.isArray(g.dice) &&
    g.dice.length === 5 &&
    g.dice.every((n) => integer(n) && n >= 1 && n <= 6) &&
    Array.isArray(g.locked) &&
    g.locked.length === 5 &&
    g.locked.every((v) => typeof v === 'boolean') &&
    Array.isArray(g.tools) &&
    g.tools.length <= 2 &&
    g.tools.every((t) => Object.hasOwn(costs, t)) &&
    new Set(g.tools).size === g.tools.length &&
    Array.isArray(g.hand) &&
    g.hand.length === 3 &&
    g.hand.every((i) => integer(i) && i >= 0 && i < 48) &&
    Array.isArray(g.secured) &&
    g.secured.every((id) => contracts.some((c) => c.id === id)) &&
    new Set(g.secured).size === g.secured.length &&
    Array.isArray(g.log) &&
    g.log.every((s) => typeof s === 'string') &&
    ['playing', 'won', 'lost'].includes(g.status ?? '') &&
    ['run', 'daily', 'endless'].includes(g.mode ?? '')
  );
};
