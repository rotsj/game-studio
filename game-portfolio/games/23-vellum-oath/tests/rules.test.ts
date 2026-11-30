import { describe, it, expect } from 'vitest';
import { CARDS, SCHOOLS, HOUSES, ENCOUNTERS } from '../src/content';
import {
  makeRun,
  copy,
  playCard,
  sealCard,
  breakLaw,
  endBeat,
  intent,
  validRun,
  validCareer,
  freshCareer,
  collect,
  revise,
  finish,
  buyRest,
  hash,
} from '../src/rules';
import { campaign } from './policy';
describe('written laws and rival rules', () => {
  it('ships 72 different clauses and48duels with8mechanicallydistinct edicts', () => {
    expect(CARDS).toHaveLength(72);
    expect(new Set(CARDS.map((c) => c.name)).size).toBe(72);
    expect(new Set(CARDS.map((c) => JSON.stringify([c.school, c.cost, c.effect]))).size).toBe(72);
    expect(ENCOUNTERS).toHaveLength(48);
    expect(new Set(HOUSES.map((h) => h.edict)).size).toBe(8);
    for (const s of SCHOOLS) expect(CARDS.filter((c) => c.school === s.id)).toHaveLength(18);
  });
  it('seeded order is repeatable and offers vary across seeds', () => {
    expect(makeRun('ember', 'daily', 77)).toEqual(makeRun('ember', 'daily', 77));
    expect(
      new Set(
        Array.from({ length: 50 }, (_, seed) =>
          makeRun('ember', 'expedition', seed).hand.join(','),
        ),
      ).size,
    ).toBeGreaterThan(30);
    expect(hash('2026-11-30')).not.toBe(hash('2026-12-01'));
  });
  it('energy and eight-clause limits cannot be bypassed and invalidactionsareinert', () => {
    const r = makeRun('ember');
    r.energy = 0;
    const before = copy(r);
    expect(sealCard(r, 0)).toBe(false);
    expect(playCard(r, 99)).toBe(false);
    expect(r).toEqual(before);
    r.played = 8;
    expect(playCard(r, 0)).toBe(false);
  });
  it('sealed laws persist and breaking them creates real deferred debt', () => {
    const r = makeRun('iron');
    expect(sealCard(r, 0)).toBe(true);
    expect(r.laws[0].charges).toBe(3);
    endBeat(r);
    expect(r.laws[0].charges).toBe(2);
    expect(r.guard).toBeGreaterThanOrEqual(5);
    const hp = r.enemy.hp;
    expect(breakLaw(r, 0)).toBe(true);
    expect(r.enemy.hp).toBeLessThan(hp);
    expect(r.debt).toBe(2);
    expect(r.laws).toHaveLength(0);
  });
  it('poison andburnbypassguard and can prevent lethalintent', () => {
    const r = makeRun('jade');
    r.enemy.hp = 5;
    r.enemy.guard = 90;
    r.enemy.poison = 5;
    r.hp = 1;
    endBeat(r);
    expect(r.status).toBe('reward');
    expect(r.hp).toBe(1);
  });
  it('each house applies its tacticaledict and boss awakensat halfhealth', () => {
    const rows = HOUSES.map((_, house) => {
      const r = makeRun('ember', 'campaign', 4, house * 6 + 5);
      r.enemy.hp = Math.floor(r.enemy.maxHp / 2);
      expect(intent(r).enraged).toBe(true);
      return intent(r).damage;
    });
    expect(rows.every((n) => n >= 10)).toBe(true);
    const armor = makeRun('iron', 'campaign', 2, 24);
    endBeat(armor);
    expect(armor.enemy.guard).toBeGreaterThanOrEqual(5);
    const venom = makeRun('iron', 'campaign', 2, 18);
    endBeat(venom);
    expect(venom.poison).toBe(1);
  });
  it('failure is reachable through refusingto defend', () => {
    const r = makeRun('echo', 'campaign', 1, 47);
    for (let n = 0; n < 30 && r.status === 'battle'; n++) endBeat(r);
    expect(r.status).toBe('lost');
  });
  it('earned victories andlosses are recorded once', () => {
    const c = freshCareer(),
      r = makeRun('ember');
    r.enemy.hp = 1;
    r.enemy.poison = 1;
    endBeat(r);
    expect(collect(r, c)).toBe(true);
    expect(collect(r, c)).toBe(false);
    expect(c.duels).toBe(1);
    expect(c.unlocked).toBe(1);
    expect(revise(r, 'invented-card')).toBe(false);
    const balance = r.coins;
    r.hp = 1;
    expect(buyRest(r)).toBe(false);
    expect(r.coins).toBe(balance);
  });
  it('completed journeys grant exactlyone milestone anddaily record', () => {
    const c = freshCareer(),
      r = makeRun('jade', 'daily', 1, 0, 0, '2026-11-30');
    r.depth = 11;
    r.status = 'reward';
    r.rewarded = true;
    revise(r, 'rest');
    expect(r.status).toBe('won');
    expect(finish(r, c)).toBe(true);
    expect(finish(r, c)).toBe(false);
    expect(c.wins).toBe(1);
    expect(c.daily['2026-11-30']).toBeGreaterThan(1000);
  });
  it('validates saves and rejects corrupt indexes,decks andnonfinite data', () => {
    expect(validCareer(freshCareer())).toBe(true);
    expect(validRun(makeRun('iron'))).toBe(true);
    for (const patch of [
      { stage: 1.5 },
      { stage: 99 },
      { hp: NaN },
      { deck: ['wrong'] },
      { laws: [{ id: 'wrong', charges: 3 }] },
      { enemy: { hp: Infinity } },
    ])
      expect(validRun({ ...makeRun('iron'), ...patch })).toBe(false);
  });
  it('four schools can progress through legal fullcampaigns over multiple seeds', () => {
    const rows = SCHOOLS.flatMap((s) =>
      [1, 9, 42].map((seed) => {
        const { r, c, actions } = campaign(s.id, seed);
        return { school: s.id, seed, stage: r.stage, status: r.status, clears: c.duels, actions };
      }),
    );
    console.log(JSON.stringify(rows));
    expect(rows.filter((r) => r.status === 'won').length).toBeGreaterThanOrEqual(6);
    expect(new Set(rows.filter((r) => r.status === 'won').map((r) => r.school)).size).toBe(4);
  }, 30000);
});
