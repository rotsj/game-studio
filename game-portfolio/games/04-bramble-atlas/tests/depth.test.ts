import { it, expect } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fresh, boss, bossPattern } from '../src/rules';
import { policy } from './policy';
it('records awareness of guardian mechanics across three starters and seeded routes', () => {
  const rows = [];
  for (let style = 0; style < 3; style++)
    for (let seed = 0; seed < 20; seed++) {
      const outcomes = [];
      for (const aware of [false, true]) {
        let r = fresh(83491 + seed * 97, style),
          actions = 0;
        const guardians = new Set<string>();
        for (; actions < 1500 && !['won', 'lost'].includes(r.phase); actions++) {
          if (boss(r)) guardians.add(bossPattern(r));
          r = policy(r, aware);
        }
        outcomes.push({
          aware,
          result: r.phase,
          specimens: r.specimens,
          actions,
          guardians: [...guardians],
        });
      }
      rows.push({ style, seed: 83491 + seed * 97, outcomes });
    }
  mkdirSync('evidence', { recursive: true });
  writeFileSync('evidence/depth-policy.json', JSON.stringify(rows, null, 2));
  for (let style = 0; style < 3; style++)
    expect(
      rows.filter((r) => r.style === style && r.outcomes[1].result === 'won').length,
      `starter ${style}`,
    ).toBeGreaterThan(0);
  const wins = (aware: boolean) =>
    rows.filter((r) => r.outcomes.find((outcome) => outcome.aware === aware)?.result === 'won')
      .length;
  const specimens = (aware: boolean) =>
    rows.reduce(
      (total, row) =>
        total + (row.outcomes.find((outcome) => outcome.aware === aware)?.specimens ?? 0),
      0,
    );
  // Strategy that recognizes guardians and the Bloom weave must beat its ignorant counterpart.
  expect(wins(true)).toBeGreaterThan(wins(false));
  expect(specimens(true)).toBeGreaterThan(specimens(false));
}, 30000);
