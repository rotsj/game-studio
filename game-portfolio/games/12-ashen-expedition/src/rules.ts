import {
  DeterministicPRNG,
  findShortestPath,
  isGraphSolvable,
  validateTopologyInvariants,
  type TopologyGraph,
  type TopologyNode,
} from '@nullbound/core';

export const DEFAULT_SEED = 1;
export type ClassId = 'vanguard' | 'cinder' | 'warden' | 'seeker';
export type Biome = 'Mossvault' | 'Cinder Warren' | 'Glass Crypt' | 'Tide Archive' | 'Sunken Crown';
export type Pos = { x: number; y: number };
export type Tile =
  | 'wall'
  | 'floor'
  | 'stairs'
  | 'trap'
  | 'chest'
  | 'shop'
  | 'shrine'
  | 'secret'
  | 'water'
  | 'ash'
  | 'mirror'
  | 'briar'
  | 'door';
export type Effect =
  | 'burn'
  | 'root'
  | 'bleed'
  | 'ward'
  | 'mark'
  | 'blind'
  | 'wet'
  | 'hex'
  | 'haste'
  | 'poison'
  | 'reflect'
  | 'barrier'
  | 'light';
export type Enemy = Pos & {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  damage: number;
  intent: string;
  behavior: string;
  effects: Partial<Record<Effect, number>>;
  phase: number;
  aim?: Pos;
};
export type Gear = { blade?: string; mail?: string; relic?: string };
export type Player = Pos & {
  hp: number;
  maxHp: number;
  hunger: number;
  light: number;
  coins: number;
  xp: number;
  level: number;
  classId: ClassId;
  weapon: number;
  armor: number;
  talent: number;
  inventory: string[];
  equipped: string[];
  gear: Gear;
  effects: Partial<Record<Effect, number>>;
  strikes: number;
  bag: number;
  talentPoints: number;
};
export type Run = {
  version: 2;
  seed: number;
  floor: number;
  biome: Biome;
  width: number;
  height: number;
  tiles: Tile[];
  player: Player;
  enemies: Enemy[];
  bossDefeated: boolean;
  log: string[];
  status: 'active' | 'won' | 'lost';
  identified: string[];
  turns: number;
  challenge: string;
  oath?: 'standard' | 'famine' | 'blackout';
  mode?: 'campaign' | 'daily';
  talents: number[];
  discovered: string[];
  combo?: number;
  lastStrikeTurn?: number;
  bestCombo?: number;
  score?: number;
};
export const BIOMES: Biome[] = [
  'Mossvault',
  'Cinder Warren',
  'Glass Crypt',
  'Tide Archive',
  'Sunken Crown',
];
export const TALENTS = [
  'Shield discipline',
  'Rationer',
  'Bastion',
  'Riposte',
  'Kindle',
  'Smolder',
  'Cauterize',
  'Wildfire',
  'Briar heart',
  'Forager',
  'Thorn step',
  'Green ward',
  'Cartographer',
  'Quiet feet',
  'Locksmith',
  'Far sight',
  'Sun memory',
  'Last spark',
];
const classes: Record<
  ClassId,
  { name: string; hp: number; weapon: number; armor: number; perk: string }
> = {
  vanguard: {
    name: 'Vanguard',
    hp: 44,
    weapon: 6,
    armor: 2,
    perk: 'Brace: first wound becomes a ward.',
  },
  cinder: { name: 'Cinder', hp: 42, weapon: 8, armor: 1, perk: 'Every third strike kindles.' },
  warden: { name: 'Warden', hp: 42, weapon: 5, armor: 2, perk: 'Kills regrow health.' },
  seeker: { name: 'Seeker', hp: 41, weapon: 6, armor: 1, perk: 'Secrets glow farther.' },
};
type ItemDef = {
  name: string;
  kind: 'blade' | 'mail' | 'draught' | 'relic';
  effect: string;
  value: number;
  side: Effect;
  description: string;
};
const prefixes = ['Moss', 'Cinder', 'Glass', 'Tide', 'Sun', 'Ash'],
  effects = [
    'keen',
    'sunder',
    'leech',
    'thunder',
    'hook',
    'warding',
    'mirror',
    'spike',
    'ember',
    'frost',
    'salt',
    'briar',
  ];
export const ITEM_DEFS: ItemDef[] = Array.from({ length: 48 }, (_, i) => {
  const kind = (['blade', 'mail', 'draught', 'relic'] as const)[i % 4],
    effect = effects[Math.floor(i / 4) % 12];
  return {
    name: `${prefixes[Math.floor(i / 8)]} ${kind[0].toUpperCase() + kind.slice(1)} ${i + 1}`,
    kind,
    effect,
    value: 1 + (i % 6),
    side: (
      [
        'burn',
        'root',
        'bleed',
        'ward',
        'mark',
        'blind',
        'wet',
        'hex',
        'haste',
        'poison',
        'reflect',
        'barrier',
      ] as Effect[]
    )[(i * 5 + (i % 3)) % 12],
    description: `${effect} ${kind}. ${kind === 'blade' ? 'Adds ' + Math.ceil((1 + (i % 6)) * 0.5) + ' edge.' : kind === 'mail' ? 'Reduces incoming strikes by ' + ((1 + (i % 6)) * 0.3).toFixed(1) + '.' : kind === 'draught' ? 'Restores ' + (9 + (i % 6)) + ' vitality and 4 hunger.' : 'Applies its family effect on each strike.'} Trait: ${(['burn', 'root', 'bleed', 'ward', 'mark', 'blind', 'wet', 'hex', 'haste', 'poison', 'reflect', 'barrier'] as Effect[])[(i * 5 + (i % 3)) % 12]}.`,
  };
});
export const ITEMS = ITEM_DEFS.map((x) => x.name);
export const ITEM_EFFECTS = ITEM_DEFS;
export const TALENT_EFFECTS = TALENTS.map((name, index) => ({
  name,
  index,
  effect: (
    [
      'ward',
      'hunger',
      'armor',
      'bleed',
      'burn',
      'mark',
      'heal',
      'burn',
      'root',
      'coins',
      'root',
      'barrier',
      'light',
      'haste',
      'light',
      'blind',
      'light',
      'ward',
    ] as const
  )[index],
  value: 1 + (index % 4),
  description: [
    'First wound wards',
    'Food lasts',
    'Armor hardens',
    'Counterstrikes bleed',
    'Strikes kindle',
    'Marked targets suffer',
    'Supplies heal',
    'Burn spreads',
    'Strikes briefly root foes',
    'Secrets pay',
    'Roots cannot hold you',
    'Start warded',
    'Lantern sight reaches farther',
    'Steps are efficient',
    'Chests relight',
    'Darkness cannot blind',
    'Descending relights',
    'Avoid death once',
  ][index],
}));
const defs = [
  ['moss rat', 'scuttle'],
  ['grave ant', 'burrow'],
  ['sporeling', 'sporeburst'],
  ['bog guard', 'bulwark'],
  ['ash imp', 'firebolt'],
  ['coal hound', 'pounce'],
  ['ember witch', 'mend'],
  ['slag brute', 'sunder'],
  ['mirror mite', 'pilfer'],
  ['glass knight', 'reflect'],
  ['prism seer', 'ray'],
  ['shard swarm', 'split'],
  ['tide leech', 'drain'],
  ['archive sentinel', 'mark'],
  ['ink oracle', 'hex'],
  ['salt runner', 'dash'],
  ['crown guard', 'command'],
  ['sun acolyte', 'flare'],
  ['gilded revenant', 'revive'],
  ['dawn harrier', 'harry'],
] as const;
const bosses = [
  ['Root Matron', 'root'],
  ['Furnace Abbot', 'ash'],
  ['Mirror Regent', 'mirror'],
  ['Tide Archivist', 'flood'],
  ['Dawn Engine', 'summon'],
] as const;
const pos = (p: Pos) => `${p.x},${p.y}`;
const idx = (r: Pick<Run, 'width'>, p: Pos) => p.y * r.width + p.x;
const inside = (r: Pick<Run, 'width' | 'height'>, p: Pos) =>
  p.x >= 0 && p.y >= 0 && p.x < r.width && p.y < r.height;
function say(r: Run, s: string) {
  r.log = [s, ...r.log].slice(0, 6);
}
function effect<T extends { effects: Partial<Record<Effect, number>> }>(
  x: T,
  k: Effect,
  n: number,
) {
  x.effects[k] = Math.max(x.effects[k] ?? 0, n);
}
function has<T extends { effects: Partial<Record<Effect, number>> }>(x: T, k: Effect) {
  return (x.effects[k] ?? 0) > 0;
}
function tick<T extends { effects: Partial<Record<Effect, number>> }>(x: T) {
  for (const k of Object.keys(x.effects) as Effect[])
    x.effects[k] = Math.max(0, (x.effects[k] ?? 0) - 1);
}
export function tileAt(r: Pick<Run, 'width' | 'height' | 'tiles'>, p: Pos): Tile {
  return inside(r, p) ? r.tiles[idx(r, p)] : 'wall';
}

export function buildFloorTopology(
  r: Pick<Run, 'width' | 'height' | 'tiles' | 'player'>,
): TopologyGraph {
  const nodes = new Map<string, TopologyNode>();
  const adjacency = new Map<string, string[]>();
  let terminalNodeId = '7,1';

  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      const p = { x, y };
      const t = tileAt(r, p);
      if (t === 'wall') continue;
      const id = pos(p);
      if (t === 'stairs') terminalNodeId = id;
      const kind =
        x === r.player.x && y === r.player.y
          ? 'ENTRANCE'
          : t === 'stairs'
            ? 'TERMINAL'
            : t === 'door'
              ? 'BULKHEAD'
              : t === 'chest' || t === 'secret'
                ? 'VAULT'
                : 'CORRIDOR';
      nodes.set(id, {
        id,
        kind,
        depth: Math.abs(x - 1) + Math.abs(y - 9),
        terminal: t === 'stairs',
        properties: { x, y, tile: t },
      });
    }
  }

  for (const id of nodes.keys()) {
    const [xStr, yStr] = id.split(',');
    const x = Number(xStr);
    const y = Number(yStr);
    const neighbors: string[] = [];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nid = `${x + dx},${y + dy}`;
      if (nodes.has(nid)) neighbors.push(nid);
    }
    adjacency.set(id, neighbors);
  }

  return {
    nodes,
    adjacency,
    entryNodeId: pos(r.player),
    terminalNodeId,
  };
}

export function isFloorSolvable(
  r: Pick<Run, 'width' | 'height' | 'tiles' | 'player'>,
): boolean {
  const graph = buildFloorTopology(r);
  return (
    isGraphSolvable(graph) &&
    validateTopologyInvariants(graph, { requirePathToTerminal: true }).valid
  );
}

function enemy(floor: number, n: number, prng: DeterministicPRNG): Enemy {
  const b = Math.floor((floor - 1) / 5);
  if (floor % 5 === 0 && n === 0) {
    const [name, behavior] = bosses[b],
      hp = 18 + Math.floor(floor * 0.6);
    return {
      x: 4,
      y: 2,
      id: `${floor}-boss`,
      name,
      hp,
      maxHp: hp,
      damage: 5 + Math.floor(floor / 8),
      intent: 'guard',
      behavior: `boss-${behavior}`,
      effects: {},
      phase: 0,
    };
  }
  const [name, behavior] = defs[((floor - 1) * 3 + n + prng.nextInt(0, 3)) % 20],
    hp = 7 + Math.floor(floor * 0.45) + prng.nextInt(0, 2);
  return {
    x: 0,
    y: 0,
    id: `${floor}-${n}`,
    name,
    hp,
    maxHp: hp,
    damage: 3 + Math.floor(floor / 8),
    intent: behavior,
    behavior,
    effects: {},
    phase: 0,
  };
}
function makeFloor(seed: number, floor: number, p: Player, prng?: DeterministicPRNG): Run {
  const floorRng = (prng ?? new DeterministicPRNG(seed)).fork(`floor-${floor}`);
  const width = 9,
    height = 11,
    tiles: Tile[] = Array(width * height).fill('wall'),
    b = Math.floor((floor - 1) / 5),
    r = { width, tiles } as Run;
  const room = (cx: number, cy: number, rx: number, ry: number) => {
    for (let y = Math.max(1, cy - ry); y <= Math.min(9, cy + ry); y++)
      for (let x = Math.max(1, cx - rx); x <= Math.min(7, cx + rx); x++) set(r, { x, y }, 'floor');
  };
  const center = { x: 3 + floorRng.nextInt(0, 2), y: 4 + floorRng.nextInt(0, 2) },
    branch = { x: floorRng.nextInt(0, 1) ? 2 : 6, y: floorRng.nextInt(0, 1) ? 3 : 7 };
  room(1, 9, 1, 1);
  room(7, 1, 1, 1);
  room(center.x, center.y, 1, floorRng.nextInt(0, 1));
  room(branch.x, branch.y, 1, 1);
  carve(r, { x: 1, y: 9 }, center, floorRng.nextInt(0, 1) === 0);
  carve(r, center, { x: 7, y: 1 }, floorRng.nextInt(0, 1) === 0);
  carve(r, center, branch, floor % 2 === 0);
  p.x = 1;
  p.y = 9;
  const spots = tiles.flatMap((t, i) =>
    t === 'floor' && i !== 82 && i !== 16 ? [{ x: i % width, y: Math.floor(i / width) }] : [],
  );
  for (let i = spots.length - 1; i > 0; i--) {
    const j = floorRng.nextInt(0, i);
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const reserve = new Set<string>(['1,9', '7,1']);
  const place = (t: Tile) => {
    const at = spots.find((q) => !reserve.has(pos(q)));
    if (at) {
      set(r, at, t);
      reserve.add(pos(at));
    }
    return at;
  };
  set(r, { x: 7, y: 1 }, 'stairs');
  place('chest');
  place('shrine');
  place('secret');
  for (let n = 0; n < 2; n++) place('trap');
  const terrain: Tile[] = ['briar', 'ash', 'mirror', 'water', 'door'];
  for (let n = 0; n < 3; n++) place(terrain[b]);
  if (floor % 5 === 0) place('shop');
  const foes = Array.from({ length: floor % 5 === 0 ? 4 : 3 + (floor % 3 === 0 ? 1 : 0) }, (_, n) =>
    enemy(floor, n, floorRng),
  );
  const used = new Set<string>();
  for (const e of foes) {
    const at =
      spots.find(
        (q) =>
          !used.has(pos(q)) &&
          Math.abs(q.x - p.x) + Math.abs(q.y - p.y) >= 5 &&
          tileAt({ ...r, height } as Run, q) !== 'stairs',
      ) ?? spots[0];
    Object.assign(e, at);
    used.add(pos(at));
  }
  const result: Run = {
    version: 2,
    seed,
    floor,
    biome: BIOMES[b],
    width,
    height,
    tiles,
    player: p,
    enemies: foes,
    bossDefeated: floor % 5 !== 0,
    log: [`Entered ${BIOMES[b]}; ${terrain[b]} changes routes.`],
    status: 'active',
    identified: [],
    turns: 0,
    challenge: [
      'Living briars',
      'Ash lanes',
      'Mirror corridors',
      'Flooded archive',
      'Locked vaults',
    ][b],
    talents: [],
    discovered: [],
  };
  reveal(result);
  return result;
}
function set(r: Pick<Run, 'tiles' | 'width'>, p: Pos, t: Tile) {
  r.tiles[idx(r, p)] = t;
}
function carve(r: Pick<Run, 'tiles' | 'width'>, from: Pos, to: Pos, firstHorizontal: boolean) {
  let p = { ...from };
  const axis = (horizontal: boolean) => {
    while ((horizontal ? p.x : p.y) !== (horizontal ? to.x : to.y)) {
      if (horizontal) p.x += Math.sign(to.x - p.x);
      else p.y += Math.sign(to.y - p.y);
      set(r, p, 'floor');
    }
  };
  axis(firstHorizontal);
  axis(!firstHorizontal);
}
export function newRun(
  classId: ClassId = 'vanguard',
  seed = DEFAULT_SEED,
  prng?: DeterministicPRNG,
): Run {
  const c = classes[classId],
    p: Player = {
      x: 1,
      y: 9,
      hp: c.hp,
      maxHp: c.hp,
      hunger: 36,
      light: 26,
      coins: 8,
      xp: 0,
      level: 1,
      classId,
      weapon: c.weapon,
      armor: c.armor,
      talent: 0,
      inventory: (
        {
          vanguard: [0, 21, 42],
          cinder: [32, 25, 34],
          warden: [8, 45, 42],
          seeker: [16, 5, 38],
        } as Record<ClassId, number[]>
      )[classId].map((i) => ITEMS[i]),
      equipped: [],
      gear: {},
      effects: {},
      strikes: 0,
      bag: 6,
      talentPoints: 0,
    };
  return makeFloor(seed, 1, p, prng);
}
export function classInfo(id: ClassId) {
  return classes[id];
}
export function visible(r: Run, p: Pos) {
  return (
    Math.abs(p.x - r.player.x) + Math.abs(p.y - r.player.y) <=
    (r.player.light > 0 ? 3 : 1) +
      (r.player.classId === 'seeker' ? 2 : 0) +
      (has(r.player, 'light') ? 2 : 0) +
      (r.talents.includes(12) ? 1 : 0)
  );
}
function reveal(r: Run) {
  for (let y = 0; y < r.height; y++)
    for (let x = 0; x < r.width; x++)
      if (visible(r, { x, y })) {
        const id = `map-${r.floor}-${x}-${y}`;
        if (!r.discovered.includes(id)) r.discovered.push(id);
      }
}
function at(r: Run, p: Pos) {
  return r.enemies.find((e) => e.x === p.x && e.y === p.y);
}
function hurt(r: Run, n: number, src: string) {
  const mail = gearDefs(r.player)
    .filter((g) => g.kind === 'mail')
    .reduce((v, g) => v + g.value * 0.3, 0);
  let d = Math.max(
    1,
    Math.ceil(n - r.player.armor * 0.45 - mail - (has(r.player, 'ward') ? 2 : 0)),
  );
  const first = `brace-${r.floor}`;
  if ((r.player.classId === 'vanguard' || r.talents.includes(0)) && !r.discovered.includes(first)) {
    d = Math.max(
      0,
      d - (r.player.classId === 'vanguard' ? 2 : 0) - (r.talents.includes(0) ? 2 : 0),
    );
    r.discovered.push(first);
  }
  if (has(r.player, 'mark')) d++;
  if (has(r.player, 'barrier')) d = Math.max(0, d - 2);
  r.player.effects.ward = 0;
  r.player.hp -= d;
  say(r, `${src} deals ${d}.`);
}
function kill(r: Run, e: Enemy) {
  r.enemies = r.enemies.filter((q) => q !== e);
  r.player.xp += 2 + r.floor / 5;
  const comboBonus = (r.combo ?? 1) >= 2 ? 1 : 0;
  r.player.coins += 2 + comboBonus;
  r.score = (r.score ?? 0) + 25 * Math.max(1, r.combo ?? 1);
  r.player.hp = Math.min(r.player.maxHp, r.player.hp + (r.player.classId === 'warden' ? 3 : 0));
  if (e.behavior === 'split' && e.phase === 0)
    for (const dx of [-1, 1]) {
      const p = { x: e.x + dx, y: e.y };
      if (tileAt(r, p) !== 'wall' && !at(r, p))
        r.enemies.push({
          ...e,
          id: e.id + dx,
          name: 'shardling',
          hp: Math.ceil(e.maxHp / 3),
          maxHp: Math.ceil(e.maxHp / 3),
          x: p.x,
          phase: 1,
        });
    }
  if (r.floor % 5 === 0 && !r.enemies.some((x) => x.behavior.startsWith('boss-'))) {
    r.bossDefeated = true;
    say(r, 'Guardian fallen; sun stair opens.');
  }
}
function attack(r: Run, e: Enemy) {
  const gears = gearDefs(r.player),
    families = gears.map((g) => g.effect);
  gears.forEach((g) => applyItemSide(r, g, e));
  const continuing = r.lastStrikeTurn !== undefined && r.turns - r.lastStrikeTurn <= 3;
  r.combo = continuing ? (r.combo ?? 0) + 1 : 1;
  r.lastStrikeTurn = r.turns;
  r.bestCombo = Math.max(r.bestCombo ?? 0, r.combo);
  let d =
    r.player.weapon +
    Math.floor(r.player.level * 0.8) +
    gears.filter((g) => g.kind === 'blade').reduce((n, g) => n + Math.ceil(g.value * 0.5), 0) +
    (r.player.strikes % 3) +
    (families.includes('keen') ? 2 : 0) +
    (r.combo >= 2 ? Math.min(4, r.combo - 1) : 0) +
    (r.player.light <= 12 ? 2 : 0);
  if (families.includes('sunder')) d += 1;
  if (families.includes('spike')) effect(e, 'bleed', 3);
  if (families.includes('ember')) effect(e, 'burn', 3);
  if (families.includes('frost')) effect(e, 'root', 2);
  if (families.includes('warding')) effect(r.player, 'ward', 2);
  if (families.includes('mirror')) effect(r.player, 'reflect', 2);
  if (families.includes('briar')) effect(r.player, 'barrier', 2);
  if (families.includes('hook')) {
    const landing = { x: e.x + Math.sign(e.x - r.player.x), y: e.y + Math.sign(e.y - r.player.y) };
    if (tileAt(r, landing) !== 'wall' && !at(r, landing)) Object.assign(e, landing);
  }
  if (families.includes('thunder')) d += 2;
  if (families.includes('thunder'))
    r.enemies
      .filter((q) => q !== e && Math.abs(q.x - e.x) + Math.abs(q.y - e.y) <= 1)
      .forEach((q) => (q.hp -= 2));
  if (families.includes('leech')) r.player.hp = Math.min(r.player.maxHp, r.player.hp + 1);
  if (families.includes('salt')) r.player.hunger = Math.min(50, r.player.hunger + 1);
  if (has(r.player, 'blind') && !r.talents.includes(15)) d = Math.max(1, d - 3);
  if (e.behavior === 'bulwark' || e.behavior === 'reflect') d = Math.max(1, d - 2);
  if (e.behavior === 'reflect' && !has(e, 'mark')) {
    hurt(r, 1, 'Mirror');
    say(r, 'The mirror dulls your blow; a mark breaks its defense.');
  }
  if (has(e, 'barrier')) {
    e.effects.barrier = 0;
    d = Math.ceil(d / 3);
  }
  if (has(e, 'mark')) d += 2;
  if (r.player.classId === 'cinder' && r.player.strikes % 3 === 2) effect(e, 'burn', 4);
  if (r.talents.includes(3)) effect(e, 'bleed', 3);
  if (r.talents.includes(4)) effect(e, 'burn', 3);
  if (r.talents.includes(5)) effect(e, 'mark', 3);
  if (r.talents.includes(8)) effect(e, 'root', 2);
  if (r.talents.includes(7) && has(e, 'burn')) {
    d += 1;
    r.enemies
      .filter((q) => q !== e && Math.abs(q.x - e.x) + Math.abs(q.y - e.y) <= 1)
      .forEach((q) => effect(q, 'burn', 2));
  }

  e.hp -= d;
  r.player.strikes++;
  r.score = (r.score ?? 0) + d * Math.max(1, r.combo ?? 1);
  say(r, `${e.name}: ${d} damage${(r.combo ?? 1) >= 2 ? ` (${r.combo}x combo)` : ''}.`);
  if (e.hp <= 0) {
    if (e.behavior === 'revive' && e.phase === 0) {
      e.phase = 1;
      e.hp = Math.ceil(e.maxHp * 0.5);
      say(r, 'The revenant rises once.');
    } else kill(r, e);
  }
}
function toward(r: Run, e: Enemy, n = 1) {
  for (let i = 0; i < n; i++) {
    const dx = Math.sign(r.player.x - e.x),
      dy = Math.sign(r.player.y - e.y),
      p = {
        x: e.x + (Math.abs(r.player.x - e.x) >= Math.abs(r.player.y - e.y) ? dx : 0),
        y: e.y + (Math.abs(r.player.y - e.y) > Math.abs(r.player.x - e.x) ? dy : 0),
      };
    if (tileAt(r, p) === 'wall' || at(r, p) || (p.x === r.player.x && p.y === r.player.y)) break;
    Object.assign(e, p);
  }
}
function lineOfSight(r: Run, from: Pos, to: Pos) {
  let x = from.x,
    y = from.y;
  const dx = Math.abs(to.x - x),
    dy = Math.abs(to.y - y),
    sx = Math.sign(to.x - x),
    sy = Math.sign(to.y - y);
  let error = dx - dy;
  for (let n = 0; n < 30; n++) {
    if (x === to.x && y === to.y) return true;
    const e = 2 * error;
    if (e > -dy) {
      error -= dy;
      x += sx;
    }
    if (e < dx) {
      error += dx;
      y += sy;
    }
    if (tileAt(r, { x, y }) === 'wall') return false;
  }
  return false;
}
function enemies(r: Run) {
  for (const e of [...r.enemies]) {
    tick(e);
    if (has(e, 'burn')) e.hp -= 2;
    if (has(e, 'poison')) e.hp--;
    if (has(e, 'bleed')) e.hp -= 1;
    if (e.hp <= 0) {
      kill(r, e);
      continue;
    }
    const d = Math.abs(e.x - r.player.x) + Math.abs(e.y - r.player.y),
      b = e.behavior;
    if (has(e, 'hex')) e.hp -= 1;
    if (has(e, 'blind') && e.phase++ % 2 === 0) continue;
    e.intent = b;
    if (d > 6) continue;
    if (b === 'mend') {
      const a = r.enemies.find((q) => q !== e && q.hp < q.maxHp);
      if (a) {
        a.hp = Math.min(a.maxHp, a.hp + 4);
        continue;
      }
    }
    if (b === 'command' && e.phase++ % 3 === 0) {
      r.enemies.forEach((a) => effect(a, 'haste', 2));
      continue;
    }
    if (b === 'boss-root' && d <= 5 && lineOfSight(r, e, r.player) && e.phase++ % 3 === 0) {
      effect(r.player, 'root', 2);
      e.intent = 'raise thorns underfoot';
    }
    if (b === 'boss-ash' && d <= 5 && lineOfSight(r, e, r.player) && e.phase++ % 2 === 0) {
      effect(r.player, 'burn', 3);
      e.intent = 'stoke an ash lane';
    }
    if (b === 'boss-mirror' && e.phase++ % 4 === 0) {
      effect(e, 'barrier', 2);
      e.intent = 'raise barrier';
    }
    if (b === 'boss-flood' && d <= 5 && lineOfSight(r, e, r.player) && e.phase++ % 3 === 0) {
      r.player.light = Math.max(0, r.player.light - 2);
      effect(r.player, 'wet', 2);
      e.intent = 'flood archive';
    }
    if (b === 'boss-summon' && e.phase++ % 2 === 0 && e.phase < 5) {
      const p = { x: Math.max(1, e.x - 1), y: e.y };
      if (!at(r, p) && tileAt(r, p) !== 'wall' && !(p.x === r.player.x && p.y === r.player.y))
        r.enemies.push({
          id: e.id + 'g' + e.phase,
          name: 'solar guard',
          ...p,
          hp: 6,
          maxHp: 6,
          damage: 2,
          intent: 'guard',
          behavior: 'bulwark',
          effects: {},
          phase: 1,
        });
    }
    if (d <= 1) {
      let n = e.damage;
      if (has(e, 'wet')) n = Math.max(0, n - 1);
      if (b === 'sunder') r.player.armor = Math.max(0, r.player.armor - 1);
      if (b === 'drain') r.player.light = Math.max(0, r.player.light - 3);
      if (b === 'hex') effect(r.player, 'hex', 3);
      if (b === 'sporeburst') effect(r.player, 'poison', 3);
      if (b === 'pounce' || b === 'dash') n += 2;
      if (b === 'pilfer' && r.player.inventory.length) r.player.inventory.pop();
      if (b === 'mark') effect(r.player, 'mark', 3);
      if (b === 'flare' && !r.talents.includes(15)) effect(r.player, 'blind', 2);
      hurt(r, n, e.name);
      if (has(r.player, 'reflect')) e.hp -= 2;
      continue;
    }
    if (
      ['firebolt', 'ray', 'flare', 'harry'].includes(b) &&
      d <= 4 &&
      lineOfSight(r, e, r.player)
    ) {
      if (!e.aim) {
        e.aim = { x: r.player.x, y: r.player.y };
        e.intent = `aims at ${e.aim.x},${e.aim.y}`;
        continue;
      }
      if (e.aim.x === r.player.x && e.aim.y === r.player.y) {
        hurt(r, e.damage + (b === 'firebolt' ? 2 : 0), e.name);
        if (has(r.player, 'reflect')) e.hp -= 2;
        if (b === 'firebolt') effect(r.player, 'burn', 3);
        if (b === 'ray') effect(r.player, 'mark', 3);
        if (b === 'flare') effect(r.player, 'blind', 3);
      } else say(r, `${e.name}'s shot misses the marked tile.`);
      e.aim = undefined;
      if (b === 'harry') {
        const flee = { x: e.x + Math.sign(e.x - r.player.x), y: e.y };
        if (tileAt(r, flee) !== 'wall' && !at(r, flee)) Object.assign(e, flee);
      }
      continue;
    }
    e.aim = undefined;
    if (b === 'burrow' && d > 2) {
      const landing = [
        { x: r.player.x, y: r.player.y - 1 },
        { x: r.player.x - 1, y: r.player.y },
        { x: r.player.x + 1, y: r.player.y },
      ].find((q) => tileAt(r, q) !== 'wall' && !at(r, q));
      if (landing) Object.assign(e, landing);
      continue;
    }
    if (!has(e, 'root')) toward(r, e, ['pounce', 'dash'].includes(b) || has(e, 'haste') ? 2 : 1);
  }
}
function resolve(r: Run, prng?: DeterministicPRNG) {
  const p = r.player,
    t = tileAt(r, p);
  if (t === 'trap') {
    hurt(r, 4, 'Needle trap');
    set(r, p, 'floor');
  }
  if (t === 'briar' && r.player.classId !== 'warden') hurt(r, 1, 'Briars');
  if (t === 'ash') effect(r.player, 'burn', 2);
  if (t === 'water') {
    effect(r.player, 'wet', 3);
    r.player.light--;
  }
  if (t === 'mirror') effect(r.player, 'reflect', 1);
  if (t === 'door') {
    if (r.player.classId === 'seeker' || r.player.coins >= 2) {
      r.player.coins = Math.max(0, r.player.coins - 2);
      set(r, p, 'floor');
      say(r, 'Optional vault opens.');
    } else say(r, 'Two ember lock.');
  }
  if (t === 'chest') {
    if (r.talents.includes(14)) r.player.light = Math.min(40, r.player.light + 8);
    const chestRng =
      prng ??
      new DeterministicPRNG(
        (r.seed ^ Math.imul(r.floor + 1, 0x9e3779b1) ^ Math.imul(r.turns + 1, 0x85ebca6b)) >>> 0,
      );
    const d = ITEM_DEFS[chestRng.nextInt(0, ITEM_DEFS.length - 1)];
    if (r.player.inventory.length < r.player.bag) r.player.inventory.push(d.name);
    set(r, p, 'floor');
    say(r, 'Found unidentified supply.');
  }
  if (t === 'shrine') {
    r.player.hp = Math.min(r.player.maxHp, r.player.hp + 6);
    effect(r.player, 'ward', 2);
    set(r, p, 'floor');
  }
  if (t === 'secret') {
    r.player.coins += 8 + (r.talents.includes(9) ? 4 : 0);
    r.player.light = Math.min(40, r.player.light + 4);
    r.discovered.push(`${r.floor}:${p.x}:${p.y}`);
    set(r, p, 'floor');
  }
  if (t === 'shop') {
    if (r.player.coins >= 4) {
      r.player.coins -= 4;
      r.player.hunger = Math.min(50, r.player.hunger + 12);
      r.player.light = Math.min(40, r.player.light + 6);
    } else say(r, 'Wayfarer asks four embers.');
  }
}
function after(r: Run) {
  r.turns++;
  if (r.combo && r.lastStrikeTurn !== undefined && r.turns - r.lastStrikeTurn > 3) r.combo = 0;
  if (has(r.player, 'burn')) r.player.hp -= has(r.player, 'wet') ? 0 : 1;
  if (has(r.player, 'poison')) r.player.hp--;
  if (has(r.player, 'bleed')) r.player.hp--;
  r.player.hunger -= has(r.player, 'hex') ? 2 : r.talents.includes(1) && r.turns % 3 === 0 ? 0 : 1;
  r.player.light -= Math.max(
    0,
    (has(r.player, 'wet') ? 2 : 1) - (r.talents.includes(13) && r.turns % 2 ? 1 : 0),
  );
  if (r.player.hunger <= 0) {
    r.player.hp -= 2;
    say(r, 'Starvation bypasses armor.');
  }
  if (r.player.light <= 0) {
    r.player.hp -= 1;
    say(r, 'Darkness bypasses armor.');
  }
  if (r.oath === 'famine') r.player.hunger--;
  if (r.oath === 'blackout') r.player.light--;
  if (!(has(r.player, 'haste') && r.turns % 2 === 1)) enemies(r);
  tick(r.player);
  reveal(r);
  if (r.player.hp <= 0) {
    if (r.talents.includes(17) && !r.discovered.includes('last-spark')) {
      r.discovered.push('last-spark');
      r.player.hp = 1;
      effect(r.player, 'ward', 4);
    } else {
      r.status = 'lost';
      say(r, 'The expedition goes dark.');
    }
  }
}
export function move(r: Run, dx: number, dy: number, prng?: DeterministicPRNG): Run {
  if (r.status !== 'active') return r;
  if (
    has(r.player, 'root') &&
    !r.talents.includes(10) &&
    !at(r, { x: r.player.x + dx, y: r.player.y + dy })
  ) {
    say(r, 'Roots hold you; cut them or wait.');
    after(r);
    return r;
  }
  const p = { x: r.player.x + dx, y: r.player.y + dy },
    e = at(r, p);
  if (tileAt(r, p) === 'door' && r.player.classId !== 'seeker' && r.player.coins < 2) {
    r.player.hp -= 3;
    set(r, p, 'floor');
    say(r, 'Forced the lock: 3 vitality spent.');
  }
  if (e) attack(r, e);
  else if (tileAt(r, p) !== 'wall') {
    r.player.x = p.x;
    r.player.y = p.y;
    resolve(r, prng);
  } else {
    return r;
  }
  after(r);
  return r;
}
export function useItem(r: Run, index = 0) {
  const name = r.player.inventory[index],
    d = ITEM_DEFS.find((x) => x.name === name);
  if (!d || r.status !== 'active') return r;
  const slot = d.kind === 'draught' ? undefined : d.kind;
  const previous = slot ? r.player.gear[slot] : undefined;
  if (previous && r.player.inventory.length >= r.player.bag) {
    say(r, 'No room to replace equipped gear.');
    return r;
  }
  r.player.inventory.splice(index, 1);
  if (previous) r.player.inventory.push(previous);
  if (slot) {
    r.player.gear[slot] = name;
    r.player.equipped = Object.values(r.player.gear).filter((x): x is string => !!x);
  }
  if (!r.identified.includes(name)) r.identified.push(name);
  if (d.kind === 'draught') {
    const target = r.enemies[0];
    if (target) applyItemSide(r, d, target);
    r.player.hp = Math.min(
      r.player.maxHp,
      r.player.hp + 8 + d.value + (r.talents.includes(6) ? 5 : 0),
    );
    r.player.hunger = Math.min(50, r.player.hunger + (d.effect === 'salt' ? 14 : 4));
    r.player.light = Math.min(40, r.player.light + (d.effect === 'thunder' ? 5 : 0));
    if (d.effect === 'ember') r.enemies.forEach((e) => effect(e, 'burn', 3));
    if (d.effect === 'frost') r.enemies.forEach((e) => effect(e, 'root', 3));
    if (d.effect === 'hook')
      r.enemies.forEach((e) => {
        if (Math.abs(e.x - r.player.x) + Math.abs(e.y - r.player.y) <= 4) {
          const landing = {
            x: e.x + Math.sign(e.x - r.player.x),
            y: e.y + Math.sign(e.y - r.player.y),
          };
          if (tileAt(r, landing) !== 'wall' && !at(r, landing)) Object.assign(e, landing);
        }
      });
  }
  say(r, 'Gear changed.');
  return r;
}
function applyItemSide(r: Run, d: ItemDef, e: Enemy) {
  if (['burn', 'root', 'bleed', 'mark', 'blind', 'wet', 'hex', 'poison'].includes(d.side))
    effect(e, d.side, 2);
  else effect(r.player, d.side, 2);
}
function gearDefs(p: Player) {
  return Object.values(p.gear).flatMap((name) => {
    const d = ITEM_DEFS.find((x) => x.name === name);
    return d ? [d] : [];
  });
}
export function chooseTalent(r: Run, n: number) {
  n = Math.max(0, Math.min(17, n));
  if (r.talents.includes(n) || r.player.talentPoints <= 0) return r;
  r.player.talentPoints--;
  r.talents.push(n);
  r.player.talent = n;
  const d = TALENT_EFFECTS[n];
  if (d.effect === 'armor') r.player.armor += d.value;
  if (d.effect === 'heal') r.player.hp = Math.min(r.player.maxHp, r.player.hp + 5);
  if (d.effect === 'light') r.player.light = Math.min(40, r.player.light + 7);
  if (d.effect === 'hunger') r.player.hunger = Math.min(50, r.player.hunger + 8);
  if (d.effect === 'coins') r.player.coins += 5;
  if (d.effect === 'ward' || d.effect === 'barrier') effect(r.player, d.effect, d.value + 1);
  say(r, `Learned ${d.name}: ${d.description}.`);
  return r;
}
export function descend(r: Run, prng?: DeterministicPRNG): Run {
  if (r.status !== 'active' || tileAt(r, r.player) !== 'stairs' || !r.bossDefeated) return r;
  if (r.floor === 25) {
    r.status = 'won';
    say(r, 'The buried sun rises.');
    return r;
  }
  r.player.hunger = Math.min(48, r.player.hunger + 24);
  r.player.light = Math.min(40, r.player.light + 24 + (r.talents.includes(16) ? 8 : 0));
  r.player.level = 1 + Math.floor(r.floor / 3);
  r.player.hp = Math.min(r.player.maxHp, r.player.hp + 12);
  if (r.talents.includes(11)) effect(r.player, 'barrier', 3);
  const supplyBonus = Math.floor(r.player.light / 10) + Math.floor(r.player.hunger / 15);
  r.player.coins += supplyBonus;
  const next = makeFloor(r.seed, r.floor + 1, r.player, prng);
  next.identified = r.identified;
  next.discovered = r.discovered;
  next.oath = r.oath;
  next.mode = r.mode;
  next.talents = r.talents;
  next.combo = r.combo ?? 0;
  next.lastStrikeTurn = r.lastStrikeTurn;
  next.bestCombo = r.bestCombo ?? 0;
  next.score = (r.score ?? 0) + r.floor * 50 + supplyBonus * 10;
  if (r.floor % 2 === 0) next.player.talentPoints++;
  next.turns = r.turns;
  if (supplyBonus > 0) say(next, `Clean descent: +${supplyBonus} embers.`);
  reveal(next);
  return next;
}
function path(r: Run, target: Pos) {
  const graph = buildFloorTopology(r);
  const result = findShortestPath(graph, pos(r.player), pos(target));
  if (!result.reachable || result.path.length < 2) return { x: 0, y: 0 };
  const [nx, ny] = result.path[1].split(',').map(Number);
  return { x: nx - r.player.x, y: ny - r.player.y };
}
export function planStep(r: Run): 'up' | 'down' | 'left' | 'right' | 'use' | 'descend' {
  if (r.status !== 'active') return 'use';
  if (
    r.player.hp < r.player.maxHp * 0.35 &&
    r.player.inventory.some((name) => ITEM_DEFS.find((d) => d.name === name)?.kind === 'draught')
  )
    return 'use';
  if (tileAt(r, r.player) === 'stairs' && r.bossDefeated) return 'descend';
  const targets = [
    ...r.enemies
      .slice()
      .sort(
        (a, b) =>
          Math.abs(a.x - r.player.x) +
          Math.abs(a.y - r.player.y) -
          Math.abs(b.x - r.player.x) -
          Math.abs(b.y - r.player.y),
      ),
    { x: 7, y: 1 },
  ];
  for (const target of targets) {
    const d = path(r, target);
    if (d.x === 1) return 'right';
    if (d.x === -1) return 'left';
    if (d.y === 1) return 'down';
    if (d.y === -1) return 'up';
  }
  const fallback = (['up', 'right', 'down', 'left'] as const)[r.turns % 4];
  return fallback;
}
export function contentFingerprint(seed: number) {
  return Array.from({ length: 25 }, (_, i) => {
    const r = makeFloor(seed, i + 1, newRun('vanguard', seed).player);
    return `${r.biome}:${r.tiles.join('')}:${r.enemies.map((e) => e.behavior).join(',')}`;
  }).join('|');
}
export type PlanAction =
  | { kind: 'move'; dx: number; dy: number }
  | { kind: 'item'; index: number }
  | { kind: 'talent'; index: number }
  | { kind: 'descend' };
export function planAction(r: Run): PlanAction {
  const talentOrder = [2, 1, 10, 4, 3, 11, 6, 16, 7, 15, 0, 9, 12, 8, 13, 5, 14, 17];
  if (r.player.talentPoints) {
    const n = talentOrder.find((n) => !r.talents.includes(n));
    if (n !== undefined) return { kind: 'talent', index: n };
  }
  for (let i = 0; i < r.player.inventory.length; i++) {
    const d = ITEM_DEFS.find((d) => d.name === r.player.inventory[i])!;
    if (d.kind === 'draught') {
      if (r.player.hp < r.player.maxHp * 0.55 || r.player.hunger < 8)
        return { kind: 'item', index: i };
    } else {
      const current = ITEM_DEFS.find((e) => e.name === r.player.gear[d.kind as keyof Gear]);
      if (!current || (d.value > current.value + 1 && r.player.inventory.length < r.player.bag))
        return { kind: 'item', index: i };
    }
  }
  if (tileAt(r, r.player) === 'stairs' && r.bossDefeated) return { kind: 'descend' };
  const adjacent = r.enemies.find(
    (e) => Math.abs(e.x - r.player.x) + Math.abs(e.y - r.player.y) === 1,
  );
  if (adjacent) return { kind: 'move', dx: adjacent.x - r.player.x, dy: adjacent.y - r.player.y };
  const feature = (name: Tile) =>
    r.tiles
      .flatMap((t, i) => (t === name ? [{ x: i % r.width, y: Math.floor(i / r.width) }] : []))
      .sort(
        (a, b) =>
          Math.abs(a.x - r.player.x) +
          Math.abs(a.y - r.player.y) -
          Math.abs(b.x - r.player.x) -
          Math.abs(b.y - r.player.y),
      )[0];
  const shrine = feature('shrine'),
    chest = feature('chest'),
    shop = feature('shop');
  let target: Pos = { x: 7, y: 1 };
  if (r.player.hp < r.player.maxHp - 6 && shrine) target = shrine;
  else if (r.player.inventory.length < r.player.bag && chest && r.player.hp > r.player.maxHp * 0.4)
    target = chest;
  else if ((r.player.light < 9 || r.player.hunger < 9) && shop && r.player.coins >= 4)
    target = shop;
  else if (!r.bossDefeated)
    target = r.enemies.find((e) => e.behavior.startsWith('boss-')) ?? target;
  const d = path(r, target);
  return { kind: 'move', dx: d.x, dy: d.y };
}
export function executePlan(r: Run, a = planAction(r)) {
  if (a.kind === 'descend') return descend(r);
  if (a.kind === 'talent') return chooseTalent(r, a.index);
  if (a.kind === 'item') return useItem(r, a.index);
  return move(r, a.dx, a.dy);
}
export function validRun(v: unknown): v is Run {
  if (!v || typeof v !== 'object') return false;
  const r = v as Run,
    p = r.player;
  const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
  const position = (p: Pos) =>
    Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.x < 9 && p.y >= 0 && p.y < 11;
  const effectMap = (e: Player['effects']) =>
    !!e && Object.values(e).every((n) => finite(n) && n! >= 0 && n! <= 20);
  return (
    r.version === 2 &&
    (!r.oath || ['standard', 'famine', 'blackout'].includes(r.oath)) &&
    (!r.mode || ['campaign', 'daily'].includes(r.mode)) &&
    Number.isInteger(r.seed) &&
    r.floor >= 1 &&
    r.floor <= 25 &&
    Number.isInteger(r.floor) &&
    r.width === 9 &&
    r.height === 11 &&
    BIOMES.includes(r.biome) &&
    Array.isArray(r.tiles) &&
    r.tiles.length === 99 &&
    r.tiles.every((t) =>
      [
        'wall',
        'floor',
        'stairs',
        'trap',
        'chest',
        'shop',
        'shrine',
        'secret',
        'water',
        'ash',
        'mirror',
        'briar',
        'door',
      ].includes(t),
    ) &&
    !!p &&
    position(p) &&
    ['vanguard', 'cinder', 'warden', 'seeker'].includes(p.classId) &&
    [
      'hp',
      'maxHp',
      'hunger',
      'light',
      'coins',
      'xp',
      'level',
      'weapon',
      'armor',
      'talent',
      'strikes',
      'bag',
      'talentPoints',
    ].every((k) => finite(p[k as keyof Player])) &&
    p.maxHp > 0 &&
    p.hp <= p.maxHp &&
    p.coins >= 0 &&
    p.bag >= 1 &&
    p.bag <= 12 &&
    Array.isArray(p.inventory) &&
    p.inventory.length <= p.bag &&
    p.inventory.every((id) => ITEMS.includes(id)) &&
    !!p.gear &&
    Object.entries(p.gear).every(([k, name]) =>
      ITEM_DEFS.some((d) => d.name === name && d.kind === k),
    ) &&
    effectMap(p.effects) &&
    Array.isArray(r.enemies) &&
    r.enemies.length <= 20 &&
    r.enemies.every(
      (e) =>
        position(e) &&
        finite(e.hp) &&
        finite(e.maxHp) &&
        finite(e.damage) &&
        typeof e.behavior === 'string' &&
        effectMap(e.effects),
    ) &&
    ['active', 'won', 'lost'].includes(r.status) &&
    Array.isArray(r.identified) &&
    r.identified.every((id) => ITEMS.includes(id)) &&
    Array.isArray(r.talents) &&
    r.talents.length <= 18 &&
    r.talents.every((n) => Number.isInteger(n) && n >= 0 && n < 18) &&
    new Set(r.talents).size === r.talents.length &&
    Array.isArray(r.discovered) &&
    r.discovered.every((x) => typeof x === 'string') &&
    Array.isArray(r.log) &&
    r.log.every((x) => typeof x === 'string') &&
    typeof r.bossDefeated === 'boolean' &&
    Number.isInteger(r.turns) &&
    r.turns >= 0
  );
}
