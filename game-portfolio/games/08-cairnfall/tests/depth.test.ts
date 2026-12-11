import { it, expect } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fresh, CairnPhysics, trials, adaptedPlan } from '../src/rules';

it('records physical objectives, baseline failures and small placement perturbations', () => {
  const play = (trial: number, plan: [number, number][]) => {
    const sim = new CairnPhysics(fresh(trial));
    for (const [x, a] of plan) {
      sim.drop(x, a);
      for (let f = 0; f < 650 && !sim.state.ended; f++) sim.step();
    }
    const result = {
      result: sim.state.ended ?? 'unfinished',
      stable: sim.state.stable,
      remaining: sim.state.stones,
      bodies: sim.snapshot().bodies,
    };
    sim.dispose();
    return result;
  };
  const results = trials.map((c, i) => ({
    trial: i + 1,
    title: c.title,
    objective: c.objective,
    ...play(i + 1, adaptedPlan(i + 1)),
    centered: play(
      i + 1,
      Array.from({ length: c.target }, (_, n) => [210 + (n % 2 ? 5 : -5), 0]),
    ).result,
    perturbations: [-2, 2].map((offset) => ({
      offset,
      result: play(
        i + 1,
        adaptedPlan(i + 1).map(([x, a]) => [x + offset, a]),
      ).result,
    })),
  }));
  mkdirSync('evidence', { recursive: true });
  writeFileSync('evidence/depth-physics.json', JSON.stringify(results, null, 2));
  expect(results.filter((r) => r.result !== 'won').map((r) => r.trial)).toEqual([]);
  expect(results.filter((r) => r.centered !== 'won').length).toBeGreaterThan(8);
}, 120_000); // 96 full physical routes also journal/checksum every kernel transition.
