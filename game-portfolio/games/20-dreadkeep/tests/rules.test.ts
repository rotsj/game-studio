import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { STAGES, TOOLS, HEROES } from '../src/content';
import { createRun, freshCareer, validCareer, validRun } from '../src/rules';
import { campaign, defend } from './policy';
describe('Dreadkeep campaign', () => {
  it('has distinct authored content and valid new states', () => {
    expect(TOOLS).toHaveLength(36);
    expect(HEROES).toHaveLength(22);
    expect(STAGES).toHaveLength(90);
    expect(
      new Set(
        STAGES.map(({ floors, entry, blocked, waves, goalType, biome }) =>
          JSON.stringify({ floors, entry, blocked, waves, goalType, biome }),
        ),
      ).size,
    ).toBe(90);
    const c = freshCareer();
    expect(validCareer(c)).toBe(true);
    expect(validRun(createRun(c))).toBe(true);
  });
  it('plays a legal campaign without granted currencies', () => {
    const r = campaign();
    writeFileSync('evidence/campaign-balanced.json', JSON.stringify(r, null, 2));
    expect(r.rows).toHaveLength(90);
    expect(r.rows.every((r) => r.phase === 'won')).toBe(true);
    expect(r.c.coins).toBeGreaterThanOrEqual(0);
  }, 120000);
  it('loses without defenses', () => {
    const g = createRun(freshCareer());
    const r = defend(g, 300, 'idle');
    expect(r.phase).toBe('lost');
  });
});
