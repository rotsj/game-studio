import { describe, it, expect } from 'vitest';
import {
  STAGES,
  resolve,
  won,
  emptyObjectives,
  validChain,
  daily,
  type Cell,
  type Stage,
} from '../src/rules';
import { fresh, valid } from '../src/session';
const base = (family: Stage['family'], kind: Cell['kind'], hp?: number): Stage => ({
  id: 0,
  family,
  limit: 6,
  goal: kind === 'boss' ? 3 : 1,
  cells: Array.from({ length: 42 }, (_, i) =>
    i === 0 ? { hue: 'pink', kind, hp } : i < 4 ? { hue: 'pink', kind: 'choir' } : null,
  ),
  title: 'test',
});
describe('family objectives', () => {
  it('provides 72 unique boards and six families', () => {
    expect(STAGES).toHaveLength(72);
    expect(new Set(STAGES.map((s) => s.family)).size).toBe(6);
    expect(new Set(STAGES.map((s) => JSON.stringify(s.cells))).size).toBe(72);
  });
  it('never accepts choir score as a specialist win', () => {
    for (const f of ['seal', 'armor', 'rescue', 'ember', 'boss', 'switch'] as const) {
      const o = emptyObjectives();
      o.score = 99;
      expect(won(base(f, 'choir'), o)).toBe(false);
    }
  });
  it('armor needs three voices; long chorister chains break extra layers', () => {
    const s = base('armor', 'armor', 3);
    const short = resolve(s, s.cells, [0, 1], []),
      normal = resolve(s, s.cells, [0, 1, 2], []),
      long = resolve(s, s.cells, [0, 1, 2, 3], ['chorister']);
    expect(short.cells.find((c) => c?.kind === 'armor')?.hp).toBe(3);
    expect(normal.cells.find((c) => c?.kind === 'armor')?.hp).toBe(2);
    expect(long.cells.find((c) => c?.kind === 'armor')?.hp).toBe(1);
    expect(long.gain.armor).toBe(0);
  });
  it('rescue, seals and switches record their own completion', () => {
    for (const [kind, key] of [
      ['rescue', 'rescued'],
      ['seal', 'seals'],
      ['switch', 'switches'],
    ] as const) {
      const s = base(kind, kind);
      expect(resolve(s, s.cells, [0, 1, 2], []).gain[key]).toBe(1);
    }
  });
  it('boss damage counts hits and changes its matching colour', () => {
    const s = base('boss', 'boss', 3),
      r = resolve(s, s.cells, [0, 1, 2], []);
    expect(r.gain.boss).toBe(1);
    expect(r.cells.find((c) => c?.kind === 'boss')).toMatchObject({ hp: 2, hue: 'gold' });
    expect(won(s, r.gain)).toBe(false);
  });
  it('uncleared embers build pressure and spark improves pressure relief', () => {
    const s = base('ember', 'ember');
    s.cells[6] = { hue: 'pink', kind: 'ember' };
    expect(resolve(s, s.cells, [1, 2], []).gain.pressure).toBe(2);
    expect(resolve(s, s.cells, [0, 1], []).gain.pressure).toBe(0);
    expect(resolve(s, s.cells, [0, 1], ['spark']).gain.pressure).toBe(-1);
  });
  it('wild starting tiles cannot join incompatible colours or repeat cells', () => {
    const c = base('seal', 'choir').cells;
    c[0]!.hue = 'wild';
    c[2]!.hue = 'lime';
    expect(validChain(c, [0, 1])).toBe(true);
    expect(validChain(c, [0, 1, 2])).toBe(false);
    expect(validChain(c, [0, 1, 0])).toBe(false);
  });
  it('daily is reproducible with four different verses', () => {
    expect(daily('2026-11-30')).toEqual(daily('2026-11-30'));
    expect(new Set(daily('2026-11-30')).size).toBe(4);
    expect(daily('2026-11-30')).not.toEqual(daily('2026-12-30'));
  });
  it('validates complete active schema and rejects malformed counters', () => {
    const s = fresh();
    s.active = {
      stage: 0,
      cells: structuredClone(STAGES[0].cells),
      objectives: emptyObjectives(),
      turns: 0,
      mode: 'career',
      loadout: ['chorister'],
      day: '2026-11-30',
      index: 0,
      total: 0,
      chain: 0,
      path: [],
    };
    expect(valid(s)).toBe(true);
    (s.active.objectives as unknown as { embers: string }).embers = 'bad';
    expect(valid(s)).toBe(false);
  });
});
