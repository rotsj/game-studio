import { describe, it, expect } from 'vitest';
import {
  aim,
  createGame,
  flightCheckpoint,
  launch,
  rebuild,
  restoreWithKernel,
  serializeKernel,
  step,
} from '../src/game';
import { observeContacts, type Contact } from '../src/contacts';

describe('Matter restoration and contact presentation', () => {
  for (const mode of ['campaign', 'daily'] as const) {
    it(
      mode +
        ' resumes an in-flight Overdrive after contacts at identical body positions through settlement',
      () => {
        const g = createGame(6425, mode, 19);
        g.owned.push('scatter');
        g.tool = 'scatter';
        rebuild(g);
        const shot = aim(g, 112, 430);
        const checkpoint = flightCheckpoint(g, shot.angle, shot.power, true);
        launch(g, shot.angle, shot.power, true);
        step(g, 48);
        expect(g.status).toBe('flight');
        expect(g.balls.some((b) => b.hits > 0)).toBe(true);
        const restored = restoreWithKernel(
          structuredClone(g),
          serializeKernel(g),
          JSON.parse(JSON.stringify(checkpoint)),
        );
        const a: Contact[] = [],
          b: Contact[] = [];
        observeContacts(g, (e) => a.push(e));
        observeContacts(restored, (e) => b.push(e));
        for (let i = 0; i < 190 && g.status === 'flight'; i++) {
          step(g);
          step(restored);
          expect(restored.balls).toEqual(g.balls);
        }
        expect(restored).toEqual(g);
        expect(a).toEqual(b);
        expect(g.status).not.toBe('flight');
      },
    );
  }
});

// Digests captured from the pre-remaster Matter implementation. Every tick's
// ball transforms, damaged block IDs, resulting layout, awards and ammo contribute.
import { createHash } from 'node:crypto';
describe('pre-remaster flight recordings', () => {
  for (const [sector, tool, drive, x, y, digest] of [
    [
      0,
      'drill',
      false,
      147,
      315,
      '3e75705c2954f00f0dbd800e54b6e5a362185ed21e4725981d1b15180dcbf506',
    ],
    [
      0,
      'drill',
      true,
      147,
      315,
      'c97752ee6a7d1a79d6914556a1864f294a7dc9a3cb12b591826a9180f9df31bb',
    ],
    [
      19,
      'scatter',
      true,
      112,
      430,
      '4814feea4ec1dfbc5fb4d32f4b7c7806ccdbb494b7510ac0ef262acfd5ae9359',
    ],
    [
      63,
      'magnet',
      false,
      310,
      340,
      '0f6622d484a51f32fec216f7ac989643e91d86d344c227678aca8c5bce19482b',
    ],
  ] as const) {
    it(`sector ${sector} with ${tool}, Overdrive ${drive}`, () => {
      const g = createGame(101, 'campaign', sector);
      if (tool !== 'drill') {
        g.owned.push(tool);
        g.tool = tool;
      }
      rebuild(g);
      const shot = aim(g, x, y);
      launch(g, shot.angle, shot.power, drive);
      const hash = createHash('sha256');
      let before = g.blocks.map((b) => b.hp);
      const strikes: string[] = [];
      while (g.status === 'flight') {
        step(g);
        hash.update(JSON.stringify(g.balls));
        g.blocks.forEach((b, i) => {
          if (b.hp !== before[i]) strikes.push(g.ticks + '/' + b.id + '/' + b.hp);
        });
        before = g.blocks.map((b) => b.hp);
      }
      hash.update(
        JSON.stringify({
          strikes,
          blocks: g.blocks,
          bank: g.bank,
          crystals: g.crystals,
          volley: g.volley,
          status: g.status,
        }),
      );
      expect(hash.digest('hex')).toBe(digest);
    });
  }
});

it('keeps the original in-flight save usable when its optional launch record is damaged', () => {
  const game = createGame(),
    shot = aim(game, 147, 315);
  const partial = flightCheckpoint(game, shot.angle, shot.power, false);
  launch(game, shot.angle, shot.power);
  step(game, 3);
  partial.start.blocks[0] = null as unknown as (typeof game.blocks)[number];
  expect(restoreWithKernel(game, serializeKernel(game), partial)).toEqual(game);
});
