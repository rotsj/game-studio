import { expect, it } from 'vitest';
import { blank, migrate, validProfile } from '../src/save';
import { fresh } from '../src/rules';
it('migrates prior records/settings while retiring incompatible active rules', () => {
  const p = migrate({
    version: 4,
    run: { old: true },
    wins: 3,
    best: 11,
    volumes: 8,
    settings: { music: false, sfx: true, reducedMotion: true },
  });
  expect(validProfile(p)).toBe(true);
  expect(p).toMatchObject({
    version: 5,
    run: null,
    wins: 3,
    best: 11,
    volumes: 8,
    settings: { music: false, sfx: true, reducedMotion: true },
  });
});
it('accepts a round-tripped active expedition but rejects corrupt progression', () => {
  const p = { ...blank(), run: fresh() };
  expect(validProfile(JSON.parse(JSON.stringify(p)))).toBe(true);
  expect(validProfile({ ...p, run: { ...p.run, chain: ['seed', 'seed'] } })).toBe(false);
  expect(validProfile({ ...p, bestScore: -3 })).toBe(false);
});
