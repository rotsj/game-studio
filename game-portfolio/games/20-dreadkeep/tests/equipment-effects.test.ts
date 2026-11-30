import { describe, it, expect } from 'vitest';
import { EQUIPMENT, HERO } from '../src/content';
import {
  cast,
  createRun,
  freshCareer,
  place,
  recycle,
  reward,
  step,
  type Hero,
  type Run,
} from '../src/rules';
const h = (kind = 'squire'): Hero => ({
  uid: 1,
  kind,
  floor: 0,
  x: 2,
  hp: HERO[kind].hp,
  max: HERO[kind].hp,
  armor: HERO[kind].armor,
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
function g(e: string[] = []) {
  const c = freshCareer();
  c.unlocked = 89;
  c.equipment = e;
  c.loadout = [
    'teeth',
    'scythe',
    'acid',
    'frost',
    'chain',
    'duelist',
    'prism',
    'ember',
    'meteor',
    'panic',
    'spring',
    'fan',
  ];
  const r = createRun(c);
  r.phase = 'wave';
  r.fear = 500;
  r.stage.waves = [[]];
  r.spawnClock = 99;
  r.heroes = [h('knight')];
  return r;
}
function fire(r: Run, id: string, x = 2) {
  place(r, id, 0, TOOL_EDGE.has(id) ? 0 : x);
  r.fixtures[0].cool = 0;
  r.heroes[0].x = 1;
  step(r, 0.1);
}
const TOOL_EDGE = new Set(['frost', 'prism', 'fan']);
describe('18 equipment effects are differential', () => {
  it('covers the complete catalog', () => expect(EQUIPMENT.map((x) => x.id)).toHaveLength(18));
  it('ledger,purse,clock,fang,chain,coal,bile,rime,lens,anvil,battery,mask,wrench,boots,eye,bell,crown,heart each change runtime outcome', () => {
    const plain = createRun(freshCareer()),
      ledger = createRun(Object.assign(freshCareer(), { equipment: ['ledger'] }));
    expect(ledger.fear - plain.fear).toBe(45);
    const kill = g(['purse']);
    kill.heroes[0] = h();
    kill.heroes[0].hp = 0.1;
    cast(kill, 'meteor', 0);
    step(kill, 0.1);
    const normal = g();
    normal.heroes[0] = h();
    normal.heroes[0].hp = 0.1;
    cast(normal, 'meteor', 0);
    step(normal, 0.1);
    expect(kill.fear - normal.fear).toBe(2);
    const a = g(),
      clock = g(['clock']);
    cast(a, 'meteor', 0);
    cast(clock, 'meteor', 0);
    expect(clock.manual.meteor).toBeLessThan(a.manual.meteor);
    for (const [id, tool] of [
      ['fang', 'duelist'],
      ['anvil', 'scythe'],
      ['lens', 'prism'],
      ['battery', 'chain'],
    ] as const) {
      const x = g(),
        y = g([id]);
      fire(x, tool);
      fire(y, tool);
      expect(y.heroes[0].hp, id).toBeLessThan(x.heroes[0].hp);
    }
    for (const [id, tool, key] of [
      ['coal', 'ember', 'burn'],
      ['bile', 'acid', 'poison'],
      ['rime', 'frost', 'slow'],
    ] as const) {
      const x = g(),
        y = g([id]);
      fire(x, tool);
      fire(y, tool);
      expect(y.heroes[0][key], id).toBeGreaterThan(x.heroes[0][key]);
    }
    const chain = g(['chain']),
      chainBase = g();
    place(chain, 'duelist', 0, 2);
    place(chainBase, 'duelist', 0, 2);
    expect(chain.fixtures[0].max / chainBase.fixtures[0].max).toBe(1.25);
    const income = g(),
      mask = g(['mask']);
    step(income, 1);
    step(mask, 1);
    expect(mask.fear).toBeGreaterThan(income.fear);
    const w = g(['wrench']);
    place(w, 'teeth', 0, 2);
    const f = w.fear;
    recycle(w, w.fixtures[0].uid);
    expect(w.fear - f).toBeGreaterThan(20);
    const push = g(),
      boots = g(['boots']);
    push.heroes[0].x = boots.heroes[0].x = 2;
    fire(push, 'fan');
    fire(boots, 'fan');
    expect(Math.abs(boots.heroes[0].x - 1)).toBeGreaterThan(Math.abs(push.heroes[0].x - 1));
    const eye = g(['eye']);
    eye.heroes = [h('shade')];
    place(eye, 'teeth', 0, 2);
    step(eye, 0.1);
    const blind = g();
    blind.heroes = [h('shade')];
    place(blind, 'teeth', 0, 2);
    step(blind, 0.1);
    expect(eye.heroes[0].revealed).toBeGreaterThan(blind.heroes[0].revealed);
    const bell = g(['bell']);
    bell.heroes = [{ ...h('engineer'), clock: 6 }];
    place(bell, 'teeth', 0, 2);
    step(bell, 0.1);
    const loud = g();
    loud.heroes = [{ ...h('engineer'), clock: 6 }];
    place(loud, 'teeth', 0, 2);
    step(loud, 0.1);
    expect(bell.fixtures[0].jam).toBeLessThan(loud.fixtures[0].jam);
    const c = freshCareer(),
      crown = freshCareer();
    const win = createRun(c),
      cwin = createRun(Object.assign(crown, { equipment: ['crown'] }));
    win.phase = cwin.phase = 'won';
    expect(reward(crown, cwin)).toBeGreaterThan(reward(c, win));
    const heart = g(['heart']),
      bare = g();
    for (const r of [heart, bare]) {
      r.heroes[0].carrier = true;
      r.captive = 'carried';
      cast(r, 'panic', 0);
    }
    expect(heart.fear - bare.fear).toBe(60);
  });
});
