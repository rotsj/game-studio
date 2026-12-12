import { test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { TOOLS, HEROES } from '../src/content';
import { CAPTIVES } from '../src/wardrobe';
import { verifyReplay } from '../src/replay';
import { createRun, freshCareer, release } from '../src/rules';
import atlas from '../public/theatre/frames.json';
import ui from '../public/theatre/portraits.json';
import sounds from '../public/theatre/sound/cues.json';
import recorded from './fixtures/november-daily.json';

test('all selectable tools, rescue roles and wardrobe guests have registered prints', () => {
  const keys = [
    ...TOOLS.flatMap((t) => [t.id + '-idle', t.id + '-action']),
    ...HEROES.flatMap((h) =>
      ['walk-0', 'walk-1', 'walk-2', 'walk-3', 'attack', 'hit', 'escape'].map(
        (s) => `${h.id}-${s}`,
      ),
    ),
    ...CAPTIVES.map((c) => 'guest-' + c.id),
  ];
  for (const key of keys) expect(atlas.frames).toHaveProperty(key);
  expect(Object.keys(ui)).toHaveLength(TOOLS.length + HEROES.length + CAPTIVES.length);
  expect(new Set(Object.values(atlas.frames)).size).toBe(Object.keys(atlas.frames).length);
  for (const t of TOOLS) expect(sounds).toHaveProperty(t.id);
  for (const id of Object.keys(sounds))
    expect(readFileSync(`public/theatre/sound/${id}.ogg`).subarray(0, 4).toString()).toBe('OggS');
});
test('release preserves the scheduled opening six and the pre-remaster daily scorebook recording', () => {
  const game = createRun(freshCareer());
  const party = [...game.stage.waves[0]];
  expect(party.filter((id) => id === 'runner')).toHaveLength(3);
  expect(party.filter((id) => id === 'squire')).toHaveLength(3);
  expect(release(game)).toBe(true);
  expect(game.stage.waves[0]).toEqual(party);
  expect([game.spawn, game.stats.kills, game.heroes.length]).toEqual([0, 0, 0]);
  expect(verifyReplay(recorded)).toEqual({
    seed: 20261130,
    score: 7237,
    seconds: 64,
    kills: 42,
    crown: true,
  });
});
