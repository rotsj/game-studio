import { it, expect } from 'vitest';
import { missions, start, medal } from '../src/rules';
import { solve } from './solver';
it('keeps every chart tight, finite, and strategically distinct', () => {
  const rows = missions.map((m, i) => {
    const result = solve(start(i));
    expect(result, m.name).not.toBeNull();
    const perfect = solve(start(i), (s) => s.status === 'win' && medal(s) === 3);
    expect(perfect, `${m.name} three stars`).not.toBeNull();
    return {
      moves: result!.actions.length,
      limit: m.limit,
      lanterns: m.lanterns.length,
      modifier: m.modifier,
      bestChain: result!.state.bestChain,
      stars: medal(result!.state),
      perfectMoves: perfect!.actions.length,
    };
  });
  expect(new Set(rows.map((r) => r.modifier)).size).toBe(3);
  expect(rows.every((r) => r.moves <= r.limit + Math.floor(r.lanterns / 3))).toBe(true);
  expect(rows.some((r) => r.bestChain === 3)).toBe(true);
  expect(rows.every((r) => r.perfectMoves <= r.limit + Math.floor(r.lanterns / 3))).toBe(true);
  const later = missions.slice(6);
  expect(new Set(later.map((m) => JSON.stringify([m.walls, m.lanterns, m.exit]))).size).toBe(
    later.length,
  );
  expect(missions.every((m) => !m.lanterns.some((p) => p.x === m.exit.x && p.y === m.exit.y))).toBe(
    true,
  );
  expect(later.every((m) => m.lanterns.length >= 4)).toBe(true);
  expect(missions.slice(12).every((m) => m.lanterns.length >= 5)).toBe(true);
}, 30000);
