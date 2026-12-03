import { describe, expect, it } from 'vitest';
import { blank, migrateSave, validSave } from '../src/save';

describe('Rookwake save boundary', () => {
  it('accepts a fresh state that can resume a watch', () => {
    expect(validSave(blank())).toBe(true);
  });

  it('migrates prior schemas without trusting an incompatible active mission', () => {
    const migrated = migrateSave({
      version: 4,
      unlocked: 99,
      medals: [3, -5, 8, 'nope'],
      settings: { music: true, sfx: false, reducedMotion: true },
      state: { invalid: 'legacy state' },
    });
    expect(validSave(migrated)).toBe(true);
    if (validSave(migrated)) {
      expect(migrated.unlocked).toBeLessThan(migrated.medals.length);
      expect(migrated.medals.slice(0, 4)).toEqual([3, 0, 3, 0]);
      expect(migrated.settings).toEqual({ music: true, sfx: false, reducedMotion: true });
      expect(migrated.state.mission).toBe(0);
    }
  });

  it('rejects malformed, incomplete, and impossible saves', () => {
    expect(validSave(null)).toBe(false);
    expect(validSave({ version: 5 })).toBe(false);
    const corrupt = blank();
    corrupt.state.health = 99;
    expect(validSave(corrupt)).toBe(false);
    const ahead = blank();
    ahead.state.mission = 1;
    expect(validSave(ahead)).toBe(false);
  });
});
