import { it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CHARTS, districts, makeChart, turn, release } from '../src/game';
import { solveVisible } from './solver';
it('records a pipe-only policy versus full visible-rule play', () => {
  const rows = Array.from({ length: CHARTS }, (_, level) => {
    const start = makeChart(level),
      old = solveVisible({ ...start, required: [], valves: start.valves.map(() => 0), pairs: [] }),
      adapted = solveVisible({ ...start, solution: [], solutionValves: [], rotations: [] });
    let g = start;
    for (const i of old.moves ?? []) g = turn(g, i);
    const oldResult = old.moves ? release(g).status : 'no route';
    g = start;
    for (const i of adapted.moves ?? []) g = turn(g, i);
    expect(release(g).status).toBe('won');
    return {
      chart: level + 1,
      district: districts[Math.floor(level / 10)].name,
      size: start.size,
      harbours: start.ends.length,
      deliveries: start.required.length,
      valves: start.valves.filter(Boolean).length,
      links: start.pairs.length,
      legacy: oldResult,
      adaptedMoves: adapted.moves!.length,
      searchNodes: adapted.nodes,
      budget: start.budget,
    };
  });
  writeFileSync('evidence/depth-policy.json', JSON.stringify(rows, null, 2));
});
