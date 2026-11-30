import { readFileSync } from 'node:fs';
import { newGame, solve, type Direction, type Puzzle } from '../src/rules';

const puzzles = JSON.parse(readFileSync(new URL('../src/puzzles.json', import.meta.url), 'utf8')) as Puzzle[];

/**
 * Derive exact legal routes from the shipped puzzle data. This deliberately
 * avoids depending on a previous test run's generated evidence directory.
 */
export const campaignRoutes = puzzles.map((p) => {
  const solution = solve(newGame(p as Puzzle), 100000);
  if (!solution) throw new Error(`No route for contract ${p.id}`);
  return { id: p.id, solution: solution as Direction[] };
});
