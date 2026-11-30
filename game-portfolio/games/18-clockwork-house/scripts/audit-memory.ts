import { readFileSync, writeFileSync } from 'node:fs';
import { newGame, solve, act, type Room } from '../src/rules.ts';
const rooms = JSON.parse(readFileSync('src/rooms.json', 'utf8')) as Room[];
const out = [];
for (const r of rooms) {
  const s = newGame(r, 'workshop');
  const route = solve(s, 220000, true);
  if (route) for (const a of route) act(s, a);
  out.push({ id: r.id, route, turn: s.turn, status: s.status, relic: s.relic });
  console.log(r.id, route?.length, s.status);
  writeFileSync('evidence/memory-routes.json', JSON.stringify(out, null, 2));
}
