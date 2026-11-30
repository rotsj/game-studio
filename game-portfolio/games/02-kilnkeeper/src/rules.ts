export type Family = 'table' | 'garden' | 'guild' | 'festival';
export type Recipe = 'bright' | 'smoke';
export type Order = {
  name: string;
  clay: number;
  glaze: number;
  heat: number;
  fee: number;
  renown: number;
  description: string;
  family: Family;
  recipe: Recipe;
};
const names = [
  ['Dawn cups', 'Rain bowl', 'Cobalt flask', 'Seed plates', 'Orchard jar', 'Cloud teapot'],
  ['Reed tumblers', 'Sun tile', 'Harvest urn', 'Ember dishes', 'Night-glaze vase', 'Guild amphora'],
  [
    'Lantern shades',
    'River plates',
    'Cider crocks',
    'Blue reliquary',
    'Market whistles',
    'Moon jars',
  ],
  [
    'Crimson banner tiles',
    'Pilgrim cups',
    'Winter seed pots',
    'Festival dragon',
    'Star kiln bell',
    'Mayor’s vase',
  ],
] as const;
export const commissions: Order[] = names.flatMap((group, family) =>
  group.map((name, i) => ({
    name,
    family: (['table', 'garden', 'guild', 'festival'] as Family[])[family],
    clay: 2 + ((i + family) % 4),
    glaze: 1 + (i % 3),
    heat: 4 + ((i * 2 + family) % 6),
    fee: 12 + family * 7 + i * 3,
    renown: 3 + family + Math.floor(i / 2),
    recipe: i % 2 ? 'smoke' : 'bright',
    description: `${['Town tableware', 'Hillside harvest', 'Guild showcase', 'Market festival'][family]} — ${i % 2 ? 'a low-glaze smoke firing' : 'a costly bright glaze firing'}.`,
  })),
);
export type Specialty = 'none' | 'flue' | 'press';
export type State = {
  version: 4;
  seed: number;
  season: number;
  day: number;
  clay: number;
  fuel: number;
  glaze: number;
  heat: number;
  coins: number;
  renown: number;
  fired: number;
  kiln: Specialty;
  order: number;
  market: number[];
  completed: number[];
  families: Family[];
  log: string[];
  ended?: 'won' | 'lost';
};
const rng = (seed: number) => (Math.imul(seed, 1664525) + 1013904223) >>> 0;
/** Deterministic Fisher-Yates means one seed always makes the same market board. */
export const marketFor = (seed: number, season: number) => {
  const board = Array.from({ length: 6 }, (_, i) => season * 6 + i);
  let n = rng(seed ^ Math.imul(season + 1, 0x9e3779b9));
  for (let i = board.length - 1; i > 0; i--) {
    n = rng(n);
    const j = n % (i + 1);
    [board[i], board[j]] = [board[j], board[i]];
  }
  return board.slice(0, 4);
};
export const fresh = (seed = 83491): State => {
  const market = marketFor(seed, 0);
  return {
    version: 4,
    seed,
    season: 0,
    day: 1,
    clay: 12,
    fuel: 9,
    glaze: 7,
    heat: 0,
    coins: 18,
    renown: 0,
    fired: 0,
    kiln: 'none',
    order: market[0],
    market,
    completed: Array(24).fill(0),
    families: [],
    log: ['The spring board is posted. Each signed contract can be fired once.'],
  };
};
export type Action =
  'dig' | 'split' | 'glaze' | 'stoke' | 'fire' | 'cool' | 'flue' | 'press' | 'upgrade';
export const weather = (s: State) =>
  ['clear', 'sun', 'rain', 'wind'][(s.seed + s.day * 3 + s.season) % 4];
export const recipeNeeds = (o: Order) => ({
  glaze: o.recipe === 'bright' ? o.glaze : Math.max(0, o.glaze - 1),
  heat: o.heat,
});
const note = (s: State, message: string) => ({ ...s, log: [message, ...s.log].slice(0, 5) });
function day(s: State): State {
  if (s.day <= 10) return s;
  const season = s.season + 1;
  const won = s.renown >= 34 && s.fired >= 8 && new Set(s.families).size >= 3;
  if (season >= 4)
    return note(
      { ...s, season: 4, day: 10, ended: won ? 'won' : 'lost' },
      won
        ? 'The guild raises your cobalt maker’s mark.'
        : 'The four markets close before your name travels.',
    );
  const market = marketFor(s.seed, season);
  return note(
    { ...s, season, day: 1, heat: Math.max(0, s.heat - 2), market, order: market[0] },
    'A new market board arrives. Unsigned work is gone.',
  );
}
export function choose(s: State, order: number): State {
  return !s.ended && s.market.includes(order) && !s.completed[order] ? { ...s, order } : s;
}
export function act(s: State, a: Action): State {
  if (s.ended) return s;
  const n = { ...s, day: s.day + 1 };
  if (a === 'dig')
    return day(
      note(
        { ...n, clay: s.clay + 3 + Number(s.kiln === 'press') * 2 },
        s.kiln === 'press'
          ? 'The clay press gives five clean wedges.'
          : 'Clay from the greenbank is ready.',
      ),
    );
  if (a === 'split') return day(note({ ...n, fuel: s.fuel + 4 }, 'Goldwood is stacked.'));
  if (a === 'glaze')
    return s.coins < 5
      ? note(s, 'Need 5 coins for bright glaze.')
      : day(
          note(
            { ...n, coins: s.coins - 5, glaze: s.glaze + 3 },
            'Cobalt and crimson glaze arrive.',
          ),
        );
  if (a === 'stoke') {
    if (s.fuel < 1) return note(s, 'Split goldwood before stoking.');
    const draft =
      (weather(s) === 'rain' ? 2 : weather(s) === 'sun' ? 4 : 3) + Number(s.kiln === 'flue');
    return day(
      note(
        { ...n, fuel: s.fuel - 1, heat: Math.min(12, s.heat + draft) },
        `${weather(s)} gives a ${draft}-heat draft${s.kiln === 'flue' ? ' through the goldwood flue' : ''}.`,
      ),
    );
  }
  if (a === 'cool')
    return day(note({ ...n, heat: Math.max(0, s.heat - 3) }, 'The kiln breathes out.'));
  if (a === 'upgrade')
    return note(
      s,
      'Choose either the Goldwood flue or Clay press; a workshop takes one specialty.',
    );
  if (a === 'flue' || a === 'press') {
    if (s.kiln !== 'none') return note(s, 'This workshop already has its specialty.');
    if (s.coins < 16) return note(s, 'A specialist bench costs 16 coins.');
    const kiln: Specialty = a;
    return day(
      note(
        { ...n, coins: s.coins - 16, kiln },
        kiln === 'flue'
          ? 'Goldwood flue installed: every stoke gains +1 heat.'
          : 'Clay press installed: every wedge gains +2 clay.',
      ),
    );
  }
  const order = commissions[s.order];
  const needs = recipeNeeds(order);
  if (!s.market.includes(s.order) || s.completed[s.order])
    return note(s, 'That contract is already sealed; choose another card.');
  if (s.clay < order.clay || s.glaze < needs.glaze || s.heat < needs.heat)
    return note(
      s,
      `Need ${order.clay} clay, ${needs.glaze} glaze and heat ${needs.heat} for this ${order.recipe} recipe.`,
    );
  const perfect = s.heat === needs.heat || s.heat === needs.heat + 1;
  const cracked = s.heat >= needs.heat + 3;
  const quality = cracked ? 0 : perfect ? 2 : 1;
  const completed = [...s.completed];
  completed[s.order] = 1;
  const families = quality ? [...s.families, order.family] : s.families;
  const recipeBonus = order.recipe === 'bright' ? 1 : 0;
  return day(
    note(
      {
        ...n,
        clay: s.clay - order.clay,
        glaze: s.glaze - needs.glaze,
        heat: Math.max(0, s.heat - 3),
        coins: s.coins + (quality ? order.fee + recipeBonus : Math.floor(order.fee / 3)),
        renown:
          s.renown +
          (quality
            ? order.renown +
              Number(perfect) +
              recipeBonus +
              Number(!s.families.includes(order.family)) * 2
            : 0),
        fired: s.fired + Number(quality > 0),
        completed,
        families,
      },
      cracked
        ? `${order.name} cracked; the contract is spent.`
        : perfect
          ? `${order.name}: a signature ${order.recipe} firing.`
          : `${order.name} delivered.`,
    ),
  );
}
export function valid(v: unknown): v is State {
  if (!v || typeof v !== 'object') return false;
  const s = v as State;
  return (
    s.version === 4 &&
    Number.isInteger(s.seed) &&
    Number.isInteger(s.season) &&
    s.season <= 4 &&
    Number.isInteger(s.day) &&
    s.day >= 1 &&
    s.day <= 10 &&
    ['clay', 'fuel', 'glaze', 'heat', 'coins', 'renown', 'fired', 'order'].every(
      (k) => Number.isInteger(s[k as keyof State]) && Number(s[k as keyof State]) >= 0,
    ) &&
    s.heat <= 12 &&
    ['none', 'flue', 'press'].includes(s.kiln) &&
    Array.isArray(s.market) &&
    s.market.length === 4 &&
    s.market.every((n) => Number.isInteger(n) && n >= 0 && n < 24) &&
    Array.isArray(s.completed) &&
    s.completed.length === 24 &&
    s.completed.every((n) => n === 0 || n === 1) &&
    Array.isArray(s.families) &&
    s.families.every((f) => ['table', 'garden', 'guild', 'festival'].includes(f)) &&
    Array.isArray(s.log)
  );
}
