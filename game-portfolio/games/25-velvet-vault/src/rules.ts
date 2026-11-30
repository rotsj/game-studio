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
    target: 6 + (i % 4) + Math.floor(fi / 2),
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
export const hashDay = (iso: string) => {
  let h = 2166136261;
  for (const c of iso) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};
export const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
export const roll = (seed: number) => {
  const r = seeded(seed);
  return [1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6)];
};
const handFor = (seed: number, stage: number) => {
  const o = (seed + stage * 5) % 8;
  return F.map((_, i) => i * 8 + ((o + i * 3) % 8))
    .filter((_, i) => i % 2 === stage % 2)
    .slice(0, 3);
};
export const initial = (seed = Date.now(), mode: Mode = 'run', tools: Tool[] = []): Game => ({
  seed,
  day: new Date().getUTCDate(),
  stage: 0,
  heat: 0,
  score: 0,
  rerolls: 2 + (tools.includes('velvetGlove') ? 1 : 0),
  dice: roll(seed),
  locked: [false, false, false],
  tools: [...new Set(tools)],
  hand: handFor(seed, 0),
  secured: [],
  log: ['Case open.'],
  status: 'playing',
  mode,
});
export const available = (g: Game) => g.hand.map((i) => contracts[i]);
export function valid(c: Contract, d: number[]) {
  const s = d.reduce((a, b) => a + b, 0);
  if (c.rule === 'pairs') return new Set(d).size < 3 && s >= c.target;
  if (c.rule === 'ascending')
    return (
      d
        .slice()
        .sort((a, b) => a - b)
        .every((v, i, a) => i === 0 || v > a[i - 1]) && s >= c.target
    );
  if (c.rule === 'even') return d.filter((x) => x % 2 === 0).length >= 2 && s >= c.target;
  if (c.rule === 'low') return Math.min(...d) <= 2 && s >= c.target;
  if (c.rule === 'high') return Math.max(...d) >= 5 && s >= c.target;
  return s >= c.target;
}
export const toggle = (g: Game, i: number): Game =>
  g.status !== 'playing' || !Number.isInteger(i) || i < 0 || i > 2
    ? g
    : {
        ...g,
        locked: g.locked.map((v, x) => (x === i ? !v : v)),
        log: [`Die ${i + 1} ${g.locked[i] ? 'released' : 'locked'}.`, ...g.log].slice(0, 4),
      };
export const reroll = (g: Game): Game =>
  g.status !== 'playing' || g.rerolls < 1
    ? g
    : {
        ...g,
        dice: roll(g.seed + g.stage * 31 + g.rerolls).map((v, i) => (g.locked[i] ? g.dice[i] : v)),
        rerolls: g.rerolls - 1,
        log: ['The crew recasts the loose dice.', ...g.log].slice(0, 4),
      };
export function attempt(g: Game, idx: number): Game {
  const c = contracts[idx];
  if (g.status !== 'playing' || !c || !g.hand.includes(idx)) return g;
  const cut = g.tools.includes('wireCutter') && ['pairs', 'ascending'].includes(c.rule),
    ok = valid(
      {
        ...c,
        rule: cut ? 'sum' : c.rule,
        target: c.target - (g.tools.includes('luckyCharm') ? 1 : 0),
      },
      g.dice,
    ),
    alarm = Math.max(1, c.heat - (g.tools.includes('falseBadge') ? 1 : 0)),
    heat = ok ? Math.max(0, g.heat - 1) : g.heat + alarm,
    stage = g.stage + 1,
    status: Game['status'] =
      heat >= 10 ? 'lost' : stage >= 12 && g.mode !== 'endless' ? 'won' : 'playing';
  return {
    ...g,
    stage,
    heat,
    score: g.score + (ok ? c.reward : 0),
    status,
    secured: ok ? [...new Set([...g.secured, c.id])] : g.secured,
    log: [
      ok ? `${c.name} secured: +${c.reward} cache.` : `${c.name} tripped! +${alarm} heat.`,
      ...g.log,
    ].slice(0, 4),
    hand: handFor(g.seed, stage),
    dice: roll(g.seed + stage * 97),
    locked: [false, false, false],
    rerolls: 2 + (g.tools.includes('velvetGlove') ? 1 : 0),
  };
}
export const buy = (g: Game, t: Tool): Game =>
  g.status !== 'playing' || g.tools.includes(t) || g.score < costs[t]
    ? g
    : { ...g, score: g.score - costs[t], tools: [...g.tools, t] };
const integer = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && Number.isInteger(x);
export const saveValid = (x: unknown): x is Game => {
  if (!x || typeof x !== 'object') return false;
  const g = x as Partial<Game>;
  return (
    ['seed', 'day', 'stage', 'heat', 'score', 'rerolls'].every(
      (k) => integer(g[k as keyof Game]) && (g[k as keyof Game] as number) >= 0,
    ) &&
    g.day! >= 1 &&
    g.day! <= 31 &&
    g.stage! <= 1000000 &&
    g.heat! <= 12 &&
    g.rerolls! <= 3 &&
    Array.isArray(g.dice) &&
    g.dice.length === 3 &&
    g.dice.every((n) => integer(n) && n >= 1 && n <= 6) &&
    Array.isArray(g.locked) &&
    g.locked.length === 3 &&
    g.locked.every((v) => typeof v === 'boolean') &&
    Array.isArray(g.tools) &&
    g.tools.every((t) => Object.hasOwn(costs, t)) &&
    new Set(g.tools).size === g.tools.length &&
    Array.isArray(g.hand) &&
    g.hand.length === 3 &&
    g.hand.every((i) => integer(i) && i >= 0 && i < 48) &&
    Array.isArray(g.secured) &&
    g.secured.every((x) => contracts.some((c) => c.id === x)) &&
    new Set(g.secured).size === g.secured.length &&
    Array.isArray(g.log) &&
    g.log.every((x) => typeof x === 'string') &&
    ['playing', 'won', 'lost'].includes(g.status ?? '') &&
    ['run', 'daily', 'endless'].includes(g.mode ?? '')
  );
};
