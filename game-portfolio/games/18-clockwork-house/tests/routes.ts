import { readFileSync } from 'node:fs';
import { newGame, solve, type Action, type Room } from '../src/rules';

const rooms = JSON.parse(readFileSync(new URL('../src/rooms.json', import.meta.url), 'utf8')) as Room[];

type Route = { id: number; solution: Action[] };

function derive(room: Room, collectRelic = false): Route {
  const solution = solve(newGame(room, collectRelic ? 'workshop' : 'campaign'), 220000, collectRelic);
  if (!solution) throw new Error(`No ${collectRelic ? 'memory ' : ''}route for room ${room.id}`);
  return { id: room.id, solution };
}

/**
 * Route derivation is part of the test setup, sourced only from shipped room
 * data and rules. Evidence files are outputs and are never required inputs.
 */
export const campaignRoutes = rooms.map((room) => derive(room));
export const memoryRoutes = rooms.map((room) => derive(room, true));
