import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { TOOLS, TOOL, HERO, EQUIPMENT, POWERS, STAGES } from '../src/content';
import {
  buyEquipment,
  buyRank,
  canPlace,
  cast,
  choosePower,
  createRun,
  expand,
  freshCareer,
  improve,
  place,
  recycle,
  release,
  reward,
  specialize,
  step,
  toggleEquipment,
  validRun,
  type Hero,
  type Run,
} from '../src/rules';
import { campaign, defend, prepare } from './policy';
function hero(kind = 'knight', floor = 0, x = 2): Hero {
  const k = HERO[kind];
  return {
    uid: 900 + Math.random() * 100,
    kind,
    floor,
    x,
    hp: k.hp,
    max: k.hp,
    armor: k.armor,
    clock: 0,
    burn: 0,
    poison: 0,
    slow: 0,
    root: 0,
    reverse: 0,
    vulnerable: 0,
    wet: false,
    revealed: 0,
    grounded: 0,
    carrier: false,
    shield: !!k.shield,
  };
}
function laboratory(id: string, rank = 0, spec?: 0 | 1) {
  const c = freshCareer();
  c.unlocked = 89;
  c.loadout = [id, 'duelist', 'teeth', 'scythe'];
  c.ranks[id] = rank;
  if (spec !== undefined) c.branches[id] = spec;
  const g = createRun(c);
  g.fear = 1000;
  g.heroes = [
    hero('knight', 1, 2),
    hero('runner', 1, 2.3),
    hero('shade', 1, 2.1),
    hero('batknight', 1, 2.2),
  ];
  g.stage.waves = [[]];
  g.stage.floors = 4;
  g.stage.ladder = [5, 0, 5, 0];
  g.phase = 'wave';
  g.spawnClock = 100;
  return g;
}
function snapshot(g: Run) {
  return JSON.stringify({
    hp: g.heroes.map((h) => h.hp),
    statuses: g.heroes.map((h) => [
      h.armor,
      h.root,
      h.slow,
      h.poison,
      h.burn,
      h.x,
      h.floor,
      h.reverse,
      h.vulnerable,
      h.grounded,
      h.revealed,
    ]),
    fixtures: g.fixtures.map((f) => [f.id, f.hp, f.boost, f.jam, f.souls]),
    fear: g.fear,
    manual: g.stats.manual,
  });
}
describe('arsenal mechanics and career depth', () => {
  for (const t of TOOLS)
    it(`${t.id} has an operative behavior`, () => {
      const g = laboratory(t.id);
      if (t.surface === 'manual') {
        if (t.id === 'frenzy') {
          place(g, 'duelist', 1, 2);
          g.fixtures[0].hp = 20;
        }
        if (t.id === 'panic') {
          g.heroes[0].carrier = true;
          g.captive = 'carried';
        }
        const before = snapshot(g);
        expect(cast(g, t.id, 1)).toBe(true);
        expect(snapshot(g)).not.toBe(before);
        expect(g.stats.manual).toBeGreaterThan(0);
        return;
      }
      const x = t.surface === 'wall' ? 0 : 2;
      expect(place(g, t.id, 1, x)).toBe(true);
      const f = g.fixtures[0];
      f.cool = 0;
      if (t.id === 'alarm' || t.id === 'medic' || t.id === 'necromancer') {
        place(g, 'duelist', 1, 2);
        g.fixtures[1].hp = 20;
        g.fixtures[1].jam = 3;
        if (t.id === 'necromancer') f.souls = 3;
      }
      if (t.id === 'trapdoor') g.heroes.forEach((h) => (h.floor = 1));
      if (t.surface === 'wall') g.heroes.forEach((h) => (h.x = Math.min(1, h.x)));
      const before = snapshot(g);
      step(g, 0.1);
      expect(snapshot(g)).not.toBe(before);
      expect(f.cool).toBeGreaterThan(0);
      if (t.id === 'medic') expect(g.fixtures[1].hp).toBeGreaterThan(20);
      if (t.id === 'necromancer') expect(g.fixtures.length).toBe(3);
      if (t.id === 'magnet') expect(g.heroes[0].armor).toBe(0);
      if (t.id === 'trapdoor') expect(g.heroes.some((h) => h.floor === 0)).toBe(true);
      if (t.id === 'extractor') expect(g.fear).toBeGreaterThan(1000 - t.cost + 0.3);
    });
  it('all four ranks and both specializations are purchaseable without ambiguity', () => {
    const c = freshCareer();
    c.unlocked = 89;
    c.coins = 100000;
    for (const t of TOOLS) {
      for (let rank = 1; rank <= 4; rank++) {
        expect(buyRank(c, t.id)).toBe(true);
        expect(c.ranks[t.id]).toBe(rank);
      }
      expect(buyRank(c, t.id)).toBe(false);
      expect(specialize(c, t.id, 0)).toBe(true);
      expect(specialize(c, t.id, 1)).toBe(false);
      const alternate = structuredClone(c);
      delete alternate.branches[t.id];
      expect(specialize(alternate, t.id, 1)).toBe(true);
    }
    expect(Object.values(c.ranks).reduce((a, b) => a + b, 0)).toBe(144);
  });
  it('ranks increase damage and in-run upgrades repair and strengthen a fixture', () => {
    const damage = (rank: number) => {
      const g = laboratory('scythe', rank);
      g.heroes = [hero('squire', 1, 2)];
      place(g, 'scythe', 1, 2);
      g.fixtures[0].cool = 0;
      step(g, 0.1);
      return g.heroes[0]?.hp ?? 0;
    };
    expect(damage(4)).toBeLessThan(damage(0));
    const g = laboratory('teeth');
    place(g, 'teeth', 1, 2);
    const f = g.fixtures[0];
    f.hp = 30;
    const before = g.fear;
    expect(improve(g, f.uid)).toBe(true);
    expect(f.level).toBe(2);
    expect(f.hp).toBeGreaterThan(30);
    expect(g.fear).toBeLessThan(before);
  });
  it('permits different surfaces, enforces fixture occupancy, three creatures and paid recycling', () => {
    const g = laboratory('teeth');
    g.loadout = ['teeth', 'scythe', 'duelist', 'frost'];
    expect(place(g, 'teeth', 0, 2)).toBe(true);
    expect(place(g, 'scythe', 0, 2)).toBe(true);
    expect(place(g, 'teeth', 0, 2)).toBe(false);
    expect(canPlace(g, 'frost', 0, 2)).toContain('edge');
    for (let i = 0; i < 3; i++) expect(place(g, 'duelist', 0, i)).toBe(true);
    expect(place(g, 'duelist', 0, 4)).toBe(false);
    const before = g.fear;
    expect(recycle(g, g.fixtures[0].uid)).toBe(true);
    expect(g.fear - before).toBe(Math.floor(TOOL.teeth.cost * 0.55));
  });
  it('flight, armor, cloak, healers and saboteurs demand different counters', () => {
    const g = laboratory('teeth');
    g.heroes = [hero('batknight', 1, 2)];
    place(g, 'teeth', 1, 2);
    g.fixtures[0].cool = 0;
    step(g, 0.1);
    expect(g.heroes[0].hp).toBe(HERO.batknight.hp);
    const shade = laboratory('scythe');
    shade.heroes = [hero('shade', 1, 2)];
    place(shade, 'scythe', 1, 2);
    shade.fixtures[0].cool = 0;
    step(shade, 0.1);
    expect(shade.heroes[0].hp).toBe(HERO.shade.hp);
    const healer = laboratory('teeth');
    healer.heroes = [hero('healer', 1, 2), hero('squire', 1, 2.4)];
    healer.heroes[1].hp = 10;
    healer.heroes[0].clock = 4;
    step(healer, 0.1);
    expect(healer.heroes[1].hp).toBeGreaterThan(10);
    const engineer = laboratory('teeth');
    engineer.heroes = [hero('engineer', 1, 2)];
    engineer.heroes[0].clock = 6;
    place(engineer, 'teeth', 1, 2);
    step(engineer, 0.1);
    expect(engineer.fixtures[0].jam).toBeGreaterThan(0);
  });
  it('allows one captive recovery, loses the crown, and then permits a real escape', () => {
    const g = laboratory('panic');
    g.heroes = [hero('squire', 3, 0)];
    g.heroes[0].carrier = true;
    g.captive = 'carried';
    g.crown = false;
    expect(cast(g, 'panic', 3)).toBe(true);
    expect(g.captive).toBe('safe');
    expect(g.recoveries).toBe(1);
    expect(g.crown).toBe(false);
    g.heroes = [hero('squire', 0, -0.34)];
    g.heroes[0].carrier = true;
    g.captive = 'carried';
    step(g, 0.2);
    expect(g.phase).toBe('lost');
  });
  it('all equipment is earned, slot-limited and active through run modifiers', () => {
    const c = freshCareer();
    c.unlocked = 89;
    c.coins = 100000;
    for (const e of EQUIPMENT) expect(buyEquipment(c, e.id)).toBe(true);
    for (const e of EQUIPMENT.slice(0, 3)) expect(toggleEquipment(c, e.id)).toBe(true);
    expect(toggleEquipment(c, EQUIPMENT[3].id)).toBe(false);
    expect(createRun(c).fear).toBe(STAGES[0].budget + 45);
    expect(c.owned).toHaveLength(18);
  });
  it('plays two additional build families with legal counter-loadout retries', () => {
    const matrix = [];
    for (const style of ['machines', 'creatures']) {
      const r = campaign(style);
      matrix.push({ style, rows: r.rows });
      expect(r.rows.at(-1)?.stage, style + JSON.stringify(r.rows.at(-1))).toBe(89);
      expect(
        r.rows.every((x) => x.phase === 'won'),
        style,
      ).toBe(true);
    }
    writeFileSync('evidence/campaign-builds.json', JSON.stringify(matrix, null, 2));
  }, 120000);
  it('a single floor-jaw strategy loses to flight despite late-career upgrades', () => {
    const c = freshCareer();
    c.unlocked = 89;
    c.loadout = ['teeth'];
    c.ranks.teeth = 4;
    const g = createRun(c, 68);
    expect(defend(g).phase).toBe('lost');
  });
  it('carries a ten-expansion nightmare through actual drafts and changing castle sizes', () => {
    const c = campaign().c;
    prepare(c);
    const g = createRun(c, 0, 'rogue', 42);
    const rows = [];
    for (let i = 0; i < 10; i++) {
      const result = defend(g);
      rows.push({ round: i, ...result, floors: g.stage.floors, powers: [...g.powers] });
      expect(result.phase, JSON.stringify(rows.at(-1))).toBe('won');
      reward(c, g);
      expect(validRun(g)).toBe(true);
      if (i < 9) {
        expect(expand(g)).toBe(true);
        expect(g.phase).toBe('draft');
        expect(g.draft.length).toBeGreaterThan(0);
        expect(choosePower(g, g.draft[0])).toBe(true);
      }
    }
    expect(c.stats.rogue).toBe(1);
    expect(new Set(rows.map((x) => x.floors)).size).toBeGreaterThan(3);
    expect(POWERS.length).toBe(12);
    writeFileSync('evidence/nightmare-campaign.json', JSON.stringify(rows, null, 2));
  }, 120000);
  it('rejects corrupt suspended actors and validates genuinely played states', () => {
    const c = freshCareer();
    const g = createRun(c);
    release(g);
    for (let i = 0; i < 100; i++) step(g, 0.1);
    expect(validRun(g)).toBe(true);
    g.heroes[0].hp = Infinity;
    expect(validRun(g)).toBe(false);
  });
});

describe('every specialization changes its promised mechanic', () => {
  function experiment(id: string, spec?: 0 | 1, scenario: 0 | 1 = 0) {
    const g = laboratory(id, 4, spec),
      t = TOOL[id];
    g.stage.floors = 4;
    g.heroes = Array.from({ length: 9 }, (_, i) => ({
      ...hero(id === 'ember' ? 'fireguard' : 'knight', 2, 0.7 + i * 0.17),
      uid: 900 + i,
      hp: 250,
      max: 900,
      armor: 20,
      burn: id === 'tar' ? 4 : 0,
    }));
    if (id === 'rock' || (id === 'teeth' && scenario === 1)) g.heroes.forEach((h) => (h.hp = 1));
    if (id === 'spring')
      g.heroes = [
        { ...hero(scenario === 0 ? 'knight' : 'batknight', 2, 2), uid: 900, hp: 250, max: 300 },
      ];
    if (id === 'scythe')
      g.heroes = [
        { ...hero('squire', 2, 3.65), uid: 900, hp: 5, max: 100 },
        { ...hero('knight', 2, 2), uid: 901, hp: 90, max: 400 },
      ];
    if (id === 'bombimp')
      g.heroes = [
        { ...hero('squire', 2, 2), uid: 900, hp: 250, max: 300 },
        { ...hero('knight', 2, 3.65), uid: 901, hp: 250, max: 300 },
      ];
    if (id === 'boulder') g.heroes.push({ ...hero('knight', 1, 2), uid: 999, hp: 250, max: 300 });
    if (id === 'rewind') g.heroes.forEach((h) => (h.floor = 3));
    if (id === 'panic') {
      g.heroes[0].carrier = true;
      g.captive = 'carried';
    }
    if (t.surface === 'manual') {
      if (id === 'frenzy') {
        place(g, 'duelist', 2, 2);
        g.fixtures[0].hp = 20;
      }
      cast(g, id, id === 'rewind' ? 3 : 2);
    } else {
      place(g, id, 2, t.surface === 'wall' ? 0 : 2);
      const f = g.fixtures[0];
      f.cool = 0;
      if (['alarm', 'medic', 'necromancer'].includes(id)) {
        place(g, 'duelist', 2, 2);
        g.fixtures[1].hp = 20;
        g.fixtures[1].jam = 3;
        if (id === 'necromancer') f.souls = 3;
      }
      step(g, 0.1);
    }
    return JSON.stringify({
      heroes: g.heroes.map((h) => ({
        hp: h.hp,
        x: h.x,
        floor: h.floor,
        armor: h.armor,
        burn: h.burn,
        poison: h.poison,
        slow: h.slow,
        root: h.root,
        reverse: h.reverse,
        vulnerable: h.vulnerable,
        grounded: h.grounded,
        clock: h.clock,
        revealed: h.revealed,
      })),
      fixtures: g.fixtures.map((f) => ({
        id: f.id,
        hp: f.hp,
        max: f.max,
        boost: f.boost,
        cool: f.cool,
        temporary: f.temporary,
      })),
      fear: g.fear,
      manual: g.stats.manual,
    });
  }
  for (const t of TOOLS)
    for (const spec of [0, 1] as const)
      it(`${t.name}: ${t.branches[spec]}`, () => {
        expect(experiment(t.id, spec, spec)).not.toBe(experiment(t.id, undefined, spec));
      });
});
