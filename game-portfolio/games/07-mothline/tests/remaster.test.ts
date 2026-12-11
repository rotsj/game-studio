import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { blockedSlots, initial, place, release, tick } from '../src/rules';

// Digests of every 50 ms snapshot, including the first between-wave grant,
// obtained by executing the unmodified rules at the Phase 3 branch base.
const goldens = [
  [0, 'e1cbb9526bf2efb9a7fe65532c7e9ba64cb7f6a6297d78c8ee4fbb5891626a29'],
  [4, '483d172d6b18d5d2537dcb219a08bb9e007b677657b8617e745e78f68e21560d'],
  [8, '6b28d9448ee2c7b3e100a2fddf764e312f4345b2e6b675e3f0e76bc26165136b'],
  [12, '8db66744c623d65680aa991ad1bf4f5c8ad79bcde7e09422f4063c543421178a'],
  [16, '85b3c9df1d406171cf3d670b52d5ec4dc07d43aff4b61a5d561be608a6a8ff1b'],
  [19, '9a4b406923f5e8bd8341091de14abc564f080cf581089050a9f85a2176c455a9'],
] as const;
it.each(goldens)('preserves the full baseline lured-wave history for garden %i', (id, hash) => {
  let g = initial(id);
  const open = [5, 6, 9, 10, 1, 2].filter((s) => !blockedSlots(id).includes(s));
  for (const [i, kind] of (['amber', 'moon', 'prism'] as const).entries())
    g = place(g, open[i], kind);
  g = release(g, true);
  const digest = createHash('sha256');
  const hits = new Set<string>();
  for (let n = 0; g.status === 'wave' && n < 1500; n++) {
    g = tick(g, 0.05, (c) => hits.add(c.kind));
    digest.update(JSON.stringify(g));
  }
  expect(hits.size).toBeGreaterThan(0);
  expect(digest.digest('hex')).toBe(hash);
});
