import { DeterministicPRNG } from '@nullbound/core';
import { adjacent } from './topology';

export const FAMILIES = [
  'coin',
  'fruit',
  'gear',
  'power',
  'wild',
  'worker',
  'seed',
  'ore',
  'animal',
  'tool',
  'crate',
  'star',
] as const;
export type Family = (typeof FAMILIES)[number];
export type SymbolDef = {
  id: string;
  name: string;
  family: Family;
  variant: number;
  value: number;
  description: string;
};
export type Machine = {
  id: string;
  name: string;
  effect: string;
  scope: number;
  description: string;
};
export type Piece = { uid: number; id: string; age: number; stored: number };
export type Factory = {
  version: 3;
  seed: number;
  /** Absent only in pre-kernel version-3 saves. */
  rngState?: number;
  mode: 'campaign' | 'daily' | 'endless';
  starter: number;
  scenario: number;
  bag: Piece[];
  board: number[];
  machines: string[];
  cash: number;
  contract: number;
  spins: number;
  stock: { fruit: number; power: number; ore: number };
  removals: number;
  drafts: number;
  machineCredits: number;
  rerolls: number;
  nextUid: number;
  status: 'active' | 'won' | 'lost';
  lastPayout: number;
  destroyed: number;
  log: string[];
  paid: number[];
};
const names = [
  [
    'Penny',
    'Mint Pair',
    'Copper Press',
    'Payday',
    'Interest Jar',
    'Cracked Piggy',
  ],
  [
    'Cherry',
    'Berry Bunch',
    'Fruit Juicer',
    'Summer Peach',
    'Pear Tree',
    'Overripe Melon',
  ],
  ['Cog', 'Gear Train', 'Flywheel', 'Shift Wheel', 'Growing Gear', 'Shear Pin'],
  ['Spark', 'Twin Coil', 'Battery Tap', 'Storm Cell', 'Dynamo', 'Fuse'],
  [
    'Clover',
    'Clover Patch',
    'Lucky Charm',
    'Moon Leaf',
    'Lucky Vine',
    'Falling Star',
  ],
  [
    'Apprentice',
    'Work Crew',
    'Machinist',
    'Night Porter',
    'Veteran',
    'Retiring Foreman',
  ],
  ['Pip', 'Seed Row', 'Seed Drill', 'Spring Bulb', 'Beanstalk', 'Dandelion'],
  [
    'Copper',
    'Ore Vein',
    'Smelting Cup',
    'Tide Ore',
    'Deep Crystal',
    'Fragile Quartz',
  ],
  ['Hen', 'Hen House', 'Goat', 'Moth', 'Tortoise', 'Migrating Goose'],
  [
    'Hammer',
    'Tool Rack',
    'Forge',
    'Shift Spanner',
    'Old Anvil',
    'Broken Drill',
  ],
  [
    'Box',
    'Stacked Parcel',
    'Packed Crate',
    'Mail Train',
    'Aging Barrel',
    'Surprise Parcel',
  ],
  ['Nova', 'Constellation', 'Star Engine', 'Comet', 'Red Giant', 'Supernova'],
];
const baseDescriptions: Record<Family, string> = {
  coin: 'Pays coins.',
  fruit: 'Produces food before consumers work.',
  gear: 'Earns extra beside another gear.',
  power: 'Produces charge for machines.',
  wild: 'Copies the base value of a neighbor.',
  worker: 'Consumes food to earn wages.',
  seed: 'Grows into fruit after three appearances.',
  ore: 'Produces metal for tools.',
  animal: 'Consumes food and produces charge.',
  tool: 'Consumes metal for a large payout.',
  crate: 'Stores value, then pays every third appearance.',
  star: 'Pays more for each star on the board.',
};
const variants = [
  'Steady output.',
  'Neighbor of its own family doubles output.',
  'Consumes one charge for +6 coins.',
  'Every third shift triples output.',
  'Gains +1 value per appearance, up to +8.',
  'After three appearances pays +14 and leaves the bag.',
];
export const SYMBOLS: SymbolDef[] = FAMILIES.flatMap((family, f) =>
  Array.from({ length: 6 }, (_, variant) => ({
    id: `${family}-${variant}`,
    name: names[f][variant],
    family,
    variant,
    value: family === 'gear' || family === 'star' ? 2 : 1,
    description: `${baseDescriptions[family]} ${variants[variant]}`,
  })),
);
const effects = [
  'press',
  'belt',
  'furnace',
  'dyno',
  'sorter',
  'harvester',
  'foundry',
  'canteen',
  'accelerator',
  'recycler',
];
const machineNames = [
  'Mint Press',
  'Timing Belt',
  'Blast Furnace',
  'Dynamo Bank',
  'Sorter',
  'Fruit Harvester',
  'Foundry',
  'Canteen',
  'Timewheel',
  'Recycler',
];
const scopeNames = ['Standard', 'Left Lane', 'Outer Ring', 'Specialist'];
const machineDescriptions = [
  'Coins pay +4 each.',
  'Gears pay +4 each, +3 for adjacent gears.',
  'Consumes metal and charge for +12 each pair.',
  'Power symbols create extra charge and +3 coins.',
  'Distinct families pay +4 each.',
  'Food sells for +2 per fruit symbol.',
  'Metal sells for +3 per ore symbol.',
  'Adds food and doubles worker/animal output.',
  'Ages seeds/crates and advances their timers.',
  'Exhausted pieces pay +9; open bag slots pay +1.',
];
export const MACHINES: Machine[] = effects.flatMap((effect, e) =>
  Array.from({ length: 4 }, (_, scope) => ({
    id: `${effect}-${scope}`,
    name: `${scopeNames[scope]} ${machineNames[e]}`,
    effect,
    scope,
    description: `${machineDescriptions[e]} ${['All positions.', 'Only left-column pieces; effect doubled.', 'Only outer-ring pieces; effect doubled.', 'Needs three matching-family pieces; effect tripled.'][scope]}`,
  })),
);
export const STARTERS = [
  'Market Cart',
  'Garden Shed',
  'Cog Works',
  'Volt Lab',
  'Menagerie',
  'Night Shift',
];
export const SCENARIOS = [
  {
    name: 'Open shift',
    detail: 'Classic twelve-position factory.',
    capacity: 24,
  },
  {
    name: 'Tight cabinet',
    detail: 'Only sixteen bag spaces. Remove weak parts early.',
    capacity: 16,
  },
  {
    name: 'Gear line',
    detail: 'Horizontal gear neighbors gain +3.',
    capacity: 24,
  },
  {
    name: 'Fruit harvest',
    detail: 'Every fruit produces an extra food.',
    capacity: 24,
  },
  {
    name: 'Power surge',
    detail: 'Charge resets each contract; power producers pay +3.',
    capacity: 24,
  },
  {
    name: 'Tool bench',
    detail: 'Metal consumers pay +5; ore itself pays nothing.',
    capacity: 24,
  },
  {
    name: 'Hungry pantry',
    detail: 'Workers and animals need two food but pay +6.',
    capacity: 24,
  },
  {
    name: 'Ore quota',
    detail: 'Deliver three metal each contract or pay a 15 coin fine.',
    capacity: 24,
  },
  {
    name: 'Mail room',
    detail: 'Crates mature after two appearances.',
    capacity: 24,
  },
  {
    name: 'Lucky row',
    detail: 'Wild pieces copy both horizontal neighbors.',
    capacity: 24,
  },
  {
    name: 'Star gala',
    detail: 'Stars multiply adjacent pieces, but rent is 10% higher.',
    capacity: 24,
  },
  {
    name: 'Mixed portfolio',
    detail: 'Each distinct family adds +3; duplicates cost 1.',
    capacity: 24,
  },
];
export const CONTRACTS = Array.from({ length: 20 }, (_, i) => ({
  tier: i + 1,
  rent: Math.round(28 * Math.pow(1.285, i)),
  shifts: 4,
  order: FAMILIES[(i * 5) % 12],
}));
const symbolsById = new Map(
  SYMBOLS.map((definition) => [definition.id, definition]),
);
const machinesById = new Map(
  MACHINES.map((definition) => [definition.id, definition]),
);
export const symbol = (id: string) => symbolsById.get(id)!;
export const machine = (id: string) => machinesById.get(id)!;
const shuffle = <T>(list: T[], prng: DeterministicPRNG) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = prng.nextInt(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export function starter(
  n = 0,
  seed = 17,
  scenario = 0,
  mode: Factory['mode'] = 'campaign',
): Factory {
  const ids = [
    ['coin-0', 'coin-1', 'fruit-0', 'gear-0', 'power-0', 'crate-0'],
    ['fruit-0', 'fruit-1', 'seed-0', 'worker-0', 'animal-0', 'power-0'],
    ['gear-0', 'gear-1', 'ore-0', 'tool-0', 'power-0', 'coin-0'],
    ['power-0', 'power-1', 'tool-0', 'ore-0', 'gear-0', 'wild-0'],
    ['animal-0', 'animal-1', 'fruit-0', 'fruit-1', 'worker-0', 'power-0'],
    ['crate-0', 'crate-1', 'star-0', 'star-1', 'coin-0', 'wild-0'],
  ][n % 6];
  return {
    version: 3,
    seed: Math.floor(seed) >>> 0,
    rngState: new DeterministicPRNG(seed).getState(),
    mode,
    starter: n % 6,
    scenario: scenario % 12,
    bag: ids.map((id, uid) => ({ uid, id, age: 0, stored: 0 })),
    board: ids.map((_, i) => i),
    machines: [],
    cash: 18,
    contract: 0,
    spins: 0,
    stock: { fruit: 0, power: 0, ore: 0 },
    removals: 3,
    drafts: 1,
    machineCredits: 0,
    rerolls: 0,
    nextUid: 6,
    status: 'active',
    lastPayout: 0,
    destroyed: 0,
    log: ['Choose the first piece for your factory.'],
    paid: [],
  };
}
export function offers(f: Factory) {
  const pool = SYMBOLS.filter((s) => f.contract >= 2 || s.variant < 3);
  // These short-lived offer streams are reconstructed from saved seed/counters.
  // Read-only previews never consume the persistent shift stream (rngState).
  return shuffle(
    pool,
    new DeterministicPRNG(f.seed + f.spins * 97 + f.rerolls * 353),
  ).slice(0, 3);
}
export function machineOffers(f: Factory) {
  return shuffle(
    MACHINES.filter((m) => !f.machines.includes(m.id)),
    new DeterministicPRNG(f.seed + f.contract * 41 + f.rerolls * 71),
  ).slice(0, 3);
}
export function chooseDraft(f: Factory, id: string) {
  if (
    f.status !== 'active' ||
    f.drafts <= 0 ||
    f.bag.length >= SCENARIOS[f.scenario].capacity ||
    !offers(f).some((s) => s.id === id)
  )
    return false;
  f.bag.push({ uid: f.nextUid++, id, age: 0, stored: 0 });
  f.drafts--;
  return true;
}
export function addMachine(f: Factory, id: string, replace = -1) {
  if (
    f.status !== 'active' ||
    f.machineCredits <= 0 ||
    !machineOffers(f).some((m) => m.id === id) ||
    f.machines.includes(id) ||
    (f.machines.length >= 4 && (replace < 0 || replace >= 4))
  )
    return false;
  if (f.machines.length < 4) f.machines.push(id);
  else f.machines[replace] = id;
  f.machineCredits--;
  return true;
}
export function skipDraft(f: Factory) {
  if (f.drafts > 0) f.drafts--;
  else if (f.machineCredits > 0) f.machineCredits--;
  else return false;
  return true;
}
export function reroll(f: Factory) {
  const cost = 4 + f.rerolls * 2;
  if (f.cash < cost || f.drafts + f.machineCredits === 0) return false;
  f.cash -= cost;
  f.rerolls++;
  return true;
}
export function removeSymbol(f: Factory, uid: number) {
  if (
    f.status !== 'active' ||
    f.removals <= 0 ||
    f.bag.length <= 3 ||
    !f.bag.some((p) => p.uid === uid)
  )
    return false;
  f.bag = f.bag.filter((p) => p.uid !== uid);
  f.board = f.board.filter((n) => n !== uid);
  f.removals--;
  return true;
}
function scoped(m: Machine, pieces: Piece[]) {
  return pieces.filter(
    (p, i) =>
      m.scope === 0 ||
      (m.scope === 1 && i % 4 === 0) ||
      (m.scope === 2 && (i % 4 === 0 || i % 4 === 3 || i < 4 || i >= 8)) ||
      (m.scope === 3 &&
        pieces.filter((q) => symbol(q.id).family === symbol(p.id).family)
          .length >= 3),
  );
}
export type ProductionRecord = {
  kind: 'draw' | 'supply' | 'part' | 'machine' | 'charter' | 'order' | 'rent';
  label: string;
  detail: string;
  coins: number;
  slots: number[];
  machineId?: string;
  cue:
    | 'belt'
    | 'stamp'
    | 'coin'
    | 'motor'
    | 'latch'
    | 'tear'
    | 'rent'
    | 'fail'
    | 'switch';
};
export type ShiftReceipt = {
  draw?: { uid: number; id: string }[];
  records: ProductionRecord[];
  values: Record<number, number>;
};
function stockChange(before: Factory['stock'], after: Factory['stock']) {
  return (['fruit', 'power', 'ore'] as const).flatMap((key, index) => {
    const delta = after[key] - before[key];
    return delta
      ? [
          `${delta > 0 ? '+' : ''}${delta} ${['food', 'charge', 'metal'][index]}`,
        ]
      : [];
  });
}
export function payout(f: Factory, records?: ProductionRecord[]) {
  const pieces = f.board
      .map((uid) => f.bag.find((p) => p.uid === uid))
      .filter((p): p is Piece => !!p),
    values = new Map<number, number>(),
    log: string[] = [],
    retire = new Set<number>();
  const count = (family: Family, ps = pieces) =>
    ps.filter((p) => symbol(p.id).family === family).length;
  let extra = 0;
  const priorAge = new Map(pieces.map((p) => [p.uid, p.age]));
  records?.push({
    kind: 'draw',
    label: 'Bag draw',
    detail: pieces.map((p) => symbol(p.id).name).join(' · '),
    coins: 0,
    slots: pieces.map((_, i) => i),
    cue: 'belt',
  });
  // Producers run before consumers, independent of their random reel position.
  for (const p of pieces) {
    const d = symbol(p.id);
    const before = records ? { ...f.stock } : undefined;
    p.age++;
    if (d.family === 'fruit') f.stock.fruit += 1 + (f.scenario === 3 ? 1 : 0);
    if (d.family === 'power') f.stock.power++;
    if (d.family === 'ore') f.stock.ore++;
    if (!before) continue;
    const change = stockChange(before, f.stock);
    if (change.length)
      records?.push({
        kind: 'supply',
        label: d.name,
        detail: change.join(' · '),
        slots: [pieces.indexOf(p)],
        coins: 0,
        cue: 'latch',
      });
  }
  for (const m of f.machines.map(machine)) {
    const ps = scoped(m, pieces),
      mult = m.scope === 0 ? 1 : m.scope === 3 ? 3 : 2;
    const before = records ? { ...f.stock } : undefined;
    if (m.effect === 'canteen') f.stock.fruit += ps.length * mult;
    if (m.effect === 'dyno') f.stock.power += count('power', ps) * mult;
    if (m.effect === 'accelerator')
      for (const p of ps)
        if (['seed', 'crate'].includes(symbol(p.id).family)) p.age += mult;
    if (!before) continue;
    const matured = ps.filter((p) =>
      ['seed', 'crate'].includes(symbol(p.id).family),
    );
    const changes = stockChange(before, f.stock);
    if (m.effect === 'accelerator' && matured.length)
      changes.push(`+${mult} age on ${matured.length} parts`);
    if (changes.length)
      records?.push({
        kind: 'machine',
        label: m.name,
        detail: changes.join(' · '),
        machineId: m.id,
        slots: (m.effect === 'accelerator'
          ? matured
          : m.effect === 'dyno'
            ? ps.filter((p) => symbol(p.id).family === 'power')
            : ps
        ).map((p) => pieces.indexOf(p)),
        coins: 0,
        cue: 'motor',
      });
  }
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i],
      d = symbol(p.id),
      neighbors = pieces.filter((_, j) => adjacent(i, j));
    const before = records ? { ...f.stock } : undefined;
    const priorStore = p.stored;
    let v = d.value;
    let previous = v;
    const calculation = records ? [`Base ${v}`] : null;
    const recordChange = calculation
      ? (reason: string) => {
          if (v !== previous)
            calculation.push(
              `${reason} ${v > previous ? '+' : ''}${v - previous}`,
            );
          previous = v;
        }
      : undefined;
    if (d.family === 'gear')
      v +=
        neighbors.filter((n) => symbol(n.id).family === 'gear').length *
        (f.scenario === 2 ? 6 : 3);
    recordChange?.('gear adjacency');
    if (d.family === 'wild')
      v +=
        f.scenario === 9
          ? pieces
              .filter(
                (_, j) =>
                  Math.floor(j / 4) === Math.floor(i / 4) &&
                  Math.abs(i - j) === 1,
              )
              .reduce((n, q) => n + symbol(q.id).value, 0)
          : symbol(neighbors[0]?.id ?? 'coin-0').value;
    recordChange?.('neighbor copy');
    if (d.family === 'worker' || d.family === 'animal') {
      const cost = f.scenario === 6 ? 2 : 1;
      if (f.stock.fruit >= cost) {
        f.stock.fruit -= cost;
        v += d.family === 'worker' ? 6 : 4;
        if (f.scenario === 6) v += 6;
        if (d.family === 'animal') f.stock.power++;
      } else v = 0;
    }
    recordChange?.(v === 0 ? 'unfed' : 'food');
    if (d.family === 'tool') {
      if (f.stock.ore > 0) {
        f.stock.ore--;
        v += 8 + (f.scenario === 5 ? 5 : 0);
      } else v = 0;
    }
    recordChange?.(v === 0 ? 'missing metal' : 'metal');
    if (d.family === 'seed' && p.age >= 3) {
      p.id = `fruit-${d.variant}`;
      p.age = 0;
      v += 5;
      log.push(`${d.name} ripened.`);
    }
    recordChange?.('ripening');
    if (d.family === 'crate') {
      p.stored += 2 + d.variant;
      if (
        Math.floor(p.age / (f.scenario === 8 ? 2 : 3)) >
        Math.floor((priorAge.get(p.uid) ?? 0) / (f.scenario === 8 ? 2 : 3))
      ) {
        v += p.stored;
        p.stored = 0;
      } else v = 0;
    }
    recordChange?.(p.stored ? 'stored' : 'released');
    if (d.family === 'star') v *= 1 + count('star');
    recordChange?.('stars');
    if (f.scenario === 4 && d.family === 'power') v += 3;
    if (f.scenario === 5 && d.family === 'ore') v = 0;
    recordChange?.('charter');
    if (
      d.variant === 1 &&
      neighbors.some((q) => symbol(q.id).family === d.family)
    )
      v *= 2;
    recordChange?.('matched neighbor');
    if (d.variant === 2 && f.stock.power > 0) {
      f.stock.power--;
      v += 6;
    }
    if (d.variant === 3 && f.spins % 3 === 2) v *= 3;
    if (d.variant === 4) v += Math.min(8, p.age);
    if (d.variant === 5 && p.age >= 3) {
      v += 14;
      retire.add(p.uid);
      log.push(`${d.name} finished its last shift.`);
    }
    recordChange?.(
      ['steady', 'pair', 'charge', 'third shift', 'growth', 'retirement'][
        d.variant
      ],
    );
    if (f.scenario === 10)
      v *= 1 + neighbors.filter((q) => symbol(q.id).family === 'star').length;
    recordChange?.('adjacent stars');
    values.set(p.uid, v);
    if (records && before && calculation) {
      const details = stockChange(before, f.stock);
      if (d.family === 'crate')
        details.push(
          p.stored
            ? `${p.stored} coins stored`
            : `${priorStore + 2 + d.variant} stored coins released`,
        );
      if (p.id !== d.id) details.push(`Ripened into ${symbol(p.id).name}`);
      if (retire.has(p.uid)) details.push('Final shift · retired');
      details.unshift(calculation.join(' · '));
      records.push({
        kind: 'part',
        label: d.name,
        detail: details.join(' · '),
        coins: v,
        slots: [i],
        cue: retire.has(p.uid)
          ? 'tear'
          : d.family === 'crate' && p.stored
            ? 'latch'
            : v
              ? 'coin'
              : 'switch',
      });
    }
  }
  for (const m of f.machines.map(machine)) {
    const ps = scoped(m, pieces),
      mult = m.scope === 0 ? 1 : m.scope === 3 ? 3 : 2;
    const beforeExtra = extra;
    const beforeStock = records ? { ...f.stock } : undefined;
    const beforeCanteen =
      records && m.effect === 'canteen'
        ? [...values.values()].reduce((a, b) => a + b, 0)
        : 0;
    if (m.effect === 'press') extra += count('coin', ps) * 4 * mult;
    if (m.effect === 'belt')
      extra +=
        count('gear', ps) * 4 * mult +
        ps
          .filter((p) => symbol(p.id).family === 'gear')
          .reduce(
            (s, p) =>
              s +
              pieces.filter(
                (q) =>
                  symbol(q.id).family === 'gear' &&
                  adjacent(pieces.indexOf(p), pieces.indexOf(q)),
              ).length *
                3 *
                mult,
            0,
          );
    if (m.effect === 'furnace') {
      const amount = Math.min(f.stock.ore, f.stock.power, ps.length * mult);
      f.stock.ore -= amount;
      f.stock.power -= amount;
      extra += amount * 12;
    }
    if (m.effect === 'dyno') extra += count('power', ps) * 3 * mult;
    if (m.effect === 'sorter')
      extra += new Set(ps.map((p) => symbol(p.id).family)).size * 4 * mult;
    if (m.effect === 'harvester')
      extra += Math.min(f.stock.fruit, count('fruit', ps) * mult) * 2;
    if (m.effect === 'foundry')
      extra += Math.min(f.stock.ore, count('ore', ps) * mult) * 3;
    if (m.effect === 'canteen')
      for (const p of ps)
        if (['worker', 'animal'].includes(symbol(p.id).family))
          values.set(p.uid, (values.get(p.uid) ?? 0) * (1 + mult));
    if (m.effect === 'recycler')
      extra +=
        (pieces.filter((p) => retire.has(p.uid)).length * 9 +
          Math.max(0, SCENARIOS[f.scenario].capacity - f.bag.length)) *
        mult;
    if (!beforeStock) continue;
    const bonus =
      extra -
      beforeExtra +
      (m.effect === 'canteen'
        ? [...values.values()].reduce((a, b) => a + b, 0) - beforeCanteen
        : 0);
    if (bonus) {
      const targeted: Record<string, Family[]> = {
        press: ['coin'],
        belt: ['gear'],
        dyno: ['power'],
        harvester: ['fruit'],
        foundry: ['ore'],
        canteen: ['worker', 'animal'],
      };
      const affected =
        m.effect === 'recycler'
          ? pieces.filter((p) => retire.has(p.uid))
          : m.effect === 'furnace'
            ? []
            : ps.filter(
                (p) =>
                  !targeted[m.effect] ||
                  targeted[m.effect].includes(symbol(p.id).family),
              );
      records?.push({
        kind: 'machine',
        machineId: m.id,
        label: m.name,
        detail: [...stockChange(beforeStock, f.stock), m.description].join(
          ' · ',
        ),
        slots: affected.map((p) => pieces.indexOf(p)),
        coins: bonus,
        cue: 'motor',
      });
    }
  }
  const beforeCharter = extra;
  if (f.scenario === 11)
    extra +=
      new Set(pieces.map((p) => symbol(p.id).family)).size * 3 -
      (pieces.length - new Set(pieces.map((p) => p.id)).size);
  const order = CONTRACTS[Math.min(19, f.contract)].order;
  if (extra !== beforeCharter)
    records?.push({
      kind: 'charter',
      label: SCENARIOS[f.scenario].name,
      detail: SCENARIOS[f.scenario].detail,
      slots: [],
      coins: extra - beforeCharter,
      cue: 'stamp',
    });
  extra += count(order) * 2;
  if (count(order))
    records?.push({
      kind: 'order',
      label: 'Priority order',
      detail: `${count(order)} × ${order} at +2 each`,
      slots: pieces.flatMap((p, i) =>
        symbol(p.id).family === order ? [i] : [],
      ),
      coins: count(order) * 2,
      cue: 'coin',
    });
  const raw = [...values.values()].reduce((a, b) => a + b, 0) + extra;
  const amount = Math.max(0, Math.floor(raw));
  if (amount !== raw)
    records?.push({
      kind: 'charter',
      label: 'Minimum payout',
      detail: 'Shift output is floored at zero.',
      slots: [],
      coins: amount - raw,
      cue: 'stamp',
    });
  f.destroyed += retire.size;
  f.bag = f.bag.filter((p) => !retire.has(p.uid));
  for (const k of ['fruit', 'power', 'ore'] as const)
    f.stock[k] = Math.min(99, Math.max(0, f.stock[k]));
  return { amount, log, values: Object.fromEntries(values) };
}
export function rent(f: Factory) {
  return Math.round(
    CONTRACTS[Math.min(19, f.contract)].rent *
      (f.contract >= 20 ? Math.pow(1.1, f.contract - 19) : 1) *
      (f.scenario === 10 ? 1.1 : 1),
  );
}
export function spin(
  f: Factory,
  prng = new DeterministicPRNG(f.seed),
  receipt?: ShiftReceipt,
) {
  if (f.status !== 'active' || f.drafts > 0 || f.machineCredits > 0)
    return false;
  if (f.rngState !== undefined) prng.setState(f.rngState);
  f.board = shuffle(
    f.bag.map((p) => p.uid),
    prng,
  ).slice(0, 12);
  f.rngState = prng.getState();
  if (receipt)
    receipt.draw = f.board.map((uid) => {
      const p = f.bag.find((piece) => piece.uid === uid)!;
      return { uid, id: p.id };
    });
  const result = payout(f, receipt?.records);
  if (receipt) receipt.values = result.values;
  f.lastPayout = result.amount;
  f.cash += result.amount;
  f.spins++;
  f.log = [`Shift ${f.spins}: +${result.amount} coins.`, ...result.log].slice(
    0,
    6,
  );
  if (f.spins % 4 === 0) {
    let due = rent(f);
    if (f.scenario === 7) {
      if (f.stock.ore >= 3) f.stock.ore -= 3;
      else {
        due += 15;
        f.log.unshift('Ore quota missed: +15 fee.');
      }
    }
    f.cash -= due;
    receipt?.records.push({
      kind: 'rent',
      label: f.cash < 0 ? 'Rent shortfall' : 'Rent paid',
      detail: `Contract ${f.contract + 1} · ${due} due${due > rent(f) ? ' including 15 ore-quota fee' : ''} · ${f.cash < 0 ? -f.cash + ' short' : f.cash + ' cash left'}`,
      coins: -due,
      slots: [],
      cue: f.cash < 0 ? 'fail' : 'rent',
    });
    if (f.cash < 0) {
      f.status = 'lost';
      f.log.unshift(`Contract ${f.contract + 1} short by ${-f.cash}.`);
      return true;
    }
    f.paid.push(due);
    f.contract++;
    f.removals = Math.min(12, f.removals + 1);
    f.machineCredits = 1;
    if (f.scenario === 4) f.stock.power = 0;
    f.log.unshift(`Contract ${f.contract} paid: ${due}.`);
    if (f.contract === 20 && f.mode !== 'endless') {
      f.status = 'won';
      f.machineCredits = 0;
      return true;
    }
  }
  f.drafts = 1;
  return true;
}
export function continueEndless(f: Factory) {
  if (f.status !== 'won') return false;
  f.status = 'active';
  f.mode = 'endless';
  f.drafts = 1;
  f.machineCredits = 1;
  return true;
}
export function validFactory(v: unknown): v is Factory {
  if (!v || typeof v !== 'object') return false;
  const f = v as Factory;
  return (
    f.version === 3 &&
    ['campaign', 'daily', 'endless'].includes(f.mode) &&
    Number.isInteger(f.seed) &&
    (f.rngState === undefined ||
      (Number.isInteger(f.rngState) &&
        f.rngState >= 0 &&
        f.rngState <= 0xffffffff)) &&
    Number.isInteger(f.starter) &&
    f.starter >= 0 &&
    f.starter < 6 &&
    Number.isInteger(f.scenario) &&
    f.scenario >= 0 &&
    f.scenario < 12 &&
    Array.isArray(f.bag) &&
    f.bag.length <= 24 &&
    f.bag.every(
      (p) =>
        Number.isInteger(p.uid) &&
        SYMBOLS.some((s) => s.id === p.id) &&
        Number.isInteger(p.age) &&
        p.age >= 0 &&
        Number.isFinite(p.stored) &&
        p.stored >= 0,
    ) &&
    new Set(f.bag.map((p) => p.uid)).size === f.bag.length &&
    Array.isArray(f.board) &&
    f.board.length <= 12 &&
    f.board.every(Number.isInteger) &&
    Array.isArray(f.machines) &&
    f.machines.length <= 4 &&
    f.machines.every((id) => MACHINES.some((m) => m.id === id)) &&
    new Set(f.machines).size === f.machines.length &&
    Number.isFinite(f.cash) &&
    Math.abs(f.cash) < 1e12 &&
    [
      'contract',
      'spins',
      'removals',
      'drafts',
      'machineCredits',
      'rerolls',
      'nextUid',
      'lastPayout',
      'destroyed',
    ].every(
      (k) =>
        Number.isInteger(f[k as keyof Factory]) &&
        Number(f[k as keyof Factory]) >= 0,
    ) &&
    f.drafts <= 1 &&
    f.machineCredits <= 1 &&
    !!f.stock &&
    Object.values(f.stock).every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 99,
    ) &&
    ['active', 'won', 'lost'].includes(f.status) &&
    Array.isArray(f.log) &&
    f.log.every((s) => typeof s === 'string') &&
    Array.isArray(f.paid) &&
    f.paid.every((n) => Number.isFinite(n) && n >= 0)
  );
}
