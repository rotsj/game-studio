import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cards, fresh, play, createBrambleAtlasHost, bossIndex, valid } from '../src/rules';

const manifest = JSON.parse(
  readFileSync('../../../asset-production/bramble-atlas/remaster/visuals.json', 'utf8'),
) as {
  file: string;
  sha256: string;
  width: number;
  height: number;
  frames: number;
}[];
describe('field plates and rule binding', () => {
  it('ships each original master and its hand mount with the recorded checksum', () => {
    for (const card of cards) {
      expect(manifest.find((a) => a.file === 'plates/card-' + card.id + '.webp')).toMatchObject({
        width: 768,
        height: 1152,
        frames: 1,
      });
      expect(manifest.some((a) => a.file === 'plates/hand-' + card.id + '.webp')).toBe(true);
    }
    for (const art of manifest) {
      expect(
        createHash('sha256')
          .update(readFileSync('public/' + art.file))
          .digest('hex'),
      ).toBe(art.sha256);
    }
  });
  it('dispatches every illustrated card with the exact rule outcome against all four guardians', () => {
    for (let guardian = 0; guardian < 4; guardian++) {
      for (const card of cards) {
        const run = {
          ...fresh(100 + guardian),
          encounter: 2,
          hand: [card.id],
          energy: 4,
          foe: 40,
          maxFoe: 40,
        };
        expect(valid(run)).toBe(true);
        expect(bossIndex(run)).toBe(guardian);
        const host = createBrambleAtlasHost({ run });
        const expected = play(run, card.id);
        const actual = host.dispatch({ type: 'PLAY_CARD', payload: { id: card.id } });
        expect(actual.snapshot.entities).toEqual(expected);
        expect(actual.events[0].data).toMatchObject({
          id: card.id,
          changed: true,
          bloom: expected.lastBloom,
        });
      }
    }
  });
});
