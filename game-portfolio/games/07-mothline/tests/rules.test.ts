import { describe, it, expect } from 'vitest';
import {
  initial,
  place,
  release,
  tick,
  upgrade,
  sell,
  validGarden,
  gardens,
  routeFor,
} from '../src/rules';
describe('light routing', () => {
  it('offers twenty gardens across four route geometries', () => {
    expect(gardens).toHaveLength(20);
    expect(new Set(gardens.map((_, i) => routeFor(i)))).toEqual(
      new Set(['meadow', 'switchback', 'crosswind', 'split']),
    );
  });
  it('amber-only legacy build fails armored/shade garden families', () => {
    let losses = 0;
    for (let room = 0; room < gardens.length; room++) {
      let g = initial(room);
      g = place(place(place(g, 5, 'amber'), 6, 'amber'), 9, 'amber');
      let safety = 0;
      while (!['win', 'loss'].includes(g.status) && safety++ < 10000) {
        if (g.status === 'build') {
          if (g.lamps.length < 4) g = place(g, 10, 'amber');
          else if (g.lamps.some((l) => l.level < 3))
            g = upgrade(g, g.lamps.find((l) => l.level < 3)!.slot);
          g = release(g);
        } else g = tick(g);
      }
      if (g.status === 'loss') losses++;
    }
    expect(losses).toBeGreaterThanOrEqual(6);
  });
  it('mixed moon/prism builds clear late armor routes', () => {
    let wins = 0;
    for (const room of [6, 10, 14, 18]) {
      let g = place(place(place(initial(room), 5, 'moon'), 6, 'prism'), 9, 'amber');
      for (let safety = 0; safety < 12000 && !['win', 'loss'].includes(g.status); safety++) {
        if (g.status === 'build') {
          if (g.energy >= 3) g = upgrade(g, 6, 'beam');
          g = release(g);
        } else g = tick(g);
      }
      if (g.status === 'win') wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(2);
  });
  it('moving moths breach glass without sufficient lamps', () => {
    let g = release(place(initial(), 0, 'moon'));
    for (let n = 0; n < 5000 && g.status !== 'loss'; n++) {
      if (g.status === 'build') g = release(g);
      else g = tick(g);
    }
    expect(g.status).toBe('loss');
  });
  it('moon lamps change positions and slow flight', () => {
    const a = {
      ...initial(),
      status: 'wave' as const,
      moths: [{ id: 1, x: 0.7, y: 1, hp: 4, kind: 'scout' as const }],
    };
    const plain = tick(a),
      moon = tick({ ...a, lamps: [{ slot: 5, kind: 'moon', level: 1 }] });
    expect(moon.moths[0].x).toBeGreaterThan(plain.moths[0].x);
    expect(moon.moths[0].y).toBeLessThan(plain.moths[0].y);
  });
  it('enforces economy, bounded slots and save validation', () => {
    const g = place(initial(), 5, 'amber');
    expect(place(g, 5, 'moon')).toBe(g);
    expect(place(g, 99, 'amber')).toBe(g);
    expect(sell(g, 5).energy).toBeLessThan(initial().energy);
    expect(validGarden(g)).toBe(true);
    expect(validGarden({ ...g, lamps: [{ slot: 99, kind: 'moon', level: 1 }] })).toBe(false);
  });
});
