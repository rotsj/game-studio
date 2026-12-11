import { describe, it, expect } from 'vitest';
import { HOLES, shot, tick, previewPath, type Technique } from '../src/rules';

// Fixed endpoints from the pre-remaster rules, with the moving gate already
// 78 ticks into its cycle. These fixtures also pin the predictor's step phase.
const fixtures = [
  [8, 'draw', 0.48, 0, 104, 63.0290515886344, 130.90551137245788, false],
  [24, 'draw', 0.38, 0.52, 139, 270.01738506494735, 41.22574757589362, false],
  [32, 'bank', 0.48, 0.78, 121, 255.21677036026256, 225.98857028599033, false],
  [16, 'skip', 0.38, 0, 122, 52, 48.145564900712394, false],
  [0, 'draw', 0.48, 0.52, 104, 247.5005641240616, 66.82268450883491, true],
] as const;
describe('recorded pulls against the original clock', () => {
  for (const [id, tech, power, angle, frames, x, y, holed] of fixtures)
    it('hole ' + (id + 1), () => {
      const h = HOLES[id],
        b = shot(h, angle, power, tech as Technique);
      let ticks = 0,
        seenGate = false,
        waterPass = false;
      while (!b.resting && !b.holed && !b.wet && ticks < 1200) {
        tick(b, h, tech, (78 + ticks) / 60);
        ticks++;
        seenGate ||= b.last === 'gate';
        waterPass ||= b.waterPass;
      }
      expect(ticks).toBe(frames);
      expect(b.x).toBeCloseTo(x, 10);
      expect(b.y).toBeCloseTo(y, 10);
      expect(b.holed).toBe(holed);
      expect(b.strokes).toBe(1);
      expect(b.wet).toBe(false);
      expect(seenGate).toBe(id === 32);
      expect(waterPass).toBe(id === 16);
      const forecast = previewPath(h, angle, power, tech, undefined, false, 78 / 60, 1200);
      expect(forecast.end.x).toBeCloseTo(b.x, 10);
      expect(forecast.end.y).toBeCloseTo(b.y, 10);
    });
});
