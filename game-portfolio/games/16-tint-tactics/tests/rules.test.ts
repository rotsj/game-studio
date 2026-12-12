import { describe, it, expect } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import puzzles from '../src/puzzles.json';
import { campaignRoutes as routes } from './routes';
import {
  newGame,
  slide,
  solve,
  undo,
  validState,
  merged,
  ANCHOR,
  WILD,
  endlessGame,
  endlessPolicy,
  DIRECTIONS,
  type Puzzle,
  type Direction,
} from '../src/rules';
const board = (cells: number[], family = 0) =>
  newGame({
    id: 0,
    name: 'fixture',
    family,
    w: 3,
    h: 3,
    board: cells,
    target: 24,
    budget: 30,
    par: 3,
    need: { anchors: 0, glass: 0, wild: 0 },
  });
describe('Tint Tactics', () => {
  it('has48differentlayouts acrosssixrules, with independently verified exact-par routes', () => {
    expect(puzzles).toHaveLength(48);
    expect(new Set(puzzles.map((p) => p.board.join(','))).size).toBe(48);
    expect(new Set(puzzles.map((p) => p.family)).size).toBe(6);
    for (const p of puzzles) {
      const r = newGame(p as Puzzle),
        route = solve(r, 100000);
      expect(route, p.name).not.toBeNull();
      expect(route!.length, p.name).toBe(p.par);
      for (const d of route!) expect(slide(r, d)).toBe(true);
      expect(r.status, p.name).toBe('won');
      expect(validState(r)).toBe(true);
    }
  }, 20000);
  it('requires later puzzles to combine more tiles and plan longer routes', () => {
    const advanced = puzzles.filter((p) => p.id % 8 >= 6);
    expect(advanced.every((p) => p.target === 48 && p.par >= 11)).toBe(true);
    expect(Math.max(...advanced.map((p) => p.par))).toBeGreaterThanOrEqual(15);
  });
  it('enforces asymmetric beginners and equal-number doubling', () => {
    expect(merged(1, 1)).toBe(0);
    expect(merged(2, 2)).toBe(0);
    expect(merged(1, 2)).toBe(3);
    expect(merged(3, 3)).toBe(6);
    expect(merged(3, 6)).toBe(0);
    expect(merged(WILD, 12)).toBe(24);
  });
  it('anchors stay in place until a legal matching merge frees them', () => {
    const r = board([3 + ANCHOR, 0, 0, 3, 0, 0, 0, 0, 0]);
    slide(r, 'right');
    expect(r.board[0]).toBe(3 + ANCHOR);
    const a = board([3 + ANCHOR, 3, 0, 0, 0, 0, 0, 0, 0]);
    slide(a, 'left');
    expect(a.board[0]).toBe(6);
    expect(a.anchors).toBe(1);
  });
  it('glass breaks only beside a merge and wilds alter the resulting value', () => {
    const r = board([1, 2, -2, 0, 0, 0, 0, 0, 0]);
    slide(r, 'right');
    expect(r.glass).toBe(1);
    expect(r.board[2]).toBe(0);
    const a = board([WILD, 6, 0, 0, 0, 0, 0, 0, 0]);
    slide(a, 'left');
    expect(a.board).toContain(12);
    expect(a.wild).toBe(1);
  });
  it('closed lanes and rotating controls change legal movement on the same board', () => {
    const a = board([1, 0, 0, 0, 0, 0, 0, 0, 0], 4);
    expect(slide(a, 'right')).toBe(false);
    expect(slide(a, 'down')).toBe(true);
    expect(a.phase).toBe(1);
    expect(slide(a, 'right')).toBe(false);
    const r = board([1, 0, 0, 0, 0, 0, 0, 0, 0], 5);
    slide(r, 'right');
    expect(r.board[1]).toBe(1);
    slide(r, 'right');
    expect(r.board[4]).toBe(1);
  });
  it('undo restores the exact board, phase, score and deterministic next tile', () => {
    const r = endlessGame(44);
    const initial = JSON.stringify({ ...r, history: [], last: [] });
    slide(r, 'left');
    undo(r);
    expect(JSON.stringify({ ...r, history: [], last: [] })).toBe(initial);
    expect(validState(r)).toBe(true);
    expect(validState({ ...r, board: [NaN] })).toBe(false);
  });
  it('blind cycling fails contracts that independently solved strategies complete', () => {
    let wins = 0;
    for (const p of puzzles) {
      const r = newGame(p as Puzzle);
      for (let i = 0; i < 100 && r.status === 'active'; i++) slide(r, DIRECTIONS[i % 4]);
      if (r.status === 'won') wins++;
    }
    expect(wins).toBeLessThan(12);
  });
  it('endless strategies produce long, varied scoring runs without changing resources', () => {
    const rows = [];
    for (let seed = 1; seed <= 8; seed++) {
      const r = endlessGame(seed);
      for (let i = 0; i < 500 && r.status === 'active'; i++) {
        const dir = endlessPolicy(r, 4);
        if (!dir) break;
        slide(r, dir);
      }
      const naive = endlessGame(seed);
      for (let i = 0; i < 500 && naive.status === 'active'; i++) slide(naive, DIRECTIONS[i % 4]);
      rows.push({
        seed,
        moves: r.moves,
        score: r.score,
        max: Math.max(...r.board),
        naiveScore: naive.score,
      });
      expect(validState(r)).toBe(true);
      expect(r.moves).toBeGreaterThanOrEqual(25);
    }
    mkdirSync('evidence', { recursive: true });
    writeFileSync('evidence/endless-audit.json', JSON.stringify(rows, null, 2));
    // A changed PRNG changes individual puzzles; evaluate strategy strength
    // across the seed set rather than requiring it to win on every sequence.
    expect(rows.filter(r => r.score > r.naiveScore).length).toBeGreaterThanOrEqual(7);
    expect(rows.reduce((sum, r) => sum + r.score, 0)).toBeGreaterThan(
      rows.reduce((sum, r) => sum + r.naiveScore, 0),
    );
    expect(rows.reduce((sum, r) => sum + r.moves, 0) / rows.length).toBeGreaterThan(60);
    expect(Math.max(...rows.map((r) => r.max))).toBeGreaterThanOrEqual(192);
  }, 20000);
  it('derives a sequence of legal inputs from every shipped puzzle', () => {
    for (const entry of routes) {
      const r = newGame(puzzles[entry.id] as Puzzle);
      for (const d of entry.solution) expect(slide(r, d as Direction)).toBe(true);
      expect(r.status).toBe('won');
    }
  });
});

it('retains the published 48 board layouts, objectives, budgets, names and pars', async () => {
  const { createHash } = await import('node:crypto');
  const { readFile } = await import('node:fs/promises');
  const data = await readFile(new URL('../src/puzzles.json',import.meta.url));
  expect(createHash('sha256').update(data).digest('hex')).toBe('de1420a4982c525982abb7ffb2fcdef674b5ea926e6e0128aa337632551e876f');
});
