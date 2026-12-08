import { it, expect } from 'vitest';
import { STAGES, validChain, emptyObjectives } from '../src/rules';
import { play, choose } from './helpers/policy';
it('certifies 72 stock verses through real actions and measures naive policy', () => {
  const results = STAGES.map((s) => ({ id: s.id, ...play(s.id) }));
  console.log(
    'Campaign failures',
    results
      .filter((r) => !r.won)
      .map((r) => ({ id: r.id, turns: r.turns, objective: r.objectives })),
  );
  expect(results.filter((r) => !r.won)).toEqual([]);
  const naive = STAGES.filter((s) => play(s.id, ['chorister'], true).won).length;
  console.log('Policy comparison', results.filter((r) => r.won).length, naive);
  expect(naive).toBeLessThan(72);
}, 120000);
it('policy is read only and emits legal normal input', () => {
  for (const s of STAGES) {
    const before = JSON.stringify(s.cells),
      p = choose(s, s.cells, emptyObjectives(), 0, ['chorister']);
    expect(validChain(s.cells, p)).toBe(true);
    expect(JSON.stringify(s.cells)).toBe(before);
  }
}, 30000);
