import { describe, expect, it } from 'vitest';
import {
  assess,
  attempt,
  buy,
  chapter,
  contracts,
  initial,
  reroll,
  saveValid,
  toggle,
} from '../src/rules';
import { run } from './helpers/policy';

describe('Velvet Vault action campaigns', () => {
  it('opens with a visible, valid five-die pair and keeps exactly five dice', () => {
    const g = initial(7);
    expect(g.dice).toEqual([2, 2, 3, 4, 5]);
    expect(g.hand[0]).toBe(0);
    expect(assess(g, 0).valid).toBe(true);
    expect(toggle(g, 4).locked[4]).toBe(true);
    expect(reroll(toggle(g, 4)).dice).toHaveLength(5);
    expect(reroll({ ...g, locked: [true, true, true, true, true] })).toEqual({
      ...g,
      locked: [true, true, true, true, true],
    });
  });
  it('rewards the chain and leftover recasts, then resets it only on a miss', () => {
    const first = attempt(initial(7), 0);
    expect(first.combo).toBe(1);
    expect(first.lastBonus).toBeGreaterThan(0);
    const pair = contracts.findIndex((c) => c.rule === 'pairs');
    const risky = { ...first, hand: [pair, first.hand[1], first.hand[2]], dice: [1, 3, 4, 5, 6] };
    const missed = attempt(risky, pair);
    expect(missed.stage).toBe(first.stage);
    expect(missed.combo).toBe(0);
    expect(missed.heat).toBeGreaterThan(first.heat);
  });
  it('advances through the three vault districts and raises recast stakes', () => {
    expect(chapter({ stage: 0 }).name).toBe('QUIET WING');
    expect(chapter({ stage: 4 }).rerollHeat).toBe(1);
    expect(chapter({ stage: 8 }).targetBonus).toBe(2);
  });
  it('limits a crew to two tools and terminal states cannot change', () => {
    const g = { ...initial(7), score: 99 };
    expect(buy(buy(g, 'wireCutter'), 'falseBadge').tools).toHaveLength(2);
    const lost = { ...initial(7), status: 'lost' as const, score: 99 };
    expect(attempt(lost, 0)).toEqual(lost);
    expect(reroll(lost)).toEqual(lost);
  });
  it('rejects obsolete three-die saves and corrupt new saves', () => {
    const g = initial(5);
    expect(saveValid(g)).toBe(true);
    expect(saveValid({ ...g, dice: [1, 2, 3], locked: [false, false, false] })).toBe(false);
    expect(saveValid({ ...g, stage: 5, combo: 5, bestCombo: 5 })).toBe(true);
    expect(saveValid({ ...g, stage: 4, combo: 5, bestCombo: 5 })).toBe(false);
  });
  it('keeps tactical campaigns meaningfully ahead of naive choices', () => {
    const tactical = Array.from({ length: 60 }, (_, i) => run(i + 1));
    const naive = Array.from({ length: 60 }, (_, i) => run(i + 1, false));
    const seen = new Set(tactical.flatMap((r) => [...r.seen]));
    const tacticalCache = tactical.reduce((n, r) => n + r.g.score, 0);
    const naiveCache = naive.reduce((n, r) => n + r.g.score, 0);
    console.log(JSON.stringify({ campaigns: 60, seen: seen.size, tacticalCache, naiveCache }));
    expect(seen.size).toBe(48);
    expect(tacticalCache).toBeGreaterThan(naiveCache);
    expect(tactical.some((r) => r.g.bestCombo > 1)).toBe(true);
  });
  it('keeps endless vault offers live past the twelve-mark getaway', () => {
    const campaigns = Array.from({ length: 12 }, (_, i) => run(i + 1, true, 'endless'));
    expect(Math.max(...campaigns.map((r) => r.g.stage))).toBeGreaterThan(12);
    for (const campaign of campaigns) expect(campaign.g.hand).toHaveLength(3);
  });
});
