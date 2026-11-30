export type Card = {
  id: string;
  name: string;
  cost: number;
  kind: 'trail' | 'thorn' | 'seed';
  text: string;
  attack?: number;
  block?: number;
  heal?: number;
  scout?: number;
  draw?: number;
  energy?: number;
  poison?: number;
  weak?: number;
  thorns?: number;
  exhaust?: boolean;
};
export const ENCOUNTERS = 12;
export const cards: Card[] = [
  {
    id: 'fern',
    name: 'Fern path',
    cost: 1,
    kind: 'trail',
    text: 'Travel 3 · draw 1',
    scout: 3,
    draw: 1,
  },
  { id: 'briar', name: 'Briar cut', cost: 1, kind: 'thorn', text: 'Strike 6', attack: 6 },
  { id: 'moss', name: 'Moss tonic', cost: 1, kind: 'seed', text: 'Restore 5 spirit', heal: 5 },
  {
    id: 'root',
    name: 'Root map',
    cost: 2,
    kind: 'trail',
    text: 'Guard 7 · travel 2',
    block: 7,
    scout: 2,
  },
  {
    id: 'rose',
    name: 'Rose ward',
    cost: 2,
    kind: 'thorn',
    text: 'Strike 10 · thorns 3',
    attack: 10,
    thorns: 3,
  },
  {
    id: 'juniper',
    name: 'Juniper draught',
    cost: 0,
    kind: 'seed',
    text: 'Gain 1 light · restore 1 · rest this encounter',
    energy: 1,
    heal: 1,
    exhaust: true,
  },
  {
    id: 'larch',
    name: 'Larch bridge',
    cost: 1,
    kind: 'trail',
    text: 'Travel 4 · guard 2',
    scout: 4,
    block: 2,
  },
  {
    id: 'yarrow',
    name: 'Yarrow needle',
    cost: 1,
    kind: 'thorn',
    text: 'Strike 3 · poison 4',
    attack: 3,
    poison: 4,
  },
  { id: 'elm', name: 'Elm shelter', cost: 1, kind: 'seed', text: 'Guard 9', block: 9 },
  {
    id: 'sloe',
    name: 'Sloe compass',
    cost: 2,
    kind: 'trail',
    text: 'Travel 5 · restore 3',
    scout: 5,
    heal: 3,
  },
  {
    id: 'iris',
    name: 'Iris lance',
    cost: 2,
    kind: 'thorn',
    text: 'Strike 8 · draw 2',
    attack: 8,
    draw: 2,
  },
  {
    id: 'heather',
    name: 'Heather rest',
    cost: 0,
    kind: 'seed',
    text: 'Restore 4 · rest this encounter',
    heal: 4,
    exhaust: true,
  },
  {
    id: 'oak',
    name: 'Oak road',
    cost: 3,
    kind: 'trail',
    text: 'Strike 7 · guard 14',
    attack: 7,
    block: 14,
  },
  {
    id: 'sage',
    name: 'Sage flare',
    cost: 2,
    kind: 'thorn',
    text: 'Strike 9 · weaken next strike by 3',
    attack: 9,
    weak: 3,
  },
  {
    id: 'ash',
    name: 'Ash salve',
    cost: 1,
    kind: 'seed',
    text: 'Restore 3 · guard 4',
    heal: 3,
    block: 4,
  },
  {
    id: 'foxglove',
    name: 'Foxglove step',
    cost: 1,
    kind: 'trail',
    text: 'Travel 2 · gain 1 light · draw 1',
    scout: 2,
    energy: 1,
    draw: 1,
  },
  {
    id: 'rowan',
    name: 'Rowan ward',
    cost: 1,
    kind: 'thorn',
    text: 'Strike 4 · guard 5',
    attack: 4,
    block: 5,
  },
  {
    id: 'thyme',
    name: 'Thyme ration',
    cost: 1,
    kind: 'seed',
    text: 'Draw 3 · guard 2',
    draw: 3,
    block: 2,
  },
  {
    id: 'comet',
    name: 'Comet petal',
    cost: 1,
    kind: 'thorn',
    text: 'Strike 5 · draw 1',
    attack: 5,
    draw: 1,
  },
  {
    id: 'cairn',
    name: 'Cairn moss',
    cost: 1,
    kind: 'trail',
    text: 'Guard 6 · travel 3',
    block: 6,
    scout: 3,
  },
  {
    id: 'poppy',
    name: 'Poppy spark',
    cost: 0,
    kind: 'thorn',
    text: 'Strike 2 · gain 1 light',
    attack: 2,
    energy: 1,
  },
  {
    id: 'willow',
    name: 'Willow veil',
    cost: 1,
    kind: 'seed',
    text: 'Guard 5 · weaken 2',
    block: 5,
    weak: 2,
  },
  {
    id: 'frost',
    name: 'Frost reed',
    cost: 2,
    kind: 'thorn',
    text: 'Strike 7 · poison 3',
    attack: 7,
    poison: 3,
  },
  {
    id: 'wren',
    name: 'Wren flight',
    cost: 1,
    kind: 'trail',
    text: 'Travel 4 · restore 2',
    scout: 4,
    heal: 2,
  },
  {
    id: 'amber',
    name: 'Amber resin',
    cost: 1,
    kind: 'seed',
    text: 'Guard 4 · draw 2',
    block: 4,
    draw: 2,
  },
  { id: 'iris2', name: 'Iris mirror', cost: 2, kind: 'thorn', text: 'Strike 12', attack: 12 },
  {
    id: 'mist',
    name: 'Mist path',
    cost: 0,
    kind: 'trail',
    text: 'Travel 2 · rest this encounter',
    scout: 2,
    exhaust: true,
  },
  { id: 'bloom', name: 'Bloom tonic', cost: 2, kind: 'seed', text: 'Restore 8', heal: 8 },
  {
    id: 'bracken',
    name: 'Bracken lash',
    cost: 1,
    kind: 'thorn',
    text: 'Strike 4 · thorns 4',
    attack: 4,
    thorns: 4,
  },
  {
    id: 'tide',
    name: 'Tide root',
    cost: 2,
    kind: 'trail',
    text: 'Guard 10 · travel 3',
    block: 10,
    scout: 3,
  },
];
export type Run = {
  version: 4;
  seed: number;
  rng: number;
  style: number;
  encounter: number;
  biome: number;
  phase: 'battle' | 'reward' | 'route' | 'won' | 'lost';
  spirit: number;
  energy: number;
  guard: number;
  foe: number;
  poison: number;
  weak: number;
  thorns: number;
  league: number;
  specimens: number;
  turn: number;
  route: 'shelter' | 'ridge';
  hand: string[];
  deck: string[];
  discard: string[];
  resting: string[];
  collection: string[];
  offered: string[];
  log: string[];
};
const byId = (id: string) => cards.find((c) => c.id === id)!;
function random(r: Run) {
  r.rng = (Math.imul(r.rng, 1664525) + 1013904223) >>> 0;
  return r.rng / 4294967296;
}
function shuffle(r: Run, items: string[]) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random(r) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function draw(r: Run, n: number) {
  for (let k = 0; k < n && r.hand.length < 10; k++) {
    if (!r.deck.length) {
      r.deck = shuffle(r, r.discard);
      r.discard = [];
    }
    const id = r.deck.shift();
    if (id) r.hand.push(id);
  }
}
const note = (r: Run, text: string) => ({ ...r, log: [text, ...r.log].slice(0, 4) });
export function fresh(seed = 83491, style = 0): Run {
  const collection =
    style === 0
      ? ['briar', 'briar', 'rose', 'comet', 'moss', 'fern', 'elm', 'rowan'] // Thornwright: direct damage
      : style === 1
        ? ['fern', 'larch', 'wren', 'cairn', 'root', 'foxglove', 'elm', 'juniper'] // Wayfarer: escape and guard
        : ['moss', 'moss', 'bloom', 'ash', 'amber', 'willow', 'thyme', 'bracken']; // Herbalist: sustain/status
  const r: Run = {
    version: 4,
    seed,
    rng: seed,
    style,
    encounter: 0,
    biome: 0,
    phase: 'battle',
    spirit: 32,
    energy: 3,
    guard: 0,
    foe: 14 + (seed % 2),
    poison: 0,
    weak: 0,
    thorns: 0,
    league: 0,
    specimens: 0,
    turn: 1,
    route: 'shelter',
    hand: [],
    deck: [],
    discard: [],
    resting: [],
    collection,
    offered: [],
    log: ['The atlas opens in a breathing forest.'],
  };
  r.deck = shuffle(r, collection);
  draw(r, 5);
  return r;
}
export const intent = (r: Run) =>
  Math.max(0, 3 + r.biome * 2 + encounterIntent(r) + (r.route === 'ridge' ? 1 : 0) - r.weak);
export const encounterType = (r: Run) => (r.seed + r.encounter * 7) % 12;
const encounterIntent = (r: Run) => {
  if (boss(r)) {
    const p = bossIndex(r);
    return p === 0
      ? r.turn % 3 === 0
        ? 8
        : 2
      : p === 1
        ? r.turn % 2
          ? 2
          : 5
        : p === 2
          ? r.turn % 3 === 0
            ? 9
            : 1
          : r.league >= 3
            ? 1
            : 6;
  }
  const t = encounterType(r);
  if (t === 0) return r.turn % 2 ? 4 : 0; // ambush
  if (t === 1) return r.turn === 1 ? 0 : 3; // patient stalker
  if (t === 2) return r.turn % 3 === 0 ? 6 : 1; // bramble volley
  if (t === 3) return r.guard ? 1 : 5; // shield check
  if (t === 4) return r.poison ? 0 : 4; // cleanse pressure
  if (t === 5) return r.league >= 5 ? 0 : 4; // chase
  if (t === 6) return r.turn % 2 ? 2 : 5;
  if (t === 7) return r.turn === 2 ? 7 : 1;
  if (t === 8) return r.thorns ? 0 : 5;
  if (t === 9) return r.energy === 0 ? 5 : 2;
  if (t === 10) return r.turn % 4 === 0 ? 8 : 1;
  return r.turn % 3 === 0 ? 5 : 2;
};
export const boss = (r: Run) => r.encounter % 3 === 2;
export const bossIndex = (r: Run) => (r.seed + Math.floor(r.encounter / 3)) % 4;
export const bossPattern = (r: Run) =>
  ['ROOT TYRANT', 'GLASS STAG', 'THORN CHOIR', 'NIGHT HERON'][bossIndex(r)];
export const enemyRule = (r: Run) =>
  boss(r)
    ? [
        'ROOT ARMOR: direct strikes are halved until you have 4 guard. A heavy blow arrives every third turn.',
        'GLASS MIRROR: direct strikes reflect 2 spirit damage unless you weaken the stag. Guard absorbs the reflection.',
        'THORN CHOIR: immune to poison; every third turn brings a heavy chorus. Thorns and guard can answer it.',
        'NIGHT HERON: direct strikes miss until you travel 3 leagues this turn. It resets its distance each turn.',
      ][bossIndex(r)]
    : [
        'Ambush: heavy opening strike.',
        'Stalker: the first turn is quiet.',
        'Volley: every third strike is heavier.',
        'Bulwark: guard makes its strike weaker.',
        'Spore: poison interrupts its pressure.',
        'Chaser: travel at least 5 leagues to reduce its strike.',
        'Mirage: alternating heavy and light strikes.',
        'Howler: brace for turn two.',
        'Bristle: thorns interrupt its attack.',
        'Siphon: leaving some light unused weakens its strike.',
        'Eclipse: every fourth turn is dangerous.',
        'Warden: a heavy strike every third turn.',
      ][encounterType(r)];
function finish(r: Run): Run {
  if (r.foe > 0 && (r.league < 8 || boss(r))) return r;
  const specimens = r.specimens + 1;
  if (r.encounter === ENCOUNTERS - 1)
    return note(
      { ...r, specimens, phase: 'won' },
      'The living atlas opens its final page. Twelve specimens return home.',
    );
  const available = shuffle(
    r,
    cards.map((c) => c.id),
  );
  return note(
    { ...r, specimens, phase: 'reward', offered: available.slice(0, 3) },
    r.foe <= 0
      ? 'The guardian folds into leaves. Choose a living page.'
      : 'You find a quiet route around the guardian. Choose a living page.',
  );
}
export function play(r: Run, id: string): Run {
  const index = r.hand.indexOf(id),
    c = byId(id);
  if (r.phase !== 'battle' || index < 0 || !c || c.cost > r.energy) return r;
  const bossKind = boss(r) ? bossIndex(r) : -1;
  const dealt =
    (c.attack ?? 0) *
    (bossKind === 0 && r.guard < 4 ? 0.5 : bossKind === 3 && r.league < 3 ? 0 : 1);
  const reflection = bossKind === 1 && c.attack && !r.weak ? Math.max(0, 2 - r.guard) : 0;
  const n = {
    ...r,
    hand: [...r.hand],
    deck: [...r.deck],
    discard: [...r.discard],
    resting: [...r.resting],
    energy: r.energy - c.cost + (c.energy ?? 0),
    spirit: Math.max(0, Math.min(32, r.spirit + (c.heal ?? 0)) - reflection),
    guard: r.guard + (c.block ?? 0),
    foe: Math.max(0, r.foe - Math.floor(dealt)),
    league: r.league + (c.scout ?? 0),
    poison: bossKind === 2 ? 0 : r.poison + (c.poison ?? 0),
    weak: r.weak + (c.weak ?? 0),
    thorns: r.thorns + (c.thorns ?? 0),
  };
  n.hand.splice(index, 1);
  (c.exhaust ? n.resting : n.discard).push(id);
  draw(n, c.draw ?? 0);
  return n.spirit <= 0
    ? note({ ...n, phase: 'lost' }, 'The mirror takes your last light.')
    : finish(note(n, c.name + ': ' + c.text));
}
export function endTurn(r: Run): Run {
  if (r.phase !== 'battle') return r;
  const foe = Math.max(0, r.foe - r.poison - r.thorns);
  if (foe === 0) return finish({ ...r, foe });
  const damage = Math.max(0, intent(r) - r.guard);
  const n = {
    ...r,
    spirit: Math.max(0, r.spirit - damage),
    foe,
    energy: 3,
    guard: 0,
    weak: 0,
    thorns: 0,
    turn: r.turn + 1,
    league: boss(r) && bossIndex(r) === 3 ? 0 : r.league,
    hand: [],
    deck: [...r.deck],
    discard: [...r.discard, ...r.hand],
    resting: [...r.resting],
  };
  if (n.spirit <= 0)
    return note({ ...n, phase: 'lost' }, 'Your last light fades. The forest keeps this volume.');
  draw(n, 5);
  return note(n, `The guardian strikes for ${damage}. New leaves, new choices.`);
}
export function reward(r: Run, id: string): Run {
  if (r.phase !== 'reward' || (id !== 'skip' && !r.offered.includes(id))) return r;
  return note(
    {
      ...r,
      phase: 'route',
      collection: id === 'skip' ? [...r.collection] : [...r.collection, id],
      offered: [],
    },
    id === 'skip' ? 'A smaller atlas is easier to carry.' : `${byId(id).name} joins your atlas.`,
  );
}
export function route(r: Run, choice: 'shelter' | 'ridge'): Run {
  if (r.phase !== 'route') return r;
  const encounter = r.encounter + 1,
    biome = Math.floor(encounter / 3),
    n: Run = {
      ...r,
      encounter,
      biome,
      phase: 'battle',
      route: choice,
      foe:
        13 +
        encounter * 2 +
        (encounter % 3 === 2 ? 6 : 0) -
        (choice === 'ridge' ? 4 : 0) +
        (encounterType({ ...r, encounter } as Run) % 2),
      spirit: Math.min(32, r.spirit + (choice === 'shelter' ? 5 : 0)),
      hand: [],
      deck: [],
      discard: [],
      resting: [],
      energy: 3,
      guard: 0,
      poison: 0,
      weak: 0,
      thorns: 0,
      league: 0,
      turn: 1,
    };
  n.deck = shuffle(n, n.collection);
  draw(n, 5);
  return note(
    n,
    choice === 'shelter'
      ? 'The shaded path restores five spirit.'
      : 'The ridge gives a weaker foe, with a fiercer strike.',
  );
}
export function valid(v: unknown): v is Run {
  if (!v || typeof v !== 'object') return false;
  const r = v as Run;
  return (
    r.version === 4 &&
    ['battle', 'reward', 'route', 'won', 'lost'].includes(r.phase) &&
    [
      'seed',
      'rng',
      'style',
      'encounter',
      'biome',
      'spirit',
      'energy',
      'guard',
      'foe',
      'poison',
      'weak',
      'thorns',
      'league',
      'specimens',
      'turn',
    ].every((k) => Number.isFinite(r[k as keyof Run]) && Number(r[k as keyof Run]) >= 0) &&
    r.encounter < ENCOUNTERS &&
    r.biome < 4 &&
    r.spirit <= 32 &&
    r.style < 3 &&
    ['shelter', 'ridge'].includes(r.route) &&
    [r.hand, r.deck, r.discard, r.resting, r.collection, r.offered].every(
      (a) => Array.isArray(a) && a.length <= 40 && a.every((id) => cards.some((c) => c.id === id)),
    ) &&
    Array.isArray(r.log) &&
    r.log.every((x) => typeof x === 'string')
  );
}
