import { mkdirSync, writeFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { fresh, valid } from '../src/rules';
import { runStationPolicy } from './helpers/station-policy';
it('all42 stations can win through legal manual launches and physical waiting', () => {
  const traces = Array.from({ length: 42 }, (_, id) => runStationPolicy(id));
  mkdirSync('evidence', { recursive: true });
  writeFileSync('evidence/station-policy.json', JSON.stringify({ traces }, null, 2));
  console.log(
    traces
      .filter((t) => t.outcome !== 'won')
      .map((t) => ({
        station: t.station,
        mission: t.mission,
        score: t.score,
        lives: t.lives,
        outcome: t.outcome,
      })),
  );
  expect(traces.filter((t) => t.outcome !== 'won')).toEqual([]);
}, 300000);

it('the complete campaign earns all circuits and remains winnable with those physical upgrades', () => {
  let career = fresh();
  for (let id = 0; id < 42; id++) {
    const trace = runStationPolicy(id, career);
    if (trace.outcome !== 'won')
      writeFileSync('evidence/campaign-failure.json', JSON.stringify(trace, null, 2));
    expect(trace.outcome, `station ${id + 1}`).toBe('won');
    career = trace.save;
    expect(valid(career)).toBe(true);
  }
  expect(career.circuits).toHaveLength(4);
  expect(career.tuned).toBe(42);
  expect(career.unlocked).toBe(41);
}, 300000);
