import {
  DeterministicPRNG,
  EngineHost,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';

export type Suit = 'brake' | 'scout' | 'drill';
export type Weapon =
  | 'burst'
  | 'arc'
  | 'pierce'
  | 'scatter'
  | 'siphon'
  | 'coil'
  | 'flare'
  | 'rail'
  | 'shred'
  | 'nova'
  | 'hook'
  | 'pulse';
export type Perk =
  | 'reserve'
  | 'magnet'
  | 'stabilizer'
  | 'interest'
  | 'overclock'
  | 'plating'
  | 'saver'
  | 'fracture'
  | 'anchor'
  | 'vault'
  | 'shock'
  | 'scavenge'
  | 'echo'
  | 'tension'
  | 'cascade'
  | 'focus'
  | 'afterburn'
  | 'repair'
  | 'lucky'
  | 'coolant'
  | 'lure'
  | 'ledger'
  | 'recycler'
  | 'spike';
export const weapons: Weapon[] = [
  'burst',
  'arc',
  'pierce',
  'scatter',
  'siphon',
  'coil',
  'flare',
  'rail',
  'shred',
  'nova',
  'hook',
  'pulse',
];
export const perks: Perk[] = [
  'reserve',
  'magnet',
  'stabilizer',
  'interest',
  'overclock',
  'plating',
  'saver',
  'fracture',
  'anchor',
  'vault',
  'shock',
  'scavenge',
  'echo',
  'tension',
  'cascade',
  'focus',
  'afterburn',
  'repair',
  'lucky',
  'coolant',
  'lure',
  'ledger',
  'recycler',
  'spike',
];
export type EnemyKind = 'drone' | 'mite' | 'wisp' | 'turret' | 'leech' | 'guard';
export type Enemy = {
  x: number;
  y: number;
  hp: number;
  kind: EnemyKind;
  cool: number;
  stun: number;
};
export type Room = {
  id: number;
  biome: number;
  kind: 'shaft' | 'crosswind' | 'crumble' | 'nest' | 'vault' | 'guardian';
  platforms: number[];
  hazards: number[];
  enemies: Enemy[];
  exit: number;
  guardian?: boolean;
  broken?: number[];
  collected?: number[];
  wind?: number;
};
export type Run = {
  version: 2;
  seed: number;
  suit: Suit;
  mode: 'campaign' | 'daily' | 'endless';
  room: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ammo: number;
  hp: number;
  maxHp: number;
  gems: number;
  chain: number;
  /** Airborne combat streak. It is deliberately separate from shot-chain perks. */
  combo?: number;
  /** Ore that is only secured by committing to a landing or clearing a sector. */
  cargo?: number;
  peakCombo?: number;
  lastBank?: number;
  stageBonus?: number;
  roomDamage?: number;
  weapon: Weapon;
  perks: Perk[];
  status: 'play' | 'draft' | 'won' | 'lost';
  rooms: Room[];
  shots: number;
  landings: number;
  kills: number;
  armor: number;
  heat: number;
  tuned?: number;
  serviced?: boolean;
  pending: (Weapon | Perk)[];
  notes: string[];
};
const kinds: EnemyKind[] = ['drone', 'mite', 'wisp', 'turret', 'leech', 'guard'];
export function roomFor(seed: number, id: number): Room {
  const prng = new DeterministicPRNG(seed).fork(`room:${id}`);
  const biome = Math.floor(id / 5) % 6,
    guardian = id % 5 === 4,
    kind = guardian
      ? 'guardian'
      : (['shaft', 'crosswind', 'crumble', 'nest', 'vault'] as const)[prng.nextInt(0, 4)],
    exit = (8 + biome) * 34 + 28;
  if (id === 0)
    return {
      id,
      biome: 0,
      kind: 'shaft',
      platforms: [50, ...Array.from({ length: 7 }, () => prng.nextInt(20, 80))],
      hazards: [],
      enemies: [{ x: 50, y: 44, hp: 2, kind: 'drone', cool: 0, stun: 0 }],
      exit,
      guardian: false,
      broken: [],
      collected: [],
      wind: 0,
    };
  return {
    id,
    biome,
    kind,
    platforms: Array.from({ length: 8 + biome }, (_, i) =>
      guardian && i === 6 + biome ? 50 : prng.nextInt(14, 86),
    ),
    hazards: Array.from({ length: 1 + biome }, (_, i) => 56 + i * 43 + prng.nextInt(0, 18)),
    enemies: Array.from(
      {
        length: guardian
          ? biome === 2 || biome === 5
            ? 3
            : 1
          : 1 + biome + (kind === 'nest' ? 2 : 0),
      },
      (_, i) => ({
        x: guardian ? (i === 0 ? 50 : i === 1 ? 32 : 68) : prng.nextInt(12, 88),
        y: guardian ? (i === 0 ? exit - 28 : exit - 65) : 44 + i * 39 + prng.nextInt(0, 13),
        hp:
          guardian && i === 0
            ? 5 + biome + Math.min(12, Math.floor(id / 30) * 2)
            : 2 + biome + (i % 3),
        kind: guardian
          ? i === 0
            ? 'guard'
            : biome === 5
              ? 'wisp'
              : 'mite'
          : kinds[(prng.nextInt(0, kinds.length - 1) + i + biome) % kinds.length],
        cool: 0,
        stun: 0,
      }),
    ),
    exit,
    guardian,
    broken: [],
    collected: [],
    wind: kind === 'crosswind' || (guardian && biome === 3) ? (prng.nextInt(0, 1) === 1 ? 0.35 : -0.35) : 0,
  };
}
export const currentRoom = (r: Run) => r.rooms.find((q) => q.id === r.room)!;
export const roomsFor = (seed: number) => Array.from({ length: 30 }, (_, id) => roomFor(seed, id));
const stats: Record<Suit, [number, number, number]> = {
  brake: [8, 7, 0.88],
  scout: [7, 6, 1.08],
  drill: [10, 5, 0.74],
};
const has = (r: Run, p: Perk) => r.perks.includes(p);
export const ammoCapacity = (r: Run) =>
  stats[r.suit][1] + (has(r, 'reserve') ? 2 : 0) + (has(r, 'vault') ? 1 : 0);
/** Each two airborne feats increase unbanked ore payout, to a maximum x5. */
export const multiplier = (r: Run) => Math.min(5, 1 + Math.floor((r.combo ?? 0) / 2));
export const stageName = (r: Pick<Run, 'room'>) =>
  ['FOUNDRY', 'TURBINE', 'FRACTURE', 'HIVE', 'DEEP VAULT', 'RED CORE'][Math.floor(r.room / 5) % 6];
export const stageModifier = (r: Run | Pick<Room, 'kind'>) => {
  const kind = 'kind' in r ? r.kind : currentRoom(r).kind;
  return {
    shaft: 'CLEAR DROP',
    crosswind: 'CROSSFLOW',
    crumble: 'BRITTLE SHELVES',
    nest: 'NEST PRESSURE',
    vault: 'ORE VAULT',
    guardian: 'CORE LOCK',
  }[kind];
};
const cap = ammoCapacity;
const addNote = (r: Run, s: string) => [s, ...r.notes].slice(0, 3);
export function fresh(
  seed = 1,
  suit: Suit = 'brake',
  mode: 'campaign' | 'daily' | 'endless' = 'campaign',
): Run {
  const [hp, ammo] = stats[suit];
  return {
    version: 2,
    seed,
    suit,
    mode,
    room: 0,
    x: 50,
    y: 0,
    vx: 0,
    vy: 0,
    ammo,
    hp,
    maxHp: hp,
    gems: 0,
    chain: 0,
    combo: 0,
    cargo: 0,
    peakCombo: 0,
    lastBank: 0,
    stageBonus: 0,
    roomDamage: 0,
    weapon: 'burst',
    perks: [],
    status: 'play',
    rooms: roomsFor(seed),
    shots: 0,
    landings: 0,
    kills: 0,
    armor: 0,
    heat: 0,
    pending: [],
    notes: ['Find a landing. Falling is cheap; a landing is a choice.'],
  };
}
function hurt(r: Run, n: number) {
  const blocked = Math.min(r.armor, n);
  return { ...r, armor: r.armor - blocked, hp: r.hp - Math.max(0, n - blocked) };
}
function hit(r: Run, enemies: Enemy[], fired: boolean) {
  if (!fired) return { enemies, kills: 0, hp: r.hp, gems: r.gems, heat: r.heat, armor: r.armor };
  const reach: Record<Weapon, number> = {
    burst: 62,
    arc: 90,
    pierce: 80,
    scatter: 60,
    siphon: 58,
    coil: 66,
    flare: 70,
    rail: 160,
    shred: 55,
    nova: 48,
    hook: 45,
    pulse: 62,
  };
  let targets = enemies.filter(
    (e) =>
      Math.abs(e.y - r.y) < reach[r.weapon] &&
      Math.abs(e.x - r.x) < (r.weapon === 'scatter' ? 42 : 25),
  );
  targets.sort((a, b) => Math.abs(a.y - r.y) - Math.abs(b.y - r.y));
  if (r.weapon === 'nova') targets = enemies.filter((e) => Math.abs(e.y - r.y) < 48);
  else targets = targets.slice(0, r.weapon === 'pierce' ? 3 : r.weapon === 'arc' ? 2 : 1);
  const power: Record<Weapon, number> = {
    burst: 2,
    arc: 2,
    pierce: 2,
    scatter: 1,
    siphon: 1,
    coil: 2,
    flare: 2,
    rail: 4,
    shred: 1,
    nova: 3,
    hook: 1,
    pulse: 2,
  };
  let hp = r.hp,
    gems = r.gems,
    heat = r.heat,
    armor = r.armor,
    kills = 0;
  const result = enemies.map((e) => {
    if (!targets.includes(e)) return e;
    let d =
      power[r.weapon] +
      (r.tuned ?? 0) +
      (has(r, 'afterburn') && r.heat >= 1 ? 1 : 0) +
      (has(r, 'focus') ? 1 : 0) +
      (has(r, 'spike') && r.chain >= 4 ? 2 : 0) +
      (has(r, 'fracture') && e.hp <= 3 ? 2 : 0);
    const biome = currentRoom(r).biome;
    if (e.kind === 'guard' && biome === 1 && !['pierce', 'rail'].includes(r.weapon))
      d = Math.max(1, d - 1);
    if (e.kind === 'guard' && biome === 5 && enemies.some((other) => other.kind === 'wisp'))
      d *= 0.25;
    if (r.weapon === 'shred') d += Math.floor(r.chain / 3);
    if (r.weapon === 'flare' && e.kind === 'wisp') d *= 2;
    if (r.weapon === 'coil' || (has(r, 'shock') && r.weapon === 'pulse'))
      e = { ...e, stun: has(r, 'shock') ? 3 : 2 };
    if (r.weapon === 'hook') e = { ...e, y: e.y + 14 };
    if (r.weapon === 'pulse') armor = Math.min(3, armor + 1);
    if (r.weapon === 'siphon') hp = Math.min(r.maxHp, hp + 1);
    if (r.weapon === 'scatter') gems++;
    if (r.weapon === 'nova') heat += 2;
    const n = { ...e, hp: e.hp - d };
    if (n.hp <= 0) {
      kills++;
      gems += 1 + (has(r, 'scavenge') ? 1 : 0) + (has(r, 'cascade') ? 1 : 0);
      return { ...n, hp: 0 };
    }
    return n;
  });
  return { enemies: result.filter((e) => e.hp > 0), kills, hp, gems, heat, armor };
}
function pressure(r: Run, enemies: Enemy[]) {
  let taken = 0;
  return {
    enemies: enemies.map((e) => {
      let cool = Math.max(0, e.cool - 0.32),
        stun = Math.max(0, e.stun - 0.32),
        x = e.x;
      if (stun) return { ...e, cool, stun };
      if (e.kind === 'mite' || e.kind === 'wisp')
        x += (r.x > x ? 1 : -1) * (e.kind === 'mite' ? 0.8 : 0.45);
      if (has(r, 'lure')) x += (50 - x) * 0.12;
      if (e.kind === 'leech' && cool === 0 && Math.abs(e.y - r.y) < 25 && Math.abs(x - r.x) < 14) {
        taken += 0.35;
        return { ...e, x, cool: 0.8, stun };
      }
      const range = e.kind === 'turret' || e.kind === 'guard' ? 70 : 19;
      if (cool === 0 && Math.abs(e.y - r.y) < range && Math.abs(x - r.x) < 18) {
        taken +=
          e.kind === 'guard' ? 1.1 : e.kind === 'turret' ? 0.7 : e.kind === 'wisp' ? 0.45 : 0.3;
        cool = e.kind === 'guard' ? 1.5 : 1.1;
      }
      return {
        ...e,
        x,
        cool,
        stun,
        hp:
          e.kind === 'guard' && currentRoom(r).biome === 4 && cool > 1
            ? Math.min(9, e.hp + 0.15)
            : e.hp,
      };
    }),
    taken,
  };
}
function offers(r: Run): [Weapon | Perk, Weapon | Perk, Weapon | Perk] {
  return [
    weapons[(r.room + r.seed) % 12],
    perks[(r.room * 3 + r.seed) % 24],
    perks[(r.room * 7 + 3) % 24],
  ];
}
export function step(
  r: Run,
  intent: -1 | 0 | 1,
  fire = false,
  prng?: DeterministicPRNG,
): Run {
  if (r.status !== 'play') return r;
  const rm = currentRoom(r);
  let vx = Math.max(-4, Math.min(4, r.vx + intent * 0.65 * stats[r.suit][2])),
    vy = Math.min(8, r.vy + 0.55),
    x = Math.max(4, Math.min(96, r.x + vx)),
    y = r.y + vy,
    ammo = r.ammo,
    chain = r.chain,
    shots = r.shots,
    heat = Math.max(0, r.heat - (has(r, 'coolant') ? 0.35 : 0.15)),
    gems = r.gems,
    combo = r.combo ?? 0,
    cargo = r.cargo ?? 0,
    peakCombo = r.peakCombo ?? combo,
    lastBank = 0,
    fired = fire && ammo > 0;
  if (rm.wind) {
    vx = Math.max(-4, Math.min(4, vx + rm.wind));
    x = Math.max(4, Math.min(96, r.x + vx));
  }
  if (has(r, 'tension')) vx *= 0.82;
  if (fired) {
    ammo--;
    shots++;
    chain++;
    const recoil: Record<Weapon, number> = {
      burst: 2.6,
      arc: 2.1,
      pierce: 2.2,
      scatter: 1.3,
      siphon: 2,
      coil: 2.1,
      flare: 1.8,
      rail: 4,
      shred: 1.4,
      nova: 2.8,
      hook: 2.3,
      pulse: 2,
    };
    vy -= recoil[r.weapon] * (has(r, 'stabilizer') ? 0.84 : 1);
    if (has(r, 'overclock')) vy -= 0.25;
    if (has(r, 'echo') && shots % 4 === 0) ammo = Math.min(cap(r), ammo + 1);
    if (has(r, 'saver') && ammo === 0 && shots % 3 === 1) ammo = 1;
    if (has(r, 'afterburn')) heat += 0.8;
    if (has(r, 'ledger') && shots % 5 === 0) gems++;
  }
  if (has(r, 'anchor')) vy = Math.min(vy, 3);
  const landing = rm.platforms.findIndex(
    (p, i) =>
      !rm.broken?.includes(i) &&
      vy > 0 &&
      r.y < 34 + i * 34 &&
      y >= 34 + i * 34 &&
      Math.abs(x - p) < 11 + (has(r, 'magnet') ? 5 : 0),
  );
  const skipped =
    landing < 0 &&
    rm.platforms.some(
      (p, i) =>
        !rm.collected?.includes(i) &&
        r.y < 34 + i * 34 &&
        y >= 34 + i * 34 &&
        Math.abs(x - p) >= 11 + (has(r, 'magnet') ? 5 : 0),
    );
  let hp = r.hp,
    armor = r.armor,
    landings = r.landings;
  if (landing >= 0) {
    y = 36 + landing * 34;
    vy = 0.8;
    ammo = Math.min(cap(r), cap(r) + (has(r, 'recycler') ? 1 : 0));
    landings++;
    if (!rm.collected?.includes(landing))
      gems +=
        (rm.kind === 'vault' ? 3 : 1) +
        Math.floor(chain / 4) +
        (has(r, 'interest') ? Math.floor(gems / 12) : 0) +
        (has(r, 'recycler') ? 1 : 0) +
        (has(r, 'lucky') &&
        (prng ?? new DeterministicPRNG(r.seed + shots + landings)).nextInt(0, 2) === 0
          ? 2
          : 0);
    lastBank = cargo;
    gems += cargo;
    cargo = 0;
    combo = 0;
    chain = 0;
    if (has(r, 'repair')) hp = Math.min(r.maxHp, hp + 1);
    if (has(r, 'plating')) armor = Math.min(3, armor + 1);
  }
  let out: { [K in keyof Run]: Run[K] } = {
    ...r,
    x,
    y,
    vx,
    vy,
    ammo,
    hp,
    armor,
    gems,
    chain,
    shots,
    landings,
    heat,
    combo: skipped ? Math.min(8, combo + 1) : combo,
    cargo,
    peakCombo,
    lastBank,
    stageBonus: 0,
  };
  const strike = hit(out, rm.enemies, fired),
    enemy = pressure(out, strike.enemies);
  const earned = Math.max(0, strike.gems - gems);
  const earnedCombo = Math.min(8, (out.combo ?? 0) + strike.kills);
  const bonusCargo = earned * Math.max(0, multiplier({ ...out, combo: earnedCombo }) - 1);
  out = {
    ...out,
    hp: strike.hp,
    armor: strike.armor,
    gems: strike.gems,
    kills: r.kills + strike.kills,
    heat: strike.heat,
    combo: earnedCombo,
    cargo: (out.cargo ?? 0) + bonusCargo,
    peakCombo: Math.max(out.peakCombo ?? 0, earnedCombo),
    rooms: r.rooms.map((v) =>
      v.id === r.room
        ? {
            ...v,
            enemies: enemy.enemies,
            broken:
              rm.kind === 'crumble' && landing >= 0 ? [...(v.broken ?? []), landing] : v.broken,
            collected: landing >= 0 ? [...new Set([...(v.collected ?? []), landing])] : v.collected,
          }
        : v,
    ),
  };
  const hullBeforeDamage = out.hp;
  if (rm.hazards.some((z) => Math.abs(y - z) < 6 && Math.abs(x - 50) < 10))
    out = hurt(out, has(out, 'anchor') ? 0.12 : 0.24);
  out = hurt(out, enemy.taken);
  if (out.heat > 4) out = hurt(out, 0.08);
  if (out.hp < hullBeforeDamage) {
    out = {
      ...out,
      combo: 0,
      cargo: 0,
      roomDamage: (r.roomDamage ?? 0) + (hullBeforeDamage - out.hp),
      notes: addNote(out, 'Impact vents unbanked ore. Touch down to secure the next haul.'),
    };
  }
  if (out.hp <= 0)
    return {
      ...out,
      hp: 0,
      status: 'lost',
      notes: addNote(out, 'Hull ruptured. The shaft keeps falling without you.'),
    };
  if (y >= rm.exit && rm.guardian && currentRoom(out).enemies.some((e) => e.kind === 'guard'))
    return {
      ...out,
      y: rm.exit - 2,
      vy: 0,
      notes: addNote(out, 'Guardian core remains. Break it before descending.'),
    };
  if (y >= rm.exit) {
    const clearBonus = Math.floor(out.ammo / 2) + ((out.roomDamage ?? 0) === 0 ? 2 : 0);
    const secured = out.cargo ?? 0;
    out = {
      ...out,
      gems: out.gems + secured + clearBonus,
      cargo: 0,
      combo: 0,
      lastBank: secured,
      stageBonus: clearBonus,
      roomDamage: 0,
    };
    if (r.room === 29 && r.mode !== 'endless')
      return {
        ...out,
        status: 'won',
        notes: addNote(out, `Core breached. ${clearBonus} sector bonus secured.`),
      };
    const next = r.room + 1,
      rooms = out.rooms.some((q) => q.id === next)
        ? out.rooms
        : [...out.rooms.slice(-29), roomFor(out.seed, next)];
    return {
      ...out,
      rooms,
      room: next,
      x: 50,
      y: 0,
      vx: 0,
      vy: 0,
      status: 'draft',
      serviced: false,
      pending: offers(out),
      notes: addNote(
        out,
        r.mode === 'endless'
          ? `Endless stratum ${next + 1}: ${clearBonus} sector bonus secured.`
          : `${stageName({ room: next })} ${stageModifier(rooms.find((q) => q.id === next)!)}: ${clearBonus} sector bonus secured.`,
      ),
    };
  }
  return out;
}
export function service(r: Run, choice: 'repair' | 'hull' | 'tune') {
  const price = choice === 'repair' ? 6 : choice === 'hull' ? 10 : 12;
  if (
    r.status !== 'draft' ||
    r.serviced ||
    r.gems < price ||
    (choice === 'tune' && (r.tuned ?? 0) >= 3) ||
    (choice === 'hull' && r.maxHp >= 30)
  )
    return r;
  return {
    ...r,
    gems: r.gems - price,
    serviced: true,
    hp: choice === 'repair' ? Math.min(r.maxHp, r.hp + 3) : choice === 'hull' ? r.hp + 1 : r.hp,
    maxHp: r.maxHp + (choice === 'hull' ? 1 : 0),
    tuned: (r.tuned ?? 0) + (choice === 'tune' ? 1 : 0),
    notes: addNote(
      r,
      choice === 'repair'
        ? 'Six ore patches three hull.'
        : choice === 'hull'
          ? 'A permanent hull plate fitted.'
          : 'Recoil belt tuned: +1 shot power.',
    ),
  };
}
export function draft(r: Run, c: Weapon | Perk): Run {
  if (r.status !== 'draft' || !r.pending.includes(c)) return r;
  const weapon = (weapons as string[]).includes(c),
    next = weapon ? r.perks : r.perks.includes(c as Perk) ? r.perks : [...r.perks, c as Perk];
  return {
    ...r,
    weapon: weapon ? (c as Weapon) : r.weapon,
    perks: next,
    status: 'play',
    pending: [],
    notes: addNote(r, weapon ? `${c} fitted to the recoil belt.` : `${c} module installed.`),
  };
}
export function valid(v: unknown): v is Run {
  if (!v || typeof v !== 'object') return false;
  const r = v as Run,
    n = (x: unknown, a: number, b: number) =>
      typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b,
    integer = (x: unknown, a: number, b: number) => n(x, a, b) && Number.isInteger(x);
  return (
    r.version === 2 &&
    Number.isInteger(r.seed) &&
    ['brake', 'scout', 'drill'].includes(r.suit) &&
    ['campaign', 'daily', 'endless'].includes(r.mode) &&
    integer(r.room, 0, 100000) &&
    n(r.x, 0, 100) &&
    n(r.y, -1000, 1000) &&
    n(r.vx, -10, 10) &&
    n(r.vy, -100, 10) &&
    n(r.hp, 0, 1000) &&
    n(r.maxHp, 1, 1000) &&
    integer(r.ammo, 0, 20) &&
    n(r.armor, 0, 10) &&
    n(r.heat, 0, 1000) &&
    n(r.gems, 0, 1e9) &&
    [r.shots, r.landings, r.kills, r.chain].every((x) => integer(x, 0, 1e9)) &&
    [r.combo, r.cargo, r.peakCombo, r.lastBank, r.stageBonus, r.roomDamage].every(
      (x) => x === undefined || n(x, 0, 1e9),
    ) &&
    integer(r.tuned ?? 0, 0, 3) &&
    (r.serviced === undefined || typeof r.serviced === 'boolean') &&
    Array.isArray(r.rooms) &&
    r.rooms.length === 30 &&
    r.rooms.some((x) => x?.id === r.room) &&
    new Set(r.rooms.map((x) => x?.id)).size === 30 &&
    r.rooms.every(
      (a) =>
        a &&
        integer(a.id, 0, 100000) &&
        integer(a.biome, 0, 5) &&
        ['shaft', 'crosswind', 'crumble', 'nest', 'vault', 'guardian'].includes(a.kind) &&
        n(a.exit, 100, 1000) &&
        Array.isArray(a.platforms) &&
        a.platforms.length >= 8 &&
        a.platforms.length <= 13 &&
        a.platforms.every((x) => n(x, 0, 100)) &&
        Array.isArray(a.hazards) &&
        a.hazards.every((x) => n(x, 0, 1000)) &&
        Array.isArray(a.enemies) &&
        a.enemies.length <= 20 &&
        a.enemies.every(
          (e) =>
            e &&
            n(e.x, -50, 150) &&
            n(e.y, 0, 1000) &&
            n(e.hp, 0, 100) &&
            kinds.includes(e.kind) &&
            n(e.cool, 0, 10) &&
            n(e.stun, 0, 10),
        ) &&
        (!a.broken || a.broken.every((i) => integer(i, 0, a.platforms.length - 1))) &&
        (!a.collected || a.collected.every((i) => integer(i, 0, a.platforms.length - 1))),
    ) &&
    ['play', 'draft', 'won', 'lost'].includes(r.status) &&
    weapons.includes(r.weapon) &&
    Array.isArray(r.perks) &&
    new Set(r.perks).size === r.perks.length &&
    r.perks.every((p) => perks.includes(p)) &&
    Array.isArray(r.pending) &&
    r.pending.length <= 3 &&
    r.pending.every((p) => (weapons as string[]).includes(p) || (perks as string[]).includes(p)) &&
    Array.isArray(r.notes) &&
    r.notes.length <= 3 &&
    r.notes.every((x) => typeof x === 'string' && x.length < 300)
  );
}
/** A legal look-ahead pilot chooses among the six touch actions; it never mutates a run. */
export function pilotAction(r: Run) {
  let best: { intent: -1 | 0 | 1; fire: boolean; score: number } | undefined;
  const room = currentRoom(r),
    guardian = room.enemies.find((e) => e.kind === 'guard' && room.guardian),
    target = room.platforms
      .map((x, i) => ({ x, y: 34 + i * 34, i }))
      .find((p) => p.y > r.y + 1 && !room.broken?.includes(p.i)),
    guardClose = guardian && Math.abs(guardian.y - r.y) < 100,
    aimX = guardClose ? guardian.x : (target?.x ?? 50);
  const oldHP = room.enemies.reduce((a, e) => a + e.hp, 0);
  for (const intent of [-1, 0, 1] as const)
    for (const fire of [false, true]) {
      const n = step(r, intent, fire),
        next = currentRoom(n),
        nextHP = next?.enemies.reduce((a, e) => a + e.hp, 0) ?? 0;
      const score =
        (n.status === 'lost' ? -100000 : 0) +
        (n.status === 'won' ? 100000 : 0) +
        n.room * 5000 +
        n.y * 1.5 +
        n.hp * 150 +
        n.kills * 30 +
        n.landings * 25 +
        n.ammo * 0.8 -
        Math.abs(n.x + n.vx * 3 - aimX) * 3 +
        (r.room === n.room ? (oldHP - nextHP) * 20 : 0) +
        (guardClose
          ? (guardian.hp - (next.enemies.find((e) => e.kind === 'guard')?.hp ?? 0)) * 30
          : 0);
      if (!best || score > best.score) best = { intent, fire, score };
    }
  return best!;
}
export function legalReplay(
  seed: number,
  targetRoom = 29,
  suit: Suit = 'brake',
  mode: 'campaign' | 'daily' | 'endless' = 'campaign',
) {
  let r = fresh(seed, suit, mode);
  for (let guard = 0; guard < 60000 && !['won', 'lost'].includes(r.status); guard++) {
    if (r.status === 'draft') {
      if (r.hp <= r.maxHp - 2.5) r = service(r, 'repair');
      else if ((r.tuned ?? 0) < 3) r = service(r, 'tune');
      const c =
        r.pending.find(
          (x) =>
            ['plating', 'repair', 'anchor', 'saver', 'focus', 'scavenge'].includes(x) &&
            !r.perks.includes(x as Perk),
        ) ??
        r.pending.find((x) => (weapons as string[]).includes(x)) ??
        r.pending[0];
      r = draft(r, c);
      if (r.room >= targetRoom) return r;
      continue;
    }
    const a = pilotAction(r);
    r = step(r, a.intent, a.fire);
    if (r.room >= targetRoom && r.status === 'play') return r;
  }
  return r;
}
/** Builds a completely earned campaign state where one visible Brake/Fire input ends the run. */
export function legalFinalShot(seed = 1, suit: Suit = 'brake') {
  let r = legalReplay(seed, 29, suit),
    holding = false;
  for (let n = 0; n < 10000 && r.status === 'play'; n++) {
    if (step(r, 0, true).status === 'won' && step(r, 0, false).status !== 'won') return r;
    const room = currentRoom(r),
      guard = room.enemies.find((e) => e.kind === 'guard'),
      pilot = pilotAction(r),
      fired = step(r, pilot.intent, true);
    if (guard && !currentRoom(fired).enemies.some((e) => e.kind === 'guard')) holding = true;
    if (holding && guard) {
      const target = r.y >= room.exit - 5 ? 50 : 77;
      const error = target - (r.x + r.vx * 3),
        intent = (Math.abs(error) < 1 ? 0 : Math.sign(error)) as -1 | 0 | 1;
      r = step(r, intent, false);
    } else r = step(r, pilot.intent, pilot.fire);
  }
  return r;
}
export function plannedPolicy(seed: number, suit: Suit = 'brake') {
  let r = legalReplay(seed, 9999, suit);
  return r;
}
export function naivePolicy(seed: number) {
  let r = fresh(seed);
  for (let n = 0; n < 5000 && !['won', 'lost'].includes(r.status); n++)
    r = r.status === 'draft' ? draft(r, r.pending[0]) : step(r, 0, false);
  return r;
}

export type RedlineAction =
  | EngineAction<'START', { seed: number; suit: Suit; mode: Run['mode'] }>
  | EngineAction<'RESTORE', { run: Run }>
  | EngineAction<'STEP', { intent: -1 | 0 | 1; fire: boolean }>
  | EngineAction<'SERVICE', { choice: 'repair' | 'hull' | 'tune' }>
  | EngineAction<'DRAFT', { choice: Weapon | Perk }>;

export type RedlineSnapshot = EngineSnapshot<null, { readonly run: Run }>;

const snapshotFromRun = (
  run: Run,
  tick: number,
  seed: number = run.seed,
): RedlineSnapshot => ({
  seed,
  tick,
  topology: null,
  flags: {
    status: run.status,
    room: run.room,
    mode: run.mode,
    suit: run.suit,
  },
  entities: { run },
});

export const redlineDefinition: GameDefinition<RedlineAction, RedlineSnapshot> = {
  id: 'redline-descent',
  version: '2',
  defaultSeed: 83491,
  initialStateFactory: (seed) => snapshotFromRun(fresh(seed, 'brake', 'campaign'), 0, seed),
  registerHandlers(kernel) {
    kernel.registerHandler('START', (state, action) => {
      const nextRun = fresh(action.payload.seed, action.payload.suit, action.payload.mode);
      return {
        nextState: snapshotFromRun(nextRun, state.tick + 1, action.payload.seed),
        events: [
          {
            type: 'STARTED',
            data: { seed: action.payload.seed, suit: action.payload.suit, mode: action.payload.mode },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('RESTORE', (state, action) => {
      const restored = action.payload.run;
      return {
        nextState: snapshotFromRun(restored, state.tick + 1, restored.seed),
        events: [
          {
            type: 'RESTORED',
            data: { seed: restored.seed, room: restored.room, status: restored.status },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('STEP', (state, action, prng) => {
      const before = state.entities.run;
      const after = step(before, action.payload.intent, action.payload.fire, prng);
      const nextTick = state.tick + 1;
      const events: EngineEvent[] = [];

      if (after.hp < before.hp || (after.roomDamage ?? 0) > (before.roomDamage ?? 0)) {
        events.push({
          type: 'HURT',
          data: { cargoLost: (before.cargo ?? 0) > 0 },
          tick: nextTick,
        });
      } else if (after.landings > before.landings) {
        events.push({
          type: 'LANDED',
          data: { lastBank: after.lastBank ?? 0 },
          tick: nextTick,
        });
      } else if ((after.combo ?? 0) > (before.combo ?? 0)) {
        events.push({
          type: 'COMBO',
          data: { combo: after.combo ?? 0, multiplier: multiplier(after) },
          tick: nextTick,
        });
      } else if (after.shots > before.shots) {
        events.push({
          type: 'FIRED',
          data: { combo: after.combo ?? 0 },
          tick: nextTick,
        });
      }

      if (after.status === 'draft') {
        events.push({ type: 'SECTOR_CLEARED', data: { room: after.room }, tick: nextTick });
      } else if (after.status === 'won') {
        events.push({ type: 'RUN_WON', data: { room: after.room }, tick: nextTick });
      } else if (after.status === 'lost') {
        events.push({ type: 'RUN_LOST', data: { room: after.room }, tick: nextTick });
      }

      return {
        nextState: snapshotFromRun(after, nextTick, state.seed),
        events,
      };
    });

    kernel.registerHandler('SERVICE', (state, action) => {
      const before = state.entities.run;
      const after = service(before, action.payload.choice);
      const nextTick = state.tick + 1;
      return {
        nextState: snapshotFromRun(after, nextTick, state.seed),
        events:
          after !== before
            ? [{ type: 'SERVICED', data: { choice: action.payload.choice }, tick: nextTick }]
            : [],
      };
    });

    kernel.registerHandler('DRAFT', (state, action) => {
      const before = state.entities.run;
      const after = draft(before, action.payload.choice);
      const nextTick = state.tick + 1;
      return {
        nextState: snapshotFromRun(after, nextTick, state.seed),
        events:
          after !== before
            ? [{ type: 'DRAFTED', data: { choice: action.payload.choice }, tick: nextTick }]
            : [],
      };
    });
  },
};

export function createRedlineHost(seed?: number): EngineHost<RedlineAction, RedlineSnapshot> {
  const host = new EngineHost(redlineDefinition);
  host.boot(seed);
  return host;
}
