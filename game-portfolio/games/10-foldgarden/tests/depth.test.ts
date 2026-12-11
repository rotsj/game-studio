import { it, expect } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { GARDENS, chapters, createGarden, turnGarden, liftGarden, releaseSeed } from '../src/game';
import { solveVisible } from './solver';
it('records plain-arrow planning versus full spatial planning', () => {
  const rows = Array.from({ length: GARDENS }, (_, level) => {
    const start = createGarden(level),
      old = solveVisible({ ...start, portals: [], keys: [], gates: [], links: [], lifts: [] }),
      adapted = solveVisible({ ...start, solution: [], solutionHeights: [] });
    let g = start;
    for (const m of old.moves ?? [])
      g = m.kind === 'turn' ? turnGarden(g, m.tile) : liftGarden(g, m.tile);
    const oldResult = old.moves ? releaseSeed(g).status : 'no route';
    g = start;
    for (const m of adapted.moves ?? [])
      g = m.kind === 'turn' ? turnGarden(g, m.tile) : liftGarden(g, m.tile);
    expect(releaseSeed(g).status).toBe('won');
    return {
      garden: level + 1,
      chapter: chapters[Math.floor(level / 8)].name,
      size: start.size,
      trees: start.trees.length,
      portals: start.portals.length,
      gates: start.gates.length,
      lifts: start.lifts.length,
      links: start.links.length,
      legacy: oldResult,
      adaptedMoves: adapted.moves!.length,
      searchNodes: adapted.nodes,
      budget: start.budget,
    };
  });
  mkdirSync('evidence', { recursive: true });
  writeFileSync('evidence/depth-policy.json', JSON.stringify(rows, null, 2));
}, 30000);
