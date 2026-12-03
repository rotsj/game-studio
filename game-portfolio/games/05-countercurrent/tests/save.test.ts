import { describe, it, expect } from 'vitest';
import { blank, validSave, migrateSave } from '../src/save';
import { initial, validRace } from '../src/rules';
describe('campaign persistence', () => {
  it('preserves v3 earned records without restoring incompatible physics', () => {
    const old = {
      ...blank(),
      version: 3,
      unlocked: 4,
      medals: [3, 2, 1, ...Array(15).fill(0)],
      best: [29, ...Array(17).fill(0)],
      race: { version: 3 },
      runs: 12,
    };
    const next = migrateSave(old) as ReturnType<typeof blank>;
    expect(validSave(next)).toBe(true);
    expect(next.unlocked).toBe(4);
    expect(next.medals).toEqual(old.medals);
    expect(next.race).toBe(null);
  });
  it('rejects unsafe and nonsensical live race values', () => {
    for (const bad of [
      { seed: NaN },
      { velocity: 1e90 },
      { hull: 4.5 },
      { routeHits: -1 },
      { reason: {} },
      { combo: 99 },
      { nextGate: 2.5 },
      { score: Infinity },
    ])
      expect(validRace({ ...initial(), ...bad })).toBe(false);
  });
  it('rejects corrupt records and locked campaign resumes', () => {
    expect(validSave({ ...blank(), race: initial() })).toBe(true);
    expect(validSave({ ...blank(), race: initial(17) })).toBe(false);
    for (const bad of [
      { medals: Array(18).fill(4) },
      { best: [NaN] },
      { scores: Array(18).fill(-1) },
      { selectedHull: 'bad' },
      { settings: { music: 'yes' } },
    ])
      expect(validSave({ ...blank(), ...bad })).toBe(false);
  });
});
