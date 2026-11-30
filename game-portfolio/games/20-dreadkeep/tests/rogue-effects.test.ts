import { describe, it, expect } from 'vitest';
import { POWERS, HERO } from '../src/content';
import {
  buildCost,
  cast,
  choosePower,
  createRun,
  expand,
  freshCareer,
  place,
  recycle,
  step,
  type Hero,
  type Run,
} from '../src/rules';
const h = (): Hero => ({
  uid: 1,
  kind: 'squire',
  floor: 0,
  x: 2,
  hp: 100,
  max: 100,
  armor: 0,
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
  shield: false,
});
function r(p: string[] = []) {
  const c = freshCareer();
  c.unlocked = 89;
  c.loadout = ['teeth', 'duelist', 'meteor'];
  const g = createRun(c, 0, 'rogue', 2);
  g.phase = 'wave';
  g.fear = 500;
  g.powers = p;
  g.heroes = [h()];
  g.stage.waves = [[]];
  g.spawnClock = 99;
  return g;
}
describe('12 rogue powers change rules', () => {
  it('offered tool choice adds its actual tool', () => {
    const g = r();
    g.phase = 'draft';
    g.draft = ['tool:acid'];
    expect(choosePower(g, 'tool:acid')).toBe(true);
    expect(g.loadout).toContain('acid');
  });
  it('all powers have a causal fixture', () => {
    expect(POWERS).toHaveLength(12);
    const base = r(),
      blood = r(['blood']);
    place(base, 'teeth', 0, 2);
    place(blood, 'teeth', 0, 2);
    base.fixtures[0].cool = blood.fixtures[0].cool = 0;
    step(base, 0.1);
    step(blood, 0.1);
    expect(blood.heroes[0].hp).toBeLessThan(base.heroes[0].hp);
    const thrift = r(['thrift']);
    expect(buildCost(thrift, 'teeth')).toBeLessThan(buildCost(r(), 'teeth'));
    const scream = r(['scream']),
      plain = r();
    step(scream, 1);
    step(plain, 1);
    expect(scream.fear).toBeGreaterThan(plain.fear);
    const f = r(),
      cf = r(['cold']);
    f.loadout.push('frost');
    cf.loadout.push('frost');
    place(f, 'frost', 0, 0);
    place(cf, 'frost', 0, 0);
    f.fixtures[0].cool = cf.fixtures[0].cool = 0;
    f.heroes[0].x = cf.heroes[0].x = 1;
    step(f, 0.1);
    step(cf, 0.1);
    expect(cf.heroes[0].slow).toBeGreaterThan(f.heroes[0].slow);
    const pack = r(['pack']);
    place(pack, 'duelist', 0, 2);
    const lone = r();
    place(lone, 'duelist', 0, 2);
    expect(pack.fixtures[0].max / lone.fixtures[0].max).toBe(1.5);
    const hurry = r(['hurry']),
      slow = r();
    cast(hurry, 'meteor', 0);
    cast(slow, 'meteor', 0);
    expect(hurry.manual.meteor).toBeLessThan(slow.manual.meteor);
    const wealth = r(['wealth']);
    wealth.phase = 'won';
    expect(expand(wealth, 'wealth')).toBe(true);
    const poor = r();
    poor.phase = 'won';
    expand(poor, 'blood');
    expect(wealth.fear - poor.fear).toBe(150);
    const reach = r(['reach']),
      short = r();
    for (const g of [reach, short]) {
      place(g, 'teeth', 0, 2);
      g.heroes[0].x = 2.8;
      g.fixtures[0].cool = 0;
      step(g, 0.1);
    }
    expect(reach.heroes[0].hp).toBeLessThan(short.heroes[0].hp);
    const revenge = r(['revenge']);
    revenge.heroes = [
      { ...h(), hp: 1 },
      { ...h(), uid: 2, x: 2.2 },
    ];
    place(revenge, 'teeth', 0, 2);
    revenge.fixtures[0].cool = 0;
    step(revenge, 0.1);
    expect(revenge.heroes.find((x) => x.uid === 2)!.hp).toBeLessThan(100);
    const mercy = r(['mercy']);
    place(mercy, 'duelist', 0, 2);
    mercy.fixtures[0].hp = 1;
    mercy.phase = 'won';
    expand(mercy, 'mercy');
    expect(mercy.fixtures[0].hp).toBe(mercy.fixtures[0].max);
    const storm = r(['storm']);
    storm.heroes = [];
    storm.spawn = 0;
    storm.spawnClock = 0;
    storm.stage.waves = [['squire']];
    step(storm, 0.1);
    expect(storm.heroes[0].wet).toBe(true);
    const rec = r(['recycle']);
    place(rec, 'teeth', 0, 2);
    const before = rec.fear;
    recycle(rec, rec.fixtures[0].uid);
    expect(rec.fear - before).toBe(35);
  });
});
