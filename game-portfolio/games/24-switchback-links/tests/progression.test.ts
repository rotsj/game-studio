import { describe, expect, it } from 'vitest';
import { TECHNIQUES, shot, simulate } from '../src/rules';
import { freshSession, validSession, buy, equip, bankScore } from '../src/session';
describe('bag progression', () => {
  it('uses the live bounded session bag and rejects locked techniques', () => {
    const p = freshSession();
    expect(p.bag).toHaveLength(3);
    expect(equip(p, 3, 'draw')).toBe(false);
    expect(equip(p, 0, 'windcut')).toBe(false);
  });
  it('uses the live medal economy and only buys earned sidegrades', () => {
    const p = freshSession();
    expect(buy(p, 'skip', 18)).toBe(false);
    for (let i = 0; i < 6; i++) bankScore(p, i, 1, 2, false);
    expect(p.coins).toBe(18);
    expect(buy(p, 'skip', 18)).toBe(true);
    expect(equip(p, 1, 'skip')).toBe(true);
    expect(p.bag[1]).toBe('skip');
  });
  it('gives every technique a different physical result', () => {
    const results = new Set(
      TECHNIQUES.map((t) => {
        const b = simulate(
          {
            id: 40,
            terrain: 'wind',
            tee: 26,
            cup: 274,
            par: 3,
            wind: 0.1,
            gate: 100,
            teeY: 380,
            cupY: 78,
            zones: [],
            gates: [],
            alt: { x: 1, y: 1 },
          },
          0.5,
          0.8,
          t,
        );
        return `${Math.round(b.x)}:${Math.round(b.y)}:${b.wet}`;
      }),
    );
    expect(results.size).toBe(TECHNIQUES.length);
  });
  it('accepts a roundtripped live save and rejects corrupted data', () => {
    const p = freshSession();
    expect(validSession(JSON.parse(JSON.stringify(p)))).toBe(true);
    expect(validSession({ v: 2, coins: 3, unlocked: [], bag: [], medals: [] })).toBe(false);
    expect(
      shot(
        {
          id: 0,
          terrain: 'fairway',
          tee: 1,
          cup: 2,
          par: 2,
          wind: 0,
          gate: 1,
          teeY: 3,
          cupY: 2,
          zones: [],
          gates: [],
          alt: { x: 1, y: 1 },
        },
        0,
        0.5,
        'brake',
      ).vx,
    ).toBe(0);
  });
});
