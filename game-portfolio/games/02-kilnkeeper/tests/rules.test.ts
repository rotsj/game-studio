import { describe, expect, it } from 'vitest';
import { act, fresh, preview, select, stages, valid } from '../src/sim/rules';
describe('kiln puzzle rules', () => {
  it('opens with an exact two-pair combo that clears the first commission', () => {
    let s = fresh();
    s = select(select(s, 0), 1);
    expect(preview(s)).toMatchObject({ points: 9, perfect: true, synergy: 3, chain: 1 });
    s = act(s, 'fire');
    s = select(select(s, 2), 3);
    s = act(s, 'fire');
    expect(s.status).toBe('won');
    expect(s.score).toBe(19);
    expect(s.moves).toBe(3);
    expect(s.bonus).toBe(6);
  });
  it('makes triple glaze value and rising exact chain explicit', () => {
    let s = fresh(2);
    s = select(select(select(s, 0), 1), 2);
    expect(preview(s)).toMatchObject({ points: 18, synergy: 9, perfect: true, chain: 1 });
    expect(preview(s).fired).toEqual([0, 1, 2]);
  });
  it('cracks an off-temperature vessel and has no free boundary moves', () => {
    const cracked = act(select({ ...fresh(), heat: 0 }, 4), 'fire');
    expect(cracked.cracked).toEqual([4]);
    expect(cracked.score).toBe(0);
    const low = { ...fresh(), heat: 0 };
    expect(act(low, 'vent')).toEqual(low);
    const high = { ...fresh(), heat: 9 };
    expect(act(high, 'stoke')).toEqual(high);
  });
  it('keeps twelve authored boards and rejects malformed saves', () => {
    expect(stages).toHaveLength(12);
    const s = fresh();
    expect(valid(s)).toBe(true);
    expect(valid({ ...s, heat: NaN })).toBe(false);
    expect(valid({ ...s, selected: [0, 0] })).toBe(false);
    expect(valid({ ...s, selected: [99] })).toBe(false);
    expect(valid({ ...s, selected: [0, 1, 2, 3] })).toBe(false);
    expect(valid({ ...s, remaining: s.remaining.slice(1) })).toBe(false);
    expect(valid({ ...s, status: 'won', score: 1 })).toBe(false);
    expect(valid({ ...s, stage: '0' })).toBe(false);
    expect(valid({ ...s, turn: 1 })).toBe(false);
    expect(valid({ ...s, status: 'lost', bonus: 1, moves: 0 })).toBe(false);
  });
  it('plays the banked heat shelf', () => {
    let s = fresh(4);
    s = act(s, 'stoke');
    s = select(select(s, 0), 1);
    s = act(s, 'fire');
    s = act(s, 'stoke');
    s = select(select(s, 2), 3);
    s = act(s, 'fire');
    s = act(s, 'stoke');
    s = select(select(s, 4), 5);
    s = act(s, 'fire');
    expect(s).toMatchObject({ status: 'won', score: 30, moves: 0 });
  });
  it('plays the strong-draft shelf', () => {
    let s = fresh(8);
    s = act(s, 'stoke');
    s = act(s, 'stoke');
    s = act(s, 'stoke');
    s = act(s, 'vent');
    s = select(select(select(s, 0), 1), 2);
    s = act(s, 'fire');
    s = select(select(s, 3), 4);
    s = act(s, 'fire');
    s = select(s, 5);
    s = act(s, 'fire');
    expect(s).toMatchObject({ status: 'won', score: 33, moves: 0 });
  });
});

it('previews without mutation and rejects incomplete last-event saves', () => {
  const original = fresh();
  const selected = select(select(select(original, 0), 1), 2);
  expect(original.selected).toEqual([]);
  expect(select(selected, 3).selected).toEqual([0, 1, 2]);
  const before = JSON.stringify(selected);
  preview(selected);
  expect(JSON.stringify(selected)).toBe(before);
  expect(valid({ ...original, last: undefined })).toBe(false);
  expect(valid({ ...original, last: 42 })).toBe(false);
});
