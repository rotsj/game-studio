import { it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { createRun, freshCareer, reward, expand } from '../src/rules';
import { defend, campaign, prepare } from './policy';
it('daily fixed equipment has playable counters across thirty date seeds', () => {
  const rows = [];
  for (let day = 1; day <= 30; day++) {
    const g = createRun(freshCareer(), 0, 'daily', 20261100 + day);
    const result = defend(g);
    rows.push({ seed: g.seed, stage: g.stage.id, ...result });
  }
  writeFileSync('evidence/daily-matrix.json', JSON.stringify(rows, null, 2));
  expect(
    rows.filter((r) => r.phase === 'won').length,
    JSON.stringify(rows.filter((r) => r.phase !== 'won')),
  ).toBe(30);
}, 120000);
it('endless continues beyond the campaign-sized initial siege', () => {
  const c = campaign().c;
  prepare(c);
  const g = createRun(c, 0, 'endless', 73);
  const rows = [];
  for (let round = 0; round < 12; round++) {
    const result = defend(g);
    rows.push({ round, ...result });
    if (g.phase !== 'won') break;
    reward(c, g);
    expect(expand(g)).toBe(true);
  }
  writeFileSync('evidence/endless-matrix.json', JSON.stringify(rows, null, 2));
  expect(rows.length).toBe(12);
  expect(c.stats.endless).toBe(12);
  expect(g.phase).toBe('build');
  expect(g.round).toBe(12);
}, 120000);
