import {
  DeterministicPRNG,
  EngineHost,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';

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
  version: 5;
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
  /** The three page families played since the last Bloom. A repeat breaks the weave. */
  chain: Card['kind'][];
  blooms: number;
  turnBlooms: number;
  score: number;
  lastBloom: boolean;
  /** Light left over when an encounter was sealed. */
  lastBonus: number;
  maxFoe: number;
  /** The score and Bloom total at this encounter's entry; retries cannot farm either. */
  checkpointScore: number;
  checkpointBlooms: number;
  /** RNG state before this page was dealt, so retry recreates its exact hand. */
  checkpointRng: number;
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
function shuffle(r: Run, items: string[], prng?: DeterministicPRNG) {
  const rng = prng ?? new DeterministicPRNG(r.rng);
  rng.setState(r.rng);
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.nextInt(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  r.rng = rng.getState();
  return a;
}
function draw(r: Run, n: number, prng?: DeterministicPRNG) {
  for (let k = 0; k < n && r.hand.length < 10; k++) {
    if (!r.deck.length) {
      r.deck = shuffle(r, r.discard, prng);
      r.discard = [];
    }
    const id = r.deck.shift();
    if (id) r.hand.push(id);
  }
}
const note = (r: Run, text: string) => ({ ...r, log: [text, ...r.log].slice(0, 4) });
const openingCards = (style: number) =>
  style === 2 ? ['fern', 'bracken', 'ash'] : ['fern', 'briar', 'elm'];
function dealEncounter(r: Run, prng?: DeterministicPRNG) {
  r.hand = [];
  r.deck = [];
  r.discard = [];
  r.resting = [];
  if (r.encounter === 0) {
    r.hand = openingCards(r.style);
    const remaining = [...r.collection];
    for (const id of r.hand) {
      const index = remaining.indexOf(id);
      if (index >= 0) remaining.splice(index, 1);
    }
    r.deck = shuffle(r, remaining, prng);
    draw(r, 2, prng);
    return;
  }
  r.deck = shuffle(r, r.collection, prng);
  draw(r, 5, prng);
}
export function fresh(seed = 83491, style = 0, prng?: DeterministicPRNG): Run {
  const rng = prng ?? new DeterministicPRNG(seed);
  const initialRngState = rng.getState();
  const collection =
    style === 0
      ? ['briar', 'briar', 'rose', 'comet', 'moss', 'fern', 'elm', 'rowan'] // Thornwright: direct damage
      : style === 1
        ? ['fern', 'briar', 'wren', 'cairn', 'root', 'foxglove', 'elm', 'juniper'] // Wayfarer: escape and guard
        : ['fern', 'bracken', 'moss', 'bloom', 'ash', 'amber', 'willow', 'thyme']; // Herbalist: sustain/status
  const r: Run = {
    version: 5,
    seed,
    rng: initialRngState,
    style,
    encounter: 0,
    biome: 0,
    phase: 'battle',
    spirit: 32,
    energy: 3,
    guard: 0,
    foe: 19 + (seed % 2),
    poison: 0,
    weak: 0,
    thorns: 0,
    league: 0,
    specimens: 0,
    turn: 1,
    chain: [],
    blooms: 0,
    turnBlooms: 0,
    score: 0,
    lastBloom: false,
    lastBonus: 0,
    maxFoe: 19 + (seed % 2),
    checkpointScore: 0,
    checkpointBlooms: 0,
    checkpointRng: initialRngState,
    route: 'shelter',
    hand: [],
    deck: [],
    discard: [],
    resting: [],
    collection,
    offered: [],
    log: ['The atlas opens in a breathing forest.'],
  };
  // Every opening shows the three page families: the tutorial is the first hand, not prose.
  dealEncounter(r, rng);
  return r;
}
export const turnLimit = (r: Run) => (boss(r) ? 6 : r.encounter === 0 ? 4 : 5);
export const intent = (r: Run) =>
  Math.max(
    0,
    2 +
      r.biome * 2 +
      encounterIntent(r) +
      Math.max(0, r.turn - 3) +
      (r.route === 'ridge' ? 1 : 0) -
      r.weak,
  );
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
        'ROOT ARMOR · hold 4 guard before striking.',
        'GLASS MIRROR · weaken it before a big strike.',
        'THORN CHOIR · poison fails; answer with thorns.',
        'NIGHT HERON · travel 3 this turn to hit.',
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
function finish(r: Run, prng?: DeterministicPRNG): Run {
  if (r.foe > 0 && (r.league < 8 || boss(r))) return r;
  const specimens = r.specimens + 1;
  const bonus = Math.max(0, r.energy) * 5 + Math.max(0, turnLimit(r) - r.turn) * 3;
  const sealed = { ...r, lastBonus: bonus, score: r.score + bonus };
  const available =
    r.encounter === ENCOUNTERS - 1
      ? []
      : shuffle(
          sealed,
          cards.map((c) => c.id),
          prng,
        );
  if (r.encounter === ENCOUNTERS - 1)
    return note(
      { ...sealed, specimens, phase: 'won' },
      'The living atlas opens its final page. Twelve specimens return home.',
    );
  return note(
    { ...sealed, specimens, phase: 'reward', offered: available.slice(0, 3) },
    r.foe <= 0
      ? 'The guardian folds into leaves. Choose a living page.'
      : 'You find a quiet route around the guardian. Choose a living page.',
  );
}
export function play(r: Run, id: string, prng?: DeterministicPRNG): Run {
  const index = r.hand.indexOf(id),
    c = byId(id);
  if (r.phase !== 'battle' || index < 0 || !c || c.cost > r.energy) return r;
  const bossKind = boss(r) ? bossIndex(r) : -1;
  const dealt =
    (c.attack ?? 0) *
    (bossKind === 0 && r.guard < 4 ? 0.5 : bossKind === 3 && r.league < 3 ? 0 : 1);
  const reflection = bossKind === 1 && c.attack && !r.weak ? Math.max(0, 2 - r.guard) : 0;
  const nextChain = r.chain.includes(c.kind) ? [c.kind] : [...r.chain, c.kind];
  const blooms = nextChain.length === 3;
  const bloomDamage = blooms ? 4 : 0;
  const n = {
    ...r,
    hand: [...r.hand],
    deck: [...r.deck],
    discard: [...r.discard],
    resting: [...r.resting],
    energy: r.energy - c.cost + (c.energy ?? 0) + (blooms ? 1 : 0),
    spirit: Math.max(0, Math.min(32, r.spirit + (c.heal ?? 0)) - reflection),
    guard: r.guard + (c.block ?? 0) + (blooms ? 3 : 0),
    foe: Math.max(0, r.foe - Math.floor(dealt) - bloomDamage),
    league: r.league + (c.scout ?? 0),
    poison: bossKind === 2 ? 0 : r.poison + (c.poison ?? 0),
    weak: r.weak + (c.weak ?? 0),
    thorns: r.thorns + (c.thorns ?? 0),
    chain: blooms ? [] : nextChain,
    blooms: r.blooms + Number(blooms),
    turnBlooms: r.turnBlooms + Number(blooms),
    score: r.score + Math.floor(dealt) + bloomDamage + Number(blooms) * 12,
    lastBloom: blooms,
  };
  n.hand.splice(index, 1);
  (c.exhaust ? n.resting : n.discard).push(id);
  draw(n, c.draw ?? 0, prng);
  return n.spirit <= 0
    ? note({ ...n, phase: 'lost' }, 'The mirror takes your last light.')
    : finish(
        note(
          n,
          blooms
            ? `BLOOM! ${c.name} braids all three families: +4 strike, +3 guard, +1 light.`
            : c.name + ': ' + c.text,
        ),
        prng,
      );
}
export function endTurn(r: Run, prng?: DeterministicPRNG): Run {
  if (r.phase !== 'battle') return r;
  const foe = Math.max(0, r.foe - r.poison - r.thorns);
  if (foe === 0) return finish({ ...r, foe }, prng);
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
    chain: [],
    turnBlooms: 0,
    lastBloom: false,
    league: boss(r) && bossIndex(r) === 3 ? 0 : r.league,
    hand: [],
    deck: [...r.deck],
    discard: [...r.discard, ...r.hand],
    resting: [...r.resting],
  };
  if (n.spirit <= 0)
    return note({ ...n, phase: 'lost' }, 'Your last light fades. The forest keeps this volume.');
  if (r.turn >= turnLimit(r))
    return note({ ...n, phase: 'lost' }, `Dusk closes the page with ${foe} health remaining.`);
  draw(n, 5, prng);
  return note(n, `The guardian strikes for ${damage}. New leaves, new choices.`);
}
/** Press feedback can show the real result before the finger releases. */
export function preview(r: Run, id: string) {
  const n = play(r, id);
  return {
    playable: n !== r,
    damage: Math.max(0, r.foe - n.foe),
    guard: Math.max(0, n.guard - r.guard),
    travel: Math.max(0, n.league - r.league),
    light: n.energy - r.energy,
    blooms: n.blooms - r.blooms,
  };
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
export function route(r: Run, choice: 'shelter' | 'ridge', prng?: DeterministicPRNG): Run {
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
      chain: [],
      turnBlooms: 0,
      lastBloom: false,
      lastBonus: 0,
      maxFoe: 0,
      checkpointScore: r.score,
      checkpointBlooms: r.blooms,
      checkpointRng: r.rng,
    };
  n.maxFoe = n.foe;
  dealEncounter(n, prng);
  return note(
    n,
    choice === 'shelter'
      ? 'The shaded path restores five spirit.'
      : 'The ridge gives a weaker foe, with a fiercer strike.',
  );
}
/** Reopens exactly this encounter; the collection and route stay intact. */
export function retryEncounter(r: Run, prng?: DeterministicPRNG): Run {
  if (r.phase !== 'lost') return r;
  const foe = r.maxFoe || 19;
  const n: Run = {
    ...r,
    rng: r.checkpointRng,
    phase: 'battle',
    spirit: 32,
    energy: 3,
    guard: 0,
    foe,
    poison: 0,
    weak: 0,
    thorns: 0,
    league: 0,
    turn: 1,
    chain: [],
    turnBlooms: 0,
    lastBloom: false,
    lastBonus: 0,
    score: r.checkpointScore,
    blooms: r.checkpointBlooms,
    hand: [],
    deck: [],
    discard: [],
    resting: [],
    offered: [],
  };
  dealEncounter(n, prng);
  return note(n, 'The page unfurls again. Dusk has not moved.');
}
export function valid(v: unknown): v is Run {
  if (!v || typeof v !== 'object') return false;
  const r = v as Run;
  return (
    r.version === 5 &&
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
      'blooms',
      'turnBlooms',
      'score',
      'lastBonus',
      'maxFoe',
      'checkpointScore',
      'checkpointBlooms',
      'checkpointRng',
    ].every((k) => Number.isInteger(r[k as keyof Run]) && Number(r[k as keyof Run]) >= 0) &&
    r.encounter < ENCOUNTERS &&
    r.biome < 4 &&
    r.spirit <= 32 &&
    r.style < 3 &&
    r.maxFoe > 0 &&
    r.foe <= r.maxFoe &&
    r.turn <= turnLimit(r) + 1 &&
    r.checkpointScore <= r.score &&
    r.checkpointBlooms <= r.blooms &&
    ['shelter', 'ridge'].includes(r.route) &&
    typeof r.lastBloom === 'boolean' &&
    Array.isArray(r.chain) &&
    r.chain.length <= 2 &&
    new Set(r.chain).size === r.chain.length &&
    r.chain.every((kind) => ['trail', 'thorn', 'seed'].includes(kind)) &&
    [r.hand, r.deck, r.discard, r.resting, r.collection, r.offered].every(
      (a) => Array.isArray(a) && a.length <= 40 && a.every((id) => cards.some((c) => c.id === id)),
    ) &&
    Array.isArray(r.log) &&
    r.log.every((x) => typeof x === 'string')
  );
}

export type BrambleAtlasAction =
  | EngineAction<'START_RUN', { seed?: number; style: number }>
  | EngineAction<'PLAY_CARD', { id: string }>
  | EngineAction<'END_TURN', Record<string, never>>
  | EngineAction<'CHOOSE_REWARD', { id: string }>
  | EngineAction<'CHOOSE_ROUTE', { choice: 'shelter' | 'ridge' }>
  | EngineAction<'RETRY_ENCOUNTER', Record<string, never>>;

export type BrambleAtlasState = EngineSnapshot<null, Run>;

function runFlags(r: Run): Record<string, boolean | number | string> {
  return {
    phase: r.phase,
    encounter: r.encounter,
    biome: r.biome,
    style: r.style,
    spirit: r.spirit,
    foe: r.foe,
    score: r.score,
    blooms: r.blooms,
    specimens: r.specimens,
  };
}

function cloneRun(r: Run): Run {
  return {
    ...r,
    chain: [...r.chain],
    hand: [...r.hand],
    deck: [...r.deck],
    discard: [...r.discard],
    resting: [...r.resting],
    collection: [...r.collection],
    offered: [...r.offered],
    log: [...r.log],
  };
}

function phaseEvents(prev: Run, next: Run, tick: number): EngineEvent[] {
  if (next.phase === prev.phase) return [];
  if (next.phase === 'reward') {
    return [{ type: 'ENCOUNTER_CLEARED', data: { encounter: next.encounter, score: next.score }, tick }];
  }
  if (next.phase === 'won') {
    return [{ type: 'RUN_WON', data: { score: next.score, blooms: next.blooms }, tick }];
  }
  if (next.phase === 'lost') {
    return [{ type: 'RUN_LOST', data: { encounter: next.encounter, foe: next.foe }, tick }];
  }
  return [];
}

/** Creates a `@nullbound/core` GameDefinition wrapping Bramble Atlas's pure simulation rules. */
export function createBrambleAtlasDefinition(
  initial: { seed?: number; style?: number; run?: Run } = {},
): GameDefinition<BrambleAtlasAction, BrambleAtlasState> {
  const defaultSeed = initial.run?.seed ?? initial.seed ?? 83491;
  return {
    id: 'bramble-atlas',
    version: '5',
    defaultSeed,
    initialStateFactory: (seed) => {
      const r = initial.run ? cloneRun(initial.run) : fresh(seed, initial.style ?? 0);
      return {
        seed: r.seed,
        tick: 0,
        topology: null,
        flags: runFlags(r),
        entities: r,
      };
    },
    registerHandlers(kernel) {
      kernel.registerHandler('START_RUN', (state, action, prng) => {
        const nextSeed = action.payload.seed ?? state.seed;
        const freshRng = new DeterministicPRNG(nextSeed);
        prng.setState(freshRng.getState());
        const next = fresh(nextSeed, action.payload.style, prng);
        return {
          nextState: {
            ...state,
            seed: next.seed,
            flags: runFlags(next),
            entities: next,
          },
          events: [
            {
              type: 'RUN_STARTED',
              data: { seed: next.seed, style: next.style },
              tick: state.tick + 1,
            },
          ],
        };
      });
      kernel.registerHandler('PLAY_CARD', (state, action, prng) => {
        const next = play(state.entities, action.payload.id, prng);
        const tick = state.tick + 1;
        return {
          nextState: {
            ...state,
            flags: runFlags(next),
            entities: next,
          },
          events: [
            {
              type: 'CARD_PLAYED',
              data: {
                id: action.payload.id,
                changed: next !== state.entities,
                bloom: next.lastBloom,
                phase: next.phase,
              },
              tick,
            },
            ...phaseEvents(state.entities, next, tick),
          ],
        };
      });
      kernel.registerHandler('END_TURN', (state, _action, prng) => {
        const next = endTurn(state.entities, prng);
        const tick = state.tick + 1;
        return {
          nextState: {
            ...state,
            flags: runFlags(next),
            entities: next,
          },
          events: [
            {
              type: 'TURN_ENDED',
              data: { turn: next.turn, spirit: next.spirit, foe: next.foe, phase: next.phase },
              tick,
            },
            ...phaseEvents(state.entities, next, tick),
          ],
        };
      });
      kernel.registerHandler('CHOOSE_REWARD', (state, action) => {
        const next = reward(state.entities, action.payload.id);
        return {
          nextState: {
            ...state,
            flags: runFlags(next),
            entities: next,
          },
          events: [
            {
              type: 'REWARD_CHOSEN',
              data: { id: action.payload.id, phase: next.phase },
              tick: state.tick + 1,
            },
          ],
        };
      });
      kernel.registerHandler('CHOOSE_ROUTE', (state, action, prng) => {
        const next = route(state.entities, action.payload.choice, prng);
        return {
          nextState: {
            ...state,
            flags: runFlags(next),
            entities: next,
          },
          events: [
            {
              type: 'ROUTE_CHOSEN',
              data: {
                choice: action.payload.choice,
                encounter: next.encounter,
                biome: next.biome,
              },
              tick: state.tick + 1,
            },
          ],
        };
      });
      kernel.registerHandler('RETRY_ENCOUNTER', (state, _action, prng) => {
        const next = retryEncounter(state.entities, prng);
        return {
          nextState: {
            ...state,
            flags: runFlags(next),
            entities: next,
          },
          events: [
            {
              type: 'ENCOUNTER_RETRIED',
              data: { encounter: next.encounter, checkpointRng: next.checkpointRng },
              tick: state.tick + 1,
            },
          ],
        };
      });
    },
  };
}

/** Boots a `@nullbound/core` EngineHost for Bramble Atlas. */
export function createBrambleAtlasHost(
  initial: { seed?: number; style?: number; run?: Run } = {},
): EngineHost<BrambleAtlasAction, BrambleAtlasState> {
  const host = new EngineHost(createBrambleAtlasDefinition(initial));
  host.boot(initial.run?.seed ?? initial.seed);
  return host;
}
