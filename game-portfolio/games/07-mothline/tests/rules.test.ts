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
  totalMoths,
  modifierFor,
  multiplierFor,
  waveBonusFor,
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
    expect(validGarden({ ...g, lamps: [null] })).toBe(false);
    expect(validGarden({ ...g, moths: [null] })).toBe(false);
  });
  it('makes a voluntary risk wave larger and pays its resource bonus', () => {
    let g = place(initial(), 5, 'prism');
    expect(totalMoths(g, true)).toBeGreaterThan(totalMoths(g, false));
    g = release(g, true);
    for (let n = 0; n < 5000 && g.status === 'wave'; n++) g = tick(g);
    expect(g.status).toBe('build');
    expect(g.waveBonus).toBeGreaterThanOrEqual(4);
    expect(g.risk).toBe(false);
  });
  it('records a resonance chain and score for mixed moon and damage light', () => {
    const g = {
      ...initial(),
      status: 'wave' as const,
      lamps: [
        { slot: 5, kind: 'moon' as const, level: 3, branch: 'pull' as const },
        { slot: 6, kind: 'prism' as const, level: 3, branch: 'beam' as const },
      ],
      moths: [{ id: 1, x: 2.45, y: 1.9, hp: 0.01, kind: 'scout' as const }],
    };
    const next = tick(g);
    expect(next.chain).toBeGreaterThanOrEqual(2);
    expect(next.bestChain).toBe(next.chain);
    expect(next.score).toBeGreaterThan(10);
    expect(multiplierFor(20)).toBe(6);
    expect(modifierFor(19)).toBeTruthy();
  });
  it('doubles risk-wave score and preserves a peak chain after a same-tick breach', () => {
    const base = {
      ...initial(),
      status: 'wave' as const,
      lamps: [{ slot: 6, kind: 'prism' as const, level: 3, branch: 'beam' as const }],
      moths: [{ id: 1, x: 2.5, y: 1.9, hp: 0.01, kind: 'scout' as const }],
    };
    const safe = tick(base),
      risk = tick({ ...base, risk: true });
    expect(risk.score).toBe((safe.score ?? 0) * 2);
    const peak = tick({
      ...base,
      chain: 3,
      bestChain: 3,
      moths: [
        { id: 1, x: 2.5, y: 1.9, hp: 0.01, kind: 'scout' as const },
        { id: 2, x: 0, y: 4.99, hp: 4, kind: 'scout' as const },
      ],
    });
    expect(peak.chain).toBe(0);
    expect(peak.bestChain).toBeGreaterThanOrEqual(4);
  });
  it('rewards reserve light with a capped banking cascade', () => {
    const poor = waveBonusFor({ risk: false, bestChain: 0, health: 5, energy: 0 });
    const banked = waveBonusFor({ risk: false, bestChain: 0, health: 5, energy: 30 });
    expect(banked - poor).toBe(4);
  });
});
