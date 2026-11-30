import { describe, expect, it } from 'vitest';
import {
  attempt,
  available,
  buy,
  contracts,
  hashDay,
  initial,
  reroll,
  toggle,
  saveValid,
} from '../src/rules';
import { run } from './helpers/policy';
describe('Velvet Vault action campaigns', () => {
  it('240 seeded legal campaigns cover every contract and tactical decisions improve outcomes', () => {
    const seen = new Set<number>(),
      secured = new Set<string>();
    let wins = 0,
      naive = 0,
      cache = 0,
      naiveCache = 0;
    for (let seed = 1; seed <= 240; seed++) {
      const a = run(seed),
        b = run(seed, false);
      a.seen.forEach((x) => seen.add(x));
      a.g.secured.forEach((x) => secured.add(x));
      wins += Number(a.g.status === 'won');
      naive += Number(b.g.status === 'won');
      cache += a.g.score;
      naiveCache += b.g.score;
    }
    console.log(
      JSON.stringify({
        seeds: 240,
        wins,
        naive,
        cache,
        naiveCache,
        encountered: seen.size,
        secured: secured.size,
      }),
    );
    expect(seen.size).toBe(48);
    expect(secured.size).toBe(48);
    expect(wins).toBeGreaterThan(naive);
    expect(cache).toBeGreaterThan(naiveCache);
    expect(naive).toBeLessThan(240);
  });
  it('endless retains offers beyond the twelve-mark run', () => {
    const runs = Array.from({ length: 80 }, (_, i) => run(i + 1, true, 'endless'));
    expect(Math.max(...runs.map((r) => r.g.stage))).toBeGreaterThan(36);
    for (const r of runs) expect(available(r.g)).toHaveLength(3);
  });
  it('terminal state cannot be changed by input or spending', () => {
    const g = { ...initial(7), status: 'lost' as const, score: 99 };
    for (const next of [attempt(g, g.hand[0]), reroll(g), toggle(g, 1), buy(g, 'wireCutter')])
      expect(next).toEqual(g);
  });
  it('badge reduces real alarms, cutter and charm change different checks', () => {
    const g = { ...initial(1), dice: [1, 1, 1] };
    expect(attempt({ ...g, tools: ['falseBadge'] }, g.hand[0]).heat).toBe(
      attempt(g, g.hand[0]).heat - 1,
    );
    const pair = contracts.findIndex((c) => c.rule === 'pairs' && c.target === 6),
      base = { ...initial(7), hand: [pair, 16, 32], dice: [1, 2, 3] };
    expect(attempt(base, pair).score).toBe(0);
    expect(attempt({ ...base, tools: ['wireCutter'] }, pair).score).toBeGreaterThan(0);
    expect(attempt({ ...base, tools: ['luckyCharm'] }, pair).score).toBe(0);
  });
  it('save validation rejects corrupt numeric and array fields; daily seed uses the whole date', () => {
    const g = initial(5);
    expect(saveValid(g)).toBe(true);
    for (const change of [
      { score: -1 },
      { seed: Infinity },
      { heat: NaN },
      { locked: [1, 1, 1] },
      { tools: ['toString'] },
      { secured: ['bogus'] },
    ])
      expect(saveValid({ ...g, ...change })).toBe(false);
    expect(hashDay('2026-11-30')).not.toBe(hashDay('2026-12-30'));
  });
});
