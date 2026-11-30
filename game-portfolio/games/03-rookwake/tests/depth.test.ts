import { it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import {
  start,
  missions,
  move,
  endTurn,
  legal,
  exits,
  same,
  type State,
  type Pos,
} from '../src/rules';
import { solve } from './solver';
function legacy(m: number) {
  let s = start(m);
  for (let turn = 0; turn < 50 && s.status === 'play'; turn++) {
    const targets = s.carrying || !s.lanterns.length ? exits : s.lanterns,
      queue: { p: Pos; first: Pos | null }[] = [{ p: s.rook, first: null }],
      seen = new Set<string>();
    let destination: Pos | null = null;
    for (let h = 0; h < queue.length; h++) {
      const { p, first } = queue[h],
        key = p.x + ',' + p.y;
      if (seen.has(key)) continue;
      seen.add(key);
      if (targets.some((t) => same(t, p))) {
        destination = first;
        break;
      }
      for (const [dx, dy] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ])
        for (const n of [1, 2]) {
          const to = { x: p.x + dx * n, y: p.y + dy * n };
          if (legal({ ...s, rook: p }, to)) queue.push({ p: to, first: first ?? to });
        }
    }
    s = destination ? move(s, destination) : endTurn(s);
  }
  return s.status;
}
it('records objective-aware routes and loadout trade-offs across all thirty missions', () => {
  const rows = missions.map((m, i) => {
    const guard = solve(start(i)),
      scout = solve(start(i, 'scout'));
    expect(guard).not.toBeNull();
    expect(scout).not.toBeNull();
    return {
      mission: i + 1,
      objective: m.objective,
      district: m.district,
      legacy: legacy(i),
      guard: {
        actions: guard!.actions.length,
        health: guard!.state.health,
        shieldSpent: 2 - guard!.state.flares,
      },
      scout: {
        actions: scout!.actions.length,
        health: scout!.state.health,
        shieldSpent: 1 - scout!.state.flares,
      },
    };
  });
  writeFileSync('evidence/depth-policy.json', JSON.stringify(rows, null, 2));
}, 30000);
