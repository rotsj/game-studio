import { it, expect } from 'vitest';
import { STAGES, freshBoard, solve, apply, legalActions, validBoard } from '../src/rules';
import { writeFileSync, mkdirSync } from 'node:fs';
it('all48 railway timetables are solved by legal actions and outperform blind dispatch', () => {
  let naive = 0;
  const metrics = [];
  for (const s of STAGES) {
    const actions = solve(s);
    expect(actions.length, `No route ${s.id}`).toBeGreaterThan(0);
    let b = freshBoard(s);
    for (const a of actions) {
      expect(legalActions(s, b)).toContainEqual(a);
      b = apply(s, b, a).board;
      expect(validBoard(s, b)).toBe(true);
    }
    expect(b.won, `Stage${s.id}`).toBe(true);
    let bad = freshBoard(s);
    for (let n = 0; n < s.limit && !bad.failure && !bad.won; n++)
      bad = apply(s, bad, { kind: 'dispatch' }).board;
    naive += Number(bad.won);
    metrics.push({
      id: s.id,
      beats: b.moves,
      commands: actions.length,
      waits: actions.filter((a) => a.kind === 'wait').length,
      returns: b.history.filter((n) => n === 'stamp').length,
    });
  }
  mkdirSync('evidence', { recursive: true });
  writeFileSync(
    'evidence/model-metrics.json',
    JSON.stringify({ solved: metrics.length, naive, metrics }, null, 2),
  );
  expect(naive).toBeLessThan(24);
  expect(metrics.some((m) => m.waits > 0)).toBe(true);
  expect(metrics.some((m) => m.returns > 0)).toBe(true);
}, 120000);
it('different schedules, topology and objectives create48distincttimetables', () => {
  expect(
    new Set(STAGES.map((s) => JSON.stringify([s.edges, s.traffic, s.required, s.limit]))).size,
  ).toBe(48);
  expect(new Set(STAGES.map((s) => s.family)).size).toBe(6);
  expect(STAGES[47].required.length).toBeGreaterThan(6);
});
it('terminal state cannot be changed and malformed boards are rejected', () => {
  const s = STAGES[0];
  let b = freshBoard(s);
  for (const a of solve(s)) b = apply(s, b, a).board;
  expect(apply(s, b, { kind: 'wait' }).board).toEqual(b);
  expect(validBoard(s, { ...b, moves: -1 })).toBe(false);
  expect(apply(s, freshBoard(s), { kind: 'toggle', lever: 0 }).board).toEqual(freshBoard(s));
});
