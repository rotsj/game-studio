import { describe, it, expect } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  makeRun,
  playCard,
  sealCard,
  breakLaw,
  endBeat,
  revise,
  cost,
  intent,
  copy,
  collect,
  finish,
  freshCareer,
  validRun,
} from '../src/rules';
import { SCHOOLS } from '../src/content';
import { campaign } from './policy';
describe('decisions change outcomes', () => {
  it('tribute punishes unspent ink and sealing costs a heart', () => {
    const r = makeRun('iron');
    const hp = r.hp;
    sealCard(r, 0);
    expect(r.hp).toBe(hp - 1);
    const ink = r.energy;
    endBeat(r);
    expect(r.enemy.guard).toBeGreaterThanOrEqual(ink * 2);
  });
  it('riposte taxes every third written clause', () => {
    const r = makeRun('iron', 'campaign', 1, 6);
    r.hand = ['iron-5', 'iron-5', 'iron-5'];
    r.guard = 0;
    const hp = r.hp;
    for (let i = 0; i < 3; i++) playCard(r, 0);
    expect(r.hp).toBe(hp - 2);
  });
  it('silence taxes draw only as first clause on Counter', () => {
    const r = makeRun('echo', 'campaign', 1, 12);
    r.beat = 1;
    expect(cost(r, 'echo-5')).toBe(1);
    r.played = 1;
    expect(cost(r, 'echo-5')).toBe(0);
  });
  it('echo house makes accumulated laws a Verdict liability', () => {
    const r = makeRun('iron', 'campaign', 1, 30);
    r.beat = 2;
    const base = intent(r).damage;
    sealCard(r, 0);
    expect(intent(r).damage).toBe(base + 3);
  });
  it('crane fury makes broken promises permanently more dangerous', () => {
    const r = makeRun('iron', 'campaign', 1, 36);
    sealCard(r, 0);
    const base = intent(r).damage;
    breakLaw(r, 0);
    expect(intent(r).damage).toBe(base + 3);
  });
  it('sovereign erases the oldest law after Verdict', () => {
    const r = makeRun('iron', 'campaign', 1, 42);
    sealCard(r, 0);
    r.beat = 2;
    endBeat(r);
    expect(r.laws).toHaveLength(0);
  });
  it('rank cadences create feints, shields, shattering and healing', () => {
    const rows = Array.from({ length: 6 }, (_, n) => makeRun('iron', 'campaign', 1, n));
    expect(intent(rows[1], 1).damage).toBeGreaterThan(intent(rows[1]).damage);
    expect(intent(rows[2]).guard).toBe(10);
    rows[3].beat = 2;
    rows[3].guard = 20;
    const hp = rows[3].hp;
    endBeat(rows[3]);
    expect(rows[3].hp).toBe(hp);
    expect(rows[3].guard).toBe(0);
    rows[4].beat = 1;
    rows[4].enemy.hp -= 10;
    const health = rows[4].enemy.hp;
    endBeat(rows[4]);
    expect(rows[4].enemy.hp).toBe(health + 5);
  });
  it('guard-bash, poison rupture, chain and dispel make different card sequences', () => {
    const a = makeRun('iron');
    a.guard = 10;
    a.hand = ['iron-9'];
    const hp = a.enemy.hp;
    playCard(a, 0);
    expect(hp - a.enemy.hp).toBeGreaterThanOrEqual(14);
    const b = makeRun('jade');
    b.enemy.poison = 4;
    b.hand = ['jade-11'];
    const bhp = b.enemy.hp;
    playCard(b, 0);
    expect(bhp - b.enemy.hp).toBeGreaterThanOrEqual(16);
    const c = makeRun('echo');
    c.enemy.guard = 99;
    c.hand = ['echo-13'];
    playCard(c, 0);
    expect(c.enemy.guard).toBe(0);
  });
  it('refining, purging and route risks affect the next real duel', () => {
    const r = makeRun('jade');
    r.enemy.hp = 1;
    r.enemy.poison = 1;
    endBeat(r);
    const d = r.deck.length;
    expect(revise(r, `purge:${r.deck[0]}`, 'bold')).toBe(true);
    expect(r.deck).toHaveLength(d - 1);
    const cautious = makeRun('jade', 'campaign', 1, 1);
    expect(r.enemy.maxHp).toBe(cautious.enemy.maxHp + 6);
    expect(intent(r).damage).toBe(intent(cautious).damage + 2);
  });
  it('daily and expedition wins end after twelve duels; endless proceeds past a cycle', () => {
    for (const mode of ['daily', 'expedition', 'endless'] as const) {
      const r = makeRun('iron', mode, 12);
      r.status = 'reward';
      r.depth = 11;
      r.stage = 47;
      revise(r, 'rest');
      expect(r.status).toBe(mode === 'endless' ? 'battle' : 'won');
      if (mode === 'endless') expect(r.stage).toBe(0);
    }
  });
  it('legal full campaigns expose variation in draw order, actions, choices and damage', () => {
    const rows = SCHOOLS.flatMap((s) =>
      [1, 9, 42].map((seed) => {
        const { r, c, actions } = campaign(s.id, seed);
        expect(validRun(r)).toBe(true);
        return {
          school: s.id,
          seed,
          status: r.status,
          duels: c.duels,
          actions,
          beats: r.turns,
          breaks: r.breaks,
          hp: r.hp,
          deck: r.deck,
          history: r.history,
        };
      }),
    );
    mkdirSync('evidence', { recursive: true });
    writeFileSync('evidence/campaign-simulation.json', JSON.stringify(rows, null, 2));
    expect(rows.filter((r) => r.status === 'won').length).toBeGreaterThanOrEqual(6);
    expect(new Set(rows.map((r) => r.actions)).size).toBeGreaterThan(7);
  });
  it('reload copies preserve complete state without aliasing and repeated finish cannot farm unlocks', () => {
    const r = makeRun('iron'),
      s = copy(r);
    s.hand.pop();
    expect(r.hand.length).toBe(5);
    const c = freshCareer();
    r.status = 'lost';
    collect(r, c);
    collect(r, c);
    finish(r, c);
    expect(c.losses).toBe(1);
    expect(c.ascension).toBe(0);
  });
});

it('a clause-order policy underperforms tactical evaluation across schools and seeds', () => {
  const rows = SCHOOLS.flatMap((s) =>
    [1, 9, 42].map((seed) => {
      const tactical = campaign(s.id, seed, 48, undefined, 2);
      const simple = campaign(
        s.id,
        seed,
        48,
        (r) => {
          const index = r.hand.findIndex((id) => cost(r, id) <= r.energy);
          return index >= 0 && r.played < 8 ? { kind: 'play', index } : { kind: 'end', index: 0 };
        },
        2,
      );
      return {
        school: s.id,
        seed,
        tacticalDuels: tactical.c.duels,
        simpleDuels: simple.c.duels,
        tacticalBeats: tactical.r.turns,
        simpleBeats: simple.r.turns,
        tacticalBreaks: tactical.r.breaks,
      };
    }),
  );
  mkdirSync('evidence', { recursive: true });
  writeFileSync('evidence/policy-comparison.json', JSON.stringify(rows, null, 2));
  expect(rows.reduce((a, r) => a + r.tacticalDuels, 0)).toBeGreaterThan(
    rows.reduce((a, r) => a + r.simpleDuels, 0),
  );
});
