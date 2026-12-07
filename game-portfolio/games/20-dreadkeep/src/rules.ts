import { DeterministicPRNG } from '@nullbound/core';
import {
  TOOLS,
  TOOL,
  HERO,
  STAGES,
  EQUIPMENT,
  POWERS,
  stageFor,
  type Stage,
  type Surface,
  type Damage,
} from './content';
export type Mode = 'campaign' | 'daily' | 'endless' | 'rogue';
export type Hero = {
  uid: number;
  kind: string;
  floor: number;
  x: number;
  hp: number;
  max: number;
  armor: number;
  clock: number;
  burn: number;
  poison: number;
  slow: number;
  root: number;
  reverse: number;
  vulnerable: number;
  wet: boolean;
  revealed: number;
  grounded: number;
  carrier: boolean;
  shield: boolean;
};
export type Fixture = {
  uid: number;
  id: string;
  floor: number;
  x: number;
  level: number;
  hp: number;
  max: number;
  cool: number;
  jam: number;
  boost: number;
  souls: number;
  temporary: number;
};
export type Flash = {
  x: number;
  floor: number;
  color: string;
  age: number;
  kind: 'hit' | 'cast' | 'coin' | 'jam';
};
export type Run = {
  version: 1;
  mode: Mode;
  seed: number;
  round: number;
  stage: Stage;
  phase: 'build' | 'wave' | 'won' | 'lost' | 'draft';
  time: number;
  wave: number;
  spawn: number;
  spawnClock: number;
  fear: number;
  fixtures: Fixture[];
  heroes: Hero[];
  next: number;
  manual: Record<string, number>;
  ranks: Record<string, number>;
  branches: Record<string, 0 | 1>;
  loadout: string[];
  equipment: string[];
  powers: string[];
  captive: 'safe' | 'carried' | 'escaped';
  recoveries: number;
  crown: boolean;
  stats: {
    kills: number;
    manual: number;
    spent: number;
    sells: number;
    burns: number;
    poisons: number;
    elements: Damage[];
  };
  flashes: Flash[];
  log: string[];
  rewarded: boolean;
  draft: string[];
  combo?: number;
  comboClock?: number;
  maxCombo?: number;
};
export type Career = {
  version: 1;
  coins: number;
  earned: number;
  unlocked: number;
  medals: number[];
  crowns: boolean[];
  ranks: Record<string, number>;
  branches: Record<string, 0 | 1>;
  owned: string[];
  equipment: string[];
  loadout: string[];
  achievements: string[];
  stats: {
    wins: number;
    kills: number;
    manual: number;
    recoveries: number;
    sells: number;
    burns: number;
    poisons: number;
    endless: number;
    rogue: number;
    daily: number;
    seconds: number;
  };
};
export const DEFAULT_LOADOUT = ['teeth', 'scythe', 'acid', 'frost', 'duelist', 'meteor'];
export const freshCareer = (): Career => ({
  version: 1,
  coins: 0,
  earned: 0,
  unlocked: 0,
  medals: Array(90).fill(0),
  crowns: Array(90).fill(false),
  ranks: {},
  branches: {},
  owned: [],
  equipment: [],
  loadout: [...DEFAULT_LOADOUT],
  achievements: [],
  stats: {
    wins: 0,
    kills: 0,
    manual: 0,
    recoveries: 0,
    sells: 0,
    burns: 0,
    poisons: 0,
    endless: 0,
    rogue: 0,
    daily: 0,
    seconds: 0,
  },
});
export function available(c: Career) {
  return TOOLS.filter((t) => t.unlock <= c.unlocked);
}
export function upgradeCost(c: Career, id: string) {
  return 25 + (c.ranks[id] ?? 0) * 20;
}
export function buyRank(c: Career, id: string) {
  const t = TOOL[id],
    n = c.ranks[id] ?? 0,
    cost = upgradeCost(c, id);
  if (!t || t.unlock > c.unlocked || n >= 4 || c.coins < cost) return false;
  c.coins -= cost;
  c.ranks[id] = n + 1;
  achieve(c);
  return true;
}
export function specialize(c: Career, id: string, branch: 0 | 1) {
  if (!TOOL[id] || c.ranks[id] !== 4 || c.coins < 80 || c.branches[id] !== undefined) return false;
  c.coins -= 80;
  c.branches[id] = branch;
  achieve(c);
  return true;
}
export function buyEquipment(c: Career, id: string) {
  const e = EQUIPMENT.find((e) => e.id === id);
  if (!e || e.unlock > c.unlocked || c.owned.includes(id) || c.coins < e.cost) return false;
  c.coins -= e.cost;
  c.owned.push(id);
  achieve(c);
  return true;
}
export function toggleEquipment(c: Career, id: string) {
  if (!c.owned.includes(id)) return false;
  if (c.equipment.includes(id)) c.equipment = c.equipment.filter((x) => x !== id);
  else if (c.equipment.length < 3) c.equipment.push(id);
  else return false;
  achieve(c);
  return true;
}
export function toggleLoadout(c: Career, id: string) {
  if (!TOOL[id] || TOOL[id].unlock > c.unlocked) return false;
  if (c.loadout.includes(id)) {
    if (c.loadout.length === 1) return false;
    c.loadout = c.loadout.filter((x) => x !== id);
  } else if (c.loadout.length < 8) c.loadout.push(id);
  else return false;
  return true;
}
export function createRun(c: Career, stageId = 0, mode: Mode = 'campaign', seed = 0): Run {
  const stage =
    mode === 'campaign'
      ? structuredClone(STAGES[Math.max(0, Math.min(89, stageId))])
      : stageFor(
          mode === 'daily' ? 30 + (seed % 45) : 0,
          seed,
          mode === 'rogue' ? 'rogue' : mode === 'endless' ? 'endless' : 'daily',
        );
  const loadout =
    mode === 'daily'
      ? ['chain', 'acid', 'scythe', 'frost', 'hexmoth', 'duelist', 'meteor', 'nova']
      : c.loadout.slice();
  return {
    version: 1,
    mode,
    seed,
    round: 0,
    stage,
    phase: 'build',
    time: 0,
    wave: 0,
    spawn: 0,
    spawnClock: 0,
    fear: stage.budget + (mode !== 'daily' && c.equipment.includes('ledger') ? 45 : 0),
    fixtures: [],
    heroes: [],
    next: 1,
    manual: {},
    ranks: mode === 'daily' ? Object.fromEntries(loadout.map((x) => [x, 4])) : { ...c.ranks },
    branches:
      mode === 'daily'
        ? Object.fromEntries(loadout.map((x) => [x, 0 as const]))
        : { ...c.branches },
    loadout,
    equipment: mode === 'daily' ? [] : [...c.equipment],
    powers: [],
    captive: 'safe',
    recoveries: 0,
    crown: true,
    stats: { kills: 0, manual: 0, spent: 0, sells: 0, burns: 0, poisons: 0, elements: [] },
    flashes: [],
    log: ['Scout the party. Stack compatible surfaces; leave fear for manual devices.'],
    rewarded: false,
    draft: [],
    combo: 0,
    comboClock: 0,
    maxCombo: 0,
  };
}
const equip = (g: Run, id: string) => g.equipment.includes(id),
  power = (g: Run, id: string) => g.powers.includes(id),
  branch = (g: Run, id: string, n: 0 | 1) => g.branches[id] === n;
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
function log(g: Run, s: string) {
  g.log.unshift(s);
  g.log.length = Math.min(5, g.log.length);
}
function flash(g: Run, x: number, floor: number, color: string, kind: Flash['kind'] = 'hit') {
  if (g.flashes.length < 80) g.flashes.push({ x, floor, color, age: 0, kind });
}
export function buildCost(g: Run, id: string) {
  return Math.ceil(
    (TOOL[id]?.cost ?? 9999) *
      (power(g, 'thrift') ? 0.8 : 1) *
      (g.stage.modifier === 'Costly construction' ? 1.2 : 1),
  );
}
export function canPlace(g: Run, id: string, floor: number, x: number): string {
  const t = TOOL[id];
  if (!t || !g.loadout.includes(id) || t.surface === 'manual')
    return 'Choose an equipped fixture or creature.';
  if (!['build', 'wave'].includes(g.phase)) return 'This siege is finished.';
  if (
    !Number.isInteger(floor) ||
    !Number.isInteger(x) ||
    floor < 0 ||
    floor >= g.stage.floors ||
    x < 0 ||
    x > 5
  )
    return 'Choose a castle cell.';
  if (t.surface === 'wall' && x !== 0 && x !== 5) return 'Wall tools need a left or right edge.';
  if (g.stage.blocked.some((b) => b.floor === floor && b.x === x))
    return 'Broken masonry cannot hold a device.';
  if (
    t.surface === 'minion' &&
    g.fixtures.filter((f) => f.floor === floor && TOOL[f.id].surface === 'minion').length >= 3
  )
    return 'Only three creatures fit on a floor.';
  if (
    t.surface !== 'minion' &&
    g.fixtures.some((f) => f.floor === floor && f.x === x && TOOL[f.id].surface === t.surface)
  )
    return `That ${t.surface} already has a device. Inspect it to recycle.`;
  if (g.fixtures.length >= 70) return 'The keep is at its defense limit.';
  if (g.fear < buildCost(g, id)) return 'More fear is needed.';
  return '';
}
export function place(g: Run, id: string, floor: number, x: number) {
  if (canPlace(g, id, floor, x)) return false;
  const t = TOOL[id],
    cost = buildCost(g, id);
  g.fear -= cost;
  g.stats.spent += cost;
  let hp = t.surface === 'minion' ? 100 + (g.ranks[id] ?? 0) * 18 : 150;
  if (id === 'warden') hp *= branch(g, id, 0) ? 3 : 2;
  if ((id === 'charger' && branch(g, id, 1)) || (id === 'duelist' && branch(g, id, 1))) hp *= 1.6;
  if (equip(g, 'chain')) hp *= 1.25;
  if (power(g, 'pack')) hp *= 1.5;
  g.fixtures.push({
    uid: g.next++,
    id,
    floor,
    x,
    level: 1,
    hp,
    max: hp,
    cool: 0.15,
    jam: 0,
    boost: 0,
    souls: 0,
    temporary: 0,
  });
  flash(g, x, floor, t.color, 'cast');
  const surfaces = new Set(
    g.fixtures
      .filter((f) => f.floor === floor && Math.round(f.x) === x)
      .map((f) => TOOL[f.id].surface),
  );
  if (surfaces.size >= 2) {
    flash(g, x, floor, '#a855f7', 'cast');
    log(g, `Killbox synergy (${surfaces.size}×) armed on Floor ${floor + 1}.`);
  }
  return true;
}
export function improve(g: Run, uid: number) {
  const f = g.fixtures.find((f) => f.uid === uid);
  if (!f || f.level >= 3 || !['build', 'wave'].includes(g.phase)) return false;
  const cost = Math.ceil(buildCost(g, f.id) * (0.65 + 0.25 * f.level));
  if (g.fear < cost) return false;
  g.fear -= cost;
  g.stats.spent += cost;
  f.level++;
  f.max *= 1.25;
  f.hp = Math.min(f.max, f.hp + f.max * 0.3);
  return true;
}
export function recycle(g: Run, uid: number) {
  const f = g.fixtures.find((f) => f.uid === uid);
  if (!f || !['build', 'wave'].includes(g.phase)) return false;
  g.fear += Math.floor(
    buildCost(g, f.id) * (power(g, 'recycle') ? 1 : equip(g, 'wrench') ? 0.8 : 0.55),
  );
  g.fixtures = g.fixtures.filter((t) => t.uid !== uid);
  g.stats.sells++;
  return true;
}
export function release(g: Run) {
  if (g.phase !== 'build') return false;
  g.phase = 'wave';
  g.spawn = 0;
  g.spawnClock = 0.25;
  log(g, `Rescue party ${g.wave + 1} is at the gate.`);
  return true;
}
function direction(g: Run, h: Hero) {
  return (g.stage.ladder[h.floor] === 5 ? 1 : -1) * (h.carrier ? -1 : 1);
}
function statPower(g: Run, id: string, level = 1) {
  return (1 + (g.ranks[id] ?? 0) * 0.15 + (level - 1) * 0.25) * (power(g, 'blood') ? 1.2 : 1);
}
function duration(g: Run, kind: 'burn' | 'poison' | 'slow' | 'root', n: number) {
  return (
    n *
    ((kind === 'burn' && equip(g, 'coal')) ||
    (kind === 'poison' && equip(g, 'bile')) ||
    (kind === 'slow' && equip(g, 'rime'))
      ? 1.35
      : 1) *
    ((kind === 'slow' || kind === 'root') && power(g, 'cold') ? 1.5 : 1) *
    (kind === 'root' && g.stage.biome === 2 ? 0.75 : 1) *
    (kind === 'slow' && g.stage.biome === 3 ? 1.3 : 1)
  );
}
function status(g: Run, h: Hero, kind: 'burn' | 'poison' | 'slow' | 'root', n: number) {
  if (kind === 'burn' && h.burn <= 0) g.stats.burns++;
  if (kind === 'poison' && h.poison <= 0) g.stats.poisons++;
  if ((kind === 'root' || kind === 'slow') && HERO[h.kind].resist === 'frost') n *= 0.35;
  h[kind] = Math.max(h[kind], duration(g, kind, n));
}
function damage(g: Run, h: Hero, amount: number, element: Damage, ignore = 0) {
  if (h.hp <= 0 || amount <= 0) return;
  let v = amount;
  if (element === 'physical') {
    v = Math.max(1, v - h.armor * (1 - ignore));
    if (equip(g, 'anvil')) v *= 1.12;
  }
  if (element === 'arcane' && equip(g, 'lens')) v *= 1.15;
  if (element === 'shock' && equip(g, 'battery')) v *= 1.15;
  if (HERO[h.kind].resist === element) v *= 0.28;
  if (h.shield) v *= 0.55;
  if (h.vulnerable > 0) v *= 1.4;
  if (h.wet && element === 'shock') v *= 1.5;
  if (h.slow > 0 && element === 'fire') v *= 1.3;
  h.hp -= v;
  if (!g.stats.elements.includes(element)) g.stats.elements.push(element);
  flash(
    g,
    h.x,
    h.floor,
    element === 'fire'
      ? '#ffad4f'
      : element === 'acid'
        ? '#c0ed61'
        : element === 'frost'
          ? '#96efff'
          : element === 'shock'
            ? '#ecff76'
            : '#fff2d9',
  );
}
function push(g: Run, h: Hero, distance: number) {
  if (HERO[h.kind].boss) return;
  h.x = clamp(h.x - direction(g, h) * distance * (equip(g, 'boots') ? 1.25 : 1), -0.1, 5.1);
}
function drop(g: Run, h: Hero, floors: number) {
  if (HERO[h.kind].boss) return;
  h.floor = Math.max(0, h.floor - floors);
  h.x = g.stage.ladder[h.floor] === 5 ? 0 : 5;
  h.root = Math.max(h.root, 0.4);
}
function recover(g: Run, h: Hero) {
  if (!h.carrier) return;
  h.carrier = false;
  if (g.recoveries >= 1) {
    g.captive = 'escaped';
    g.phase = 'lost';
    log(g, 'The second rescue broke the binding. The captive escaped.');
    return;
  }
  g.recoveries++;
  g.captive = 'safe';
  g.fear += equip(g, 'heart') ? 80 : 20;
  log(g, 'Captive recovered. One binding remains; the crown is gone.');
}
function targets(g: Run, f: Fixture) {
  const t = TOOL[f.id],
    range =
      t.range *
      (power(g, 'reach') ? 1.35 : 1) *
      (f.id === 'scythe' && branch(g, f.id, 0) ? 1.5 : 1) *
      (f.id === 'bombimp' && branch(g, f.id, 0) ? 2 : 1);
  return g.heroes
    .filter(
      (h) =>
        h.hp > 0 &&
        h.floor === f.floor &&
        Math.abs(h.x - f.x) <= range &&
        (!(HERO[h.kind].hidden && h.revealed <= 0) || ['web', 'hexmoth', 'prism'].includes(f.id)) &&
        (!(HERO[h.kind].flying && h.grounded <= 0) ||
          t.surface !== 'floor' ||
          (f.id === 'spring' && branch(g, f.id, 1))),
    )
    .sort(
      (a, b) =>
        (b.carrier ? 100 : 0) +
        b.floor * 10 +
        b.x * direction(g, b) -
        ((a.carrier ? 100 : 0) + a.floor * 10 + a.x * direction(g, a)),
    );
}
function attack(g: Run, f: Fixture, hs: Hero[]) {
  const t = TOOL[f.id],
    id = f.id,
    a = hs[0],
    p = statPower(g, id, f.level) * (t.surface === 'minion' && equip(g, 'fang') ? 1.15 : 1),
    hit = (h: Hero, n = t.damage, ignore = 0) => damage(g, h, n * p, t.element, ignore),
    b0 = branch(g, id, 0),
    b1 = branch(g, id, 1);
  let fired = true;
  switch (id) {
    case 'teeth':
      if (a) {
        hit(a);
        if (b0) status(g, a, 'poison', 4);
        if (b1 && a.hp <= 0) g.fear += 8;
      } else fired = false;
      break;
    case 'scythe':
      for (const h of hs) hit(h, t.damage * (b1 && h.hp < h.max / 3 ? 2 : 1));
      fired = !!a;
      break;
    case 'acid':
      if (a) {
        hit(a);
        a.armor = Math.max(0, a.armor - (b0 ? 99 : 4));
        status(g, a, 'poison', b1 ? 10 : 5);
      } else fired = false;
      break;
    case 'frost':
      for (const h of hs) {
        hit(h);
        status(g, h, 'slow', 3);
        if (b0) status(g, h, 'root', 0.6);
        if (b1) h.vulnerable = 3;
      }
      fired = !!a;
      break;
    case 'ember':
      for (const h of hs) {
        hit(h, t.damage * (h.poison > 0 ? 2 : 1));
        status(g, h, 'burn', b0 ? 6 : 4);
        if (b1 && HERO[h.kind].resist === 'fire') damage(g, h, 9 * p, 'arcane');
      }
      fired = !!a;
      break;
    case 'chain':
      for (const h of hs.slice(0, b0 ? 6 : 3)) hit(h, t.damage * (b1 && h === a ? 2 : 1));
      fired = !!a;
      break;
    case 'magnet': {
      const target = hs.slice().sort((a, b) => b.armor - a.armor)[0];
      if (target) {
        g.fear += Math.min(15, target.armor) * (b0 ? 2 : 1);
        target.armor = 0;
        target.shield = false;
        if (b1) target.grounded = 6;
        hit(target);
      } else fired = false;
      break;
    }
    case 'web':
      for (const h of hs.slice(0, b1 ? 2 : 1)) {
        hit(h);
        h.revealed = 12;
        status(g, h, 'root', b0 ? 2.8 : 1.6);
      }
      fired = !!a;
      break;
    case 'rock':
      if (a) {
        for (const h of b0 ? hs : [a]) hit(h, t.damage, 0.65);
        if (b1 && a.hp <= 0) f.cool = -2;
      } else fired = false;
      break;
    case 'arrow':
      for (const h of hs) hit(h, t.damage * (b1 ? 0.8 : 1), b0 ? 0.5 : 0);
      fired = !!a;
      break;
    case 'lure':
      for (const h of hs.slice(0, 2)) {
        if (!HERO[h.kind].boss) h.reverse = b0 ? 4.5 : 2.5;
        if (b1) h.vulnerable = 5;
      }
      fired = !!a;
      break;
    case 'trapdoor':
      if (a) {
        hit(a, t.damage + (b1 ? 25 : 0));
        drop(g, a, b0 ? 2 : 1);
      } else fired = false;
      break;
    case 'spring':
      if (a) {
        hit(a);
        push(g, a, b0 ? 2.6 : 1.5);
      } else fired = false;
      break;
    case 'fan':
      for (const h of hs) {
        hit(h);
        push(g, h, (b0 ? 1.1 : 0.65) * (HERO[h.kind].flying ? 2 : 1));
        if (b1) status(g, h, 'poison', 3);
      }
      fired = !!a;
      break;
    case 'tar':
      for (const h of hs) {
        hit(h);
        status(g, h, 'slow', b0 ? 5 : 3);
        status(g, h, 'poison', b1 ? 3 : 1.5);
        if (b1 && h.burn > 0) damage(g, h, 15 * p, 'fire');
      }
      fired = !!a;
      break;
    case 'prism':
      for (const h of hs.slice(0, b0 ? 2 : 1)) {
        hit(h);
        h.clock = -3;
        h.revealed = b1 ? 8 : 4;
        status(g, h, 'root', b1 ? 1 : 0.25);
      }
      fired = !!a;
      break;
    case 'cage':
      for (const h of hs.slice(0, b1 ? 2 : 1)) {
        hit(h, t.damage + (b0 ? 18 : 0));
        status(g, h, 'root', 3);
      }
      fired = !!a;
      break;
    case 'alarm': {
      const fs = g.fixtures.filter(
        (q) => q.uid !== f.uid && q.floor === f.floor && Math.abs(q.x - f.x) <= 2,
      );
      for (const q of fs) {
        q.boost = b0 ? 7 : 4;
        q.jam = 0;
        if (b1 && TOOL[q.id].surface === 'minion') q.hp = Math.min(q.max, q.hp + 15 * p);
      }
      fired = fs.length > 0 && g.heroes.some((h) => h.floor === f.floor);
      break;
    }
    case 'extractor':
      if (a) {
        g.fear += Math.min(4, hs.length) * (b0 ? 9 : 5) * p;
        if (b1) for (const h of hs) h.reverse = 1;
      } else fired = false;
      break;
    case 'crusher':
      for (const h of hs) {
        h.shield = false;
        hit(h, t.damage, b0 ? 1 : 0.7);
      }
      fired = !!a;
      break;
    case 'duelist':
      if (a) {
        hit(a, t.damage * (b1 ? 1.3 : 1));
        if (b0) damage(g, a, 4 * p, 'physical');
      } else fired = false;
      break;
    case 'charger':
      if (a) {
        hit(a, t.damage * (b0 ? 1.3 : 1));
        push(g, a, b0 ? 0.7 : 0.4);
      } else fired = false;
      break;
    case 'hexmoth':
      for (const h of hs.slice(0, b0 ? 2 : 1)) {
        h.revealed = 8;
        hit(h);
        if (b1) h.vulnerable = 4;
      }
      fired = !!a;
      break;
    case 'ooze':
      if (a) {
        hit(a);
        a.armor = Math.max(0, a.armor - 2);
        status(g, a, 'poison', b0 ? 10 : 5);
        if (b1) status(g, a, 'slow', 3);
      } else fired = false;
      break;
    case 'bombimp':
      for (const h of hs.filter((h) => !a || Math.abs(h.x - a.x) < (b0 ? 2 : 1))) hit(h);
      fired = !!a;
      break;
    case 'medic': {
      const allies = g.fixtures.filter(
        (q) => q.floor === f.floor && TOOL[q.id].surface === 'minion' && q.hp < q.max,
      );
      for (const q of allies) {
        q.hp = Math.min(q.max, q.hp + (b0 ? 28 : 16) * p);
        if (b1) q.boost = 3;
      }
      fired = allies.length > 0;
      break;
    }
    case 'warden':
      if (a) {
        hit(a);
        if (b1) {
          a.root = 0.5;
          a.clock = 0;
        }
      } else fired = false;
      break;
    case 'necromancer':
      if (a) hit(a);
      if (
        f.souls >= 3 &&
        g.fixtures.filter((q) => q.floor === f.floor && TOOL[q.id].surface === 'minion').length < 3
      ) {
        f.souls -= 3;
        g.fixtures.push({
          uid: g.next++,
          id: 'duelist',
          floor: f.floor,
          x: f.x,
          level: f.level,
          hp: 70,
          max: 70,
          cool: 0,
          jam: 0,
          boost: 0,
          souls: 0,
          temporary: b0 ? 30 : 18,
        });
        if (b1) g.fear += 20;
      }
      fired = !!a;
      break;
    default:
      fired = false;
  }
  if (fired) {
    f.cool +=
      t.cooldown *
      (power(g, 'hurry') ? 0.8 : 1) *
      (id === 'arrow' && b1 ? 0.65 : 1) *
      (id === 'crusher' && b1 ? 0.7 : 1) *
      (id === 'bombimp' && b1 ? 0.65 : 1);
    flash(g, f.x, f.floor, t.color, 'cast');
  }
}
export function cast(g: Run, id: string, floor: number) {
  const t = TOOL[id];
  if (
    !t ||
    t.surface !== 'manual' ||
    !g.loadout.includes(id) ||
    g.phase !== 'wave' ||
    floor < 0 ||
    floor >= g.stage.floors ||
    (g.manual[id] ?? 0) > 0 ||
    g.fear < buildCost(g, id)
  )
    return false;
  const hs = g.heroes.filter((h) => h.hp > 0 && h.floor === floor),
    p = statPower(g, id),
    b0 = branch(g, id, 0),
    b1 = branch(g, id, 1);
  if (!hs.length && id !== 'frenzy') return false;
  g.fear -= buildCost(g, id);
  g.manual[id] = t.cooldown * (equip(g, 'clock') ? 0.85 : 1) * (power(g, 'hurry') ? 0.8 : 1);
  const hit = (h: Hero, n = t.damage, ignore = 0) => {
    damage(g, h, n * p, t.element, ignore);
    g.stats.manual++;
  };
  switch (id) {
    case 'meteor':
      for (const h of hs.slice(0, b0 ? 99 : 3)) {
        hit(h);
        if (b1) status(g, h, 'burn', 8);
      }
      break;
    case 'nova':
      for (const h of hs) {
        hit(h);
        status(g, h, 'root', b0 ? 5 : 3);
        status(g, h, 'slow', 5);
        if (b1) h.vulnerable = 6;
      }
      break;
    case 'lightning':
      for (const h of g.heroes
        .filter((h) => h.floor === floor || h.floor === floor + 1)
        .slice(0, b0 ? 9 : 5)) {
        hit(h);
        if (b1) status(g, h, 'root', 1.5);
      }
      break;
    case 'boulder':
      for (const h of g.heroes.filter((h) => h.floor === floor || (b1 && h.floor === floor - 1))) {
        if (HERO[h.kind].flying && h.grounded <= 0) continue;
        hit(h, t.damage, b0 ? 1 : 0);
        push(g, h, 1.4);
      }
      break;
    case 'vortex':
      for (const h of hs) {
        hit(h, t.damage + (b1 ? 20 : 0));
        if (!HERO[h.kind].boss) h.x = g.stage.ladder[floor] === 5 ? 1 : 4;
        if (b0) status(g, h, 'root', 2);
      }
      break;
    case 'rewind': {
      const h = hs
        .filter((h) => !HERO[h.kind].boss)
        .sort(
          (a, b) =>
            Number(b.carrier) - Number(a.carrier) || b.x * direction(g, b) - a.x * direction(g, a),
        )[0];
      if (h) {
        drop(g, h, b0 ? 99 : 2);
        if (b1) h.reverse = 3;
        g.stats.manual++;
      }
      break;
    }
    case 'frenzy':
      for (const f of g.fixtures.filter((f) => f.floor === floor)) {
        f.boost = b0 ? 12 : 7;
        if (b1) f.hp = Math.min(f.max, f.hp + 40);
      }
      g.stats.manual++;
      break;
    case 'panic':
      for (const h of hs) {
        hit(h);
        h.reverse = 3;
        if (h.carrier) {
          recover(g, h);
          if (b0) status(g, h, 'root', 3);
          if (b1) g.fear += 45;
        }
      }
      break;
  }
  flash(g, 2.5, floor, t.color, 'cast');
  log(g, `${t.name} unleashed on floor ${floor + 1}.`);
  return true;
}
function spawn(g: Run, kind: string) {
  const k = HERO[kind],
    entry = g.spawn % 3 === 1 ? g.stage.entry : 0;
  const hp = k.hp * g.stage.scale * (g.mode === 'endless' ? 1 + g.round * 0.12 : 1);
  g.heroes.push({
    uid: g.next++,
    kind,
    floor: entry,
    x: g.stage.ladder[entry] === 5 ? -0.3 : 5.3,
    hp,
    max: hp,
    armor: k.armor + (g.stage.modifier === 'Armored procession' ? 4 : 0),
    clock: 0,
    burn: 0,
    poison: 0,
    slow: 0,
    root: 0,
    reverse: 0,
    vulnerable: 0,
    wet: g.stage.biome === 2 || power(g, 'storm'),
    revealed: 0,
    grounded: 0,
    carrier: false,
    shield: !!k.shield,
  });
}
function dead(g: Run) {
  const fallen = g.heroes.filter((h) => h.hp <= 0);
  for (const h of fallen) {
    g.stats.kills++;
    g.combo = Math.min(8, (g.combo ?? 0) + 1);
    g.comboClock = 4;
    g.maxCombo = Math.max(g.maxCombo ?? 0, g.combo);
    g.fear += 7 + (equip(g, 'purse') ? 2 : 0) + (g.combo > 1 ? Math.min(8, g.combo) : 0);
    recover(g, h);
    for (const f of g.fixtures) if (f.floor === h.floor && f.id === 'necromancer') f.souls++;
    if (power(g, 'revenge'))
      for (const other of g.heroes)
        if (other.hp > 0 && other.floor === h.floor && Math.abs(other.x - h.x) < 1)
          damage(g, other, 12, 'arcane');
    if (HERO[h.kind].split && g.heroes.length < 90)
      for (let i = 0; i < 2; i++) {
        spawn(g, 'runner');
        const child = g.heroes[g.heroes.length - 1];
        child.floor = h.floor;
        child.x = clamp(h.x + i * 0.3, 0, 5);
        child.hp = child.max *= 0.6;
      }
    flash(g, h.x, h.floor, '#a855f7', 'coin');
  }
  g.heroes = g.heroes.filter((h) => h.hp > 0);
  g.fixtures = g.fixtures.filter((f) => f.hp > 0);
}
export function step(g: Run, dt = 0.1) {
  if (g.phase !== 'wave') return;
  dt = clamp(dt, 0, 0.2);
  g.time += dt;
  if ((g.comboClock ?? 0) > 0) {
    g.comboClock = Math.max(0, (g.comboClock ?? 0) - dt);
    if (g.comboClock <= 0) g.combo = 0;
  }
  g.fear = Math.min(
    9999,
    g.fear + dt * 3 * (equip(g, 'mask') ? 1.2 : 1) * (power(g, 'scream') ? 1.4 : 1),
  );
  g.flashes = g.flashes.filter((f) => (f.age += dt) < 0.6);
  for (const id of Object.keys(g.manual)) g.manual[id] = Math.max(0, g.manual[id] - dt);
  g.spawnClock = Math.max(0, g.spawnClock - dt);
  const wave = g.stage.waves[g.wave];
  if (g.spawn < wave.length && g.spawnClock <= 0 && g.heroes.length < 90) {
    spawn(g, wave[g.spawn++]);
    g.spawnClock += g.stage.interval * (g.stage.modifier === 'Rapid party' ? 0.65 : 1);
  }
  for (const h of g.heroes) {
    const k = HERO[h.kind];
    for (const s of [
      'burn',
      'poison',
      'slow',
      'root',
      'reverse',
      'vulnerable',
      'revealed',
      'grounded',
    ] as const)
      h[s] = Math.max(0, h[s] - dt);
    if (h.burn > 0) damage(g, h, dt * 4 * (g.stage.biome === 1 ? 1.3 : 1), 'fire');
    if (h.poison > 0) damage(g, h, dt * 3, 'acid');
    if (equip(g, 'eye') && g.fixtures.some((f) => f.floor === h.floor && Math.abs(f.x - h.x) < 2))
      h.revealed = 2;
    if (h.hp <= 0) continue;
    h.clock = Math.min(6, h.clock + dt);
    if (k.healer && h.clock >= 4) {
      const wounded = g.heroes
        .filter(
          (a) => a.uid !== h.uid && a.floor === h.floor && Math.abs(a.x - h.x) < 2 && a.hp < a.max,
        )
        .sort((a, b) => a.hp / a.max - b.hp / b.max)
        .slice(0, 2);
      for (const a of wounded) a.hp = Math.min(a.max, a.hp + 10);
      h.clock = 0;
    }
    if ((k.engineer || k.ranged) && h.clock >= 6) {
      const f = g.fixtures
        .filter((f) => f.floor === h.floor && Math.abs(f.x - h.x) < (k.ranged ? 3 : 1.5))
        .sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0];
      if (f) {
        if (TOOL[f.id].surface === 'minion') f.hp -= k.ranged ? 14 : 8;
        else f.jam = 1.8 * (equip(g, 'bell') ? 0.6 : 1);
        flash(g, f.x, f.floor, '#ff7777', 'jam');
      }
      h.clock = 0;
    }
    const blocker = g.fixtures.find(
      (f) =>
        f.floor === h.floor &&
        TOOL[f.id].surface === 'minion' &&
        !['hexmoth', 'medic', 'necromancer'].includes(f.id) &&
        Math.abs(f.x - h.x) < 0.45 &&
        f.hp > 0,
    );
    let blocked = false;
    if (blocker && !(k.flying && h.grounded <= 0)) {
      blocked = true;
      const armor = blocker.id === 'warden' ? (branch(g, 'warden', 0) ? 7 : 4) : 0;
      blocker.hp -= dt * Math.max(2, (k.boss ? 24 : 10) - armor);
      if (blocker.id === 'duelist' && branch(g, 'duelist', 0)) damage(g, h, dt * 2, 'physical');
    }
    const speed =
      k.speed *
      (h.slow > 0 ? 0.45 : 1) *
      (h.root > 0 || blocked ? 0 : 1) *
      (k.berserk && h.hp < h.max * 0.5 ? 1.8 : 1) *
      (g.heroes.some(
        (a) =>
          a.uid !== h.uid && HERO[a.kind].leader && a.floor === h.floor && Math.abs(a.x - h.x) < 2,
      )
        ? 1.25
        : 1) *
      (g.stage.modifier === 'Swift rescuers' ? 1.25 : 1) *
      (h.carrier ? 0.75 : 1);
    h.x += direction(g, h) * speed * dt * (h.reverse > 0 ? -1 : 1);
    h.x = clamp(h.x, -0.4, 5.4);
    const end = h.carrier ? (g.stage.ladder[h.floor] === 5 ? 0 : 5) : g.stage.ladder[h.floor];
    const reached = (end === 5 ? h.x >= 5.35 : h.x <= -0.35) && h.reverse <= 0;
    if (reached) {
      if (h.carrier) {
        if (h.floor === 0) {
          g.captive = 'escaped';
          g.phase = 'lost';
          log(g, 'The rescue party escaped with the captive.');
        } else {
          h.floor--;
          h.x = g.stage.ladder[h.floor];
        }
      } else if (h.floor === g.stage.floors - 1) {
        if (g.captive === 'safe') {
          g.captive = 'carried';
          g.crown = false;
          h.carrier = true;
          log(g, 'The captive is loose! Stop the carrier before it reaches the gate.');
        } else h.root = 1;
      } else {
        h.floor = Math.min(
          g.stage.floors - 1,
          h.floor + (k.climber && h.revealed <= 0 && h.floor % 2 === 0 ? 2 : 1),
        );
        h.x = g.stage.ladder[h.floor] === 5 ? 0 : 5;
      }
    }
  }
  for (const f of g.fixtures) {
    f.jam = Math.max(0, f.jam - dt);
    f.boost = Math.max(0, f.boost - dt);
    if (f.temporary > 0) {
      f.temporary -= dt;
      if (f.temporary <= 0) f.hp = 0;
    }
    if (f.jam > 0 || f.hp <= 0) continue;
    const t = TOOL[f.id];
    if (t.surface === 'minion' && !['medic', 'necromancer', 'warden'].includes(f.id)) {
      const h = g.heroes
        .filter((h) => h.floor === f.floor && h.hp > 0)
        .sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0];
      if (h && Math.abs(h.x - f.x) > t.range * 0.65)
        f.x = clamp(f.x + Math.sign(h.x - f.x) * dt * 0.6, 0, 5);
    }
    f.cool = Math.max(0, f.cool - dt * (f.boost > 0 ? 1.7 : 1));
    if (f.cool <= 0) attack(g, f, targets(g, f));
  }
  dead(g);
  g.fear = Math.min(9999, g.fear);
  if (g.phase === 'lost') return;
  if (g.spawn >= wave.length && !g.heroes.length) {
    if (g.wave < g.stage.waves.length - 1) {
      g.wave++;
      g.phase = 'build';
      g.fear += 55;
      for (const f of g.fixtures) f.hp = Math.min(f.max, f.hp + f.max * 0.12);
      log(g, 'The party is routed. Rebuild before the next assault.');
    } else {
      g.phase = 'won';
      log(g, 'No rescuers remain. The keep is yours.');
    }
  }
}
export function medals(g: Run) {
  if (g.phase !== 'won' && g.phase !== 'draft') return 0;
  const bonus =
    g.stage.goalType === 'crown'
      ? g.crown
      : g.stage.goalType === 'reserve'
        ? g.fear >= 150
        : g.stage.goalType === 'manual'
          ? g.stats.manual >= 6
          : g.stage.goalType === 'minions'
            ? g.fixtures.filter((f) => TOOL[f.id].surface === 'minion').length >= 2
            : g.stats.spent <= 650;
  return 1 + Number(g.crown) + Number(bonus);
}
export function reward(c: Career, g: Run) {
  if (g.rewarded || !['won', 'lost'].includes(g.phase)) return 0;
  g.rewarded = true;
  c.stats.kills += g.stats.kills;
  c.stats.manual += g.stats.manual;
  c.stats.recoveries += g.recoveries;
  c.stats.sells += g.stats.sells;
  c.stats.burns += g.stats.burns;
  c.stats.poisons += g.stats.poisons;
  c.stats.seconds += g.time;
  let coins = 0;
  if (g.phase === 'won') {
    c.stats.wins++;
    if (g.mode === 'campaign') {
      const first = c.medals[g.stage.id] === 0;
      c.medals[g.stage.id] = Math.max(c.medals[g.stage.id], medals(g));
      c.crowns[g.stage.id] ||= g.crown;
      c.unlocked = Math.min(89, Math.max(c.unlocked, g.stage.id + 1));
      coins = first ? 50 + g.stage.id * 4 : 12 + Math.floor(g.stage.id / 5);
    } else {
      coins = 20 + g.round * 8;
      if (g.mode === 'endless') c.stats.endless = Math.max(c.stats.endless, g.round + 1);
      if (g.mode === 'daily') c.stats.daily++;
      if (g.mode === 'rogue' && g.round === 9) c.stats.rogue++;
    }
    if (equip(g, 'crown')) coins = Math.ceil(coins * 1.2);
    coins += Math.floor(g.fear / 30);
    c.coins += coins;
    c.earned += coins;
    const add = (id: string) => {
      if (!c.achievements.includes(id)) c.achievements.push(id);
    };
    if (g.fixtures.filter((f) => TOOL[f.id].surface === 'minion').length >= 6) add('minions');
    if (
      g.fixtures.some(
        (f) =>
          g.fixtures
            .filter((q) => q.floor === f.floor && Math.abs(q.x - f.x) < 0.3)
            .map((q) => TOOL[q.id].surface)
            .filter((x, i, a) => a.indexOf(x) === i).length >= 3,
      )
    )
      add('stack');
    if (g.stats.elements.length === 6) add('elements');
    if (g.stats.spent <= 180) add('budget');
    if (g.fear >= 500) add('richwin');
  }
  achieve(c);
  return coins;
}
export function achieve(c: Career) {
  const n = Object.values(c.ranks).reduce((a, b) => a + b, 0),
    conditions: Record<string, boolean> = {
      first: c.stats.wins > 0,
      chapter: c.medals[14] > 0,
      half: c.medals[44] > 0,
      campaign: c.medals.every((n) => n > 0),
      crowns10: c.crowns.filter(Boolean).length >= 10,
      crowns90: c.crowns.every(Boolean),
      kills100: c.stats.kills >= 100,
      kills1000: c.stats.kills >= 1000,
      kills10000: c.stats.kills >= 10000,
      manual: c.stats.manual >= 100,
      recovery: c.stats.recoveries > 0,
      wealth: c.earned >= 5000,
      upgrade: n > 0,
      upgrade20: n >= 20,
      upgrade100: n >= 100,
      branch: Object.keys(c.branches).length > 0,
      arsenal: available(c).length === 36,
      equip: c.equipment.length === 3,
      rogue: c.stats.rogue > 0,
      endless: c.stats.endless >= 10,
      daily: c.stats.daily > 0,
      collection: c.owned.length === 18,
      sells: c.stats.sells >= 20,
      fire: c.stats.burns >= 100,
      poison: c.stats.poisons >= 100,
    };
  for (const [id, ok] of Object.entries(conditions))
    if (ok && !c.achievements.includes(id)) c.achievements.push(id);
}
export function draftOptions(g: Run, prng?: DeterministicPRNG) {
  const rng =
    prng ?? new DeterministicPRNG(((g.seed >>> 0) + Math.imul(g.round + 1, 1009)) >>> 0);
  const pool = POWERS.filter((p) => !g.powers.includes(p.id)).map((p) => p.id);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = rng.nextInt(0, i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const choices = pool.slice(0, 3);
  if (g.loadout.length < 8) {
    const candidates = TOOLS.filter((t) => !g.loadout.includes(t.id));
    if (candidates.length > 0) {
      const tool = candidates[rng.nextInt(0, candidates.length - 1)];
      choices[2] = 'tool:' + tool.id;
    }
  }
  return choices;
}
export function expand(g: Run, chosen?: string, prng?: DeterministicPRNG) {
  if (
    g.phase !== 'won' ||
    !['rogue', 'endless'].includes(g.mode) ||
    (g.mode === 'rogue' && g.round >= 9)
  )
    return false;
  if (g.mode === 'rogue' && !chosen) {
    g.phase = 'draft';
    g.draft = draftOptions(g, prng);
    return true;
  }
  return nextKeep(g, chosen);
}
export function choosePower(g: Run, id: string) {
  if (g.phase !== 'draft' || !g.draft.includes(id)) return false;
  if (id.startsWith('tool:')) {
    const tool = id.slice(5);
    if (!TOOL[tool] || g.loadout.length >= 8 || g.loadout.includes(tool)) return false;
    g.loadout.push(tool);
    return nextKeep(g);
  }
  return nextKeep(g, id);
}
function nextKeep(g: Run, chosen?: string) {
  if (chosen && !g.powers.includes(chosen)) g.powers.push(chosen);
  g.round++;
  const next = stageFor(
    g.mode === 'rogue' ? Math.round((g.round * 89) / 9) : g.round * 3,
    g.seed,
    g.mode === 'rogue' ? 'rogue' : 'endless',
  );
  if (g.mode === 'endless') next.floors = g.stage.floors;
  else {
    next.floors = Math.min(7, 3 + Math.floor(g.round / 2));
    next.ladder = Array.from({ length: next.floors }, (_, f) => (f % 2 === 0 ? 5 : 0));
    next.entry = Math.min(next.entry, next.floors - 2);
    next.blocked = next.blocked.filter((b) => b.floor < next.floors);
    next.scale += g.round * 0.1;
  }
  g.stage = next;
  g.wave = 0;
  g.spawn = 0;
  g.spawnClock = 0;
  g.phase = 'build';
  g.rewarded = false;
  g.fear += 160 + (power(g, 'wealth') ? 150 : 0);
  g.fixtures = g.fixtures.filter(
    (f) =>
      f.floor < next.floors &&
      !next.blocked.some((b) => b.floor === f.floor && b.x === Math.round(f.x)),
  );
  if (power(g, 'mercy')) for (const f of g.fixtures) f.hp = f.max;
  g.stats = { kills: 0, manual: 0, spent: 0, sells: 0, burns: 0, poisons: 0, elements: [] };
  g.time = 0;
  g.captive = 'safe';
  g.crown = true;
  g.recoveries = 0;
  g.draft = [];
  log(g, 'The castle shifts. Choose new positions before the next party.');
  return true;
}
function finite(n: unknown, min = 0, max = 1e9): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
}
const ids = (a: unknown, valid: string[], max: number): a is string[] =>
  Array.isArray(a) &&
  a.length <= max &&
  a.every((x) => typeof x === 'string' && valid.includes(x)) &&
  new Set(a).size === a.length;
export function validCareer(v: unknown): v is Career {
  if (!v || typeof v !== 'object') return false;
  const c = v as Career;
  return (
    c.version === 1 &&
    finite(c.coins) &&
    finite(c.earned) &&
    Number.isInteger(c.unlocked) &&
    c.unlocked >= 0 &&
    c.unlocked < 90 &&
    Array.isArray(c.crowns) &&
    c.crowns.length === 90 &&
    c.crowns.every((n) => typeof n === 'boolean') &&
    Array.isArray(c.medals) &&
    c.medals.length === 90 &&
    c.medals.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
    !!c.ranks &&
    Object.entries(c.ranks).every(
      ([id, n]) => !!TOOL[id] && Number.isInteger(n) && n >= 0 && n <= 4,
    ) &&
    !!c.branches &&
    Object.entries(c.branches).every(([id, n]) => !!TOOL[id] && (n === 0 || n === 1)) &&
    ids(
      c.loadout,
      TOOLS.map((t) => t.id),
      8,
    ) &&
    c.loadout.length > 0 &&
    ids(
      c.owned,
      EQUIPMENT.map((e) => e.id),
      18,
    ) &&
    ids(c.equipment, c.owned, 3) &&
    Array.isArray(c.achievements) &&
    c.achievements.every((x) => typeof x === 'string') &&
    !!c.stats &&
    Object.values(c.stats).length === 11 &&
    Object.values(c.stats).every((n) => finite(n))
  );
}
export function validRun(v: unknown): v is Run {
  if (!v || typeof v !== 'object') return false;
  const g = v as Run;
  return (
    g.version === 1 &&
    ['campaign', 'daily', 'endless', 'rogue'].includes(g.mode) &&
    ['build', 'wave', 'won', 'lost', 'draft'].includes(g.phase) &&
    finite(g.seed) &&
    finite(g.round, 0, 10000) &&
    finite(g.time) &&
    finite(g.fear, 0, 10000) &&
    !!g.stage &&
    finite(g.stage.id, 0, 30000) &&
    Number.isInteger(g.stage.floors) &&
    g.stage.floors >= 3 &&
    g.stage.floors <= 7 &&
    Array.isArray(g.stage.ladder) &&
    g.stage.ladder.length >= g.stage.floors &&
    g.stage.ladder.every((n) => n === 0 || n === 5) &&
    Array.isArray(g.stage.blocked) &&
    g.stage.blocked.every((b) => finite(b.floor, 0, 6) && finite(b.x, 0, 5)) &&
    Array.isArray(g.stage.waves) &&
    g.stage.waves.length > 0 &&
    g.stage.waves.length <= 8 &&
    g.stage.waves.every(
      (w) => Array.isArray(w) && w.length <= 100 && w.every((id) => !!HERO[id]),
    ) &&
    finite(g.stage.scale, 0.1, 100) &&
    finite(g.stage.interval, 0.1, 10) &&
    Number.isInteger(g.wave) &&
    g.wave >= 0 &&
    g.wave < g.stage.waves.length &&
    finite(g.spawn, 0, 100) &&
    finite(g.spawnClock, -1, 10) &&
    Array.isArray(g.fixtures) &&
    g.fixtures.length <= 70 &&
    g.fixtures.every(
      (f) =>
        !!TOOL[f.id] &&
        finite(f.uid) &&
        finite(f.floor, 0, g.stage.floors - 1) &&
        finite(f.x, 0, 5) &&
        finite(f.hp, 0, 1e5) &&
        finite(f.max, 1, 1e5) &&
        finite(f.level, 1, 3) &&
        finite(f.cool, -10, 100) &&
        finite(f.jam, 0, 100) &&
        finite(f.boost, 0, 100) &&
        finite(f.souls) &&
        finite(f.temporary, 0, 100),
    ) &&
    Array.isArray(g.heroes) &&
    g.heroes.length <= 90 &&
    g.heroes.every(
      (h) =>
        !!HERO[h.kind] &&
        finite(h.uid) &&
        finite(h.floor, 0, g.stage.floors - 1) &&
        finite(h.x, -0.4, 5.4) &&
        finite(h.hp, 0, 1e6) &&
        finite(h.max, 1, 1e6) &&
        [
          'burn',
          'poison',
          'slow',
          'root',
          'reverse',
          'vulnerable',
          'revealed',
          'grounded',
          'armor',
        ].every((k) => finite(h[k as keyof Hero])) &&
        finite(h.clock, -10, 100) &&
        typeof h.carrier === 'boolean',
    ) &&
    ids(
      g.loadout,
      TOOLS.map((t) => t.id),
      8,
    ) &&
    ids(
      g.equipment,
      EQUIPMENT.map((e) => e.id),
      3,
    ) &&
    ids(
      g.powers,
      POWERS.map((p) => p.id),
      12,
    ) &&
    !!g.manual &&
    Object.values(g.manual).every((n) => finite(n, 0, 100)) &&
    !!g.ranks &&
    Object.entries(g.ranks).every(([id, n]) => !!TOOL[id] && finite(n, 0, 4)) &&
    !!g.branches &&
    Object.entries(g.branches).every(([id, n]) => !!TOOL[id] && (n === 0 || n === 1)) &&
    !!g.stats &&
    ['kills', 'manual', 'spent', 'sells', 'burns', 'poisons'].every((k) =>
      finite(g.stats[k as keyof Run['stats']]),
    ) &&
    Array.isArray(g.stats.elements) &&
    Array.isArray(g.flashes) &&
    g.flashes.length <= 80 &&
    Array.isArray(g.log) &&
    g.log.every((x) => typeof x === 'string') &&
    ['safe', 'carried', 'escaped'].includes(g.captive) &&
    finite(g.recoveries, 0, 1) &&
    typeof g.crown === 'boolean' &&
    typeof g.rewarded === 'boolean' &&
    ids(g.draft, [...POWERS.map((p) => p.id), ...TOOLS.map((t) => 'tool:' + t.id)], 3)
  );
}
export function surfaceAt(g: Run, floor: number, x: number, surface: Surface) {
  return g.fixtures.filter(
    (f) => f.floor === floor && Math.abs(f.x - x) < 0.5 && TOOL[f.id].surface === surface,
  );
}
