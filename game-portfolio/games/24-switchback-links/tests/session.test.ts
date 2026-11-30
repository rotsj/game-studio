import { describe, it, expect } from 'vitest';
import { freshSession, validSession, dailyHoles, bankScore, buy, equip } from '../src/session';
describe('clubhouse session', () => {
  it('creates a bounded versioned career with three distinct starter clubs', () => {
    const s = freshSession();
    expect(validSession(s)).toBe(true);
    expect(new Set(s.bag).size).toBe(3);
    expect(s.scores).toHaveLength(48);
  });
  it('pays only medal improvement deltas and records best standard and alternate scores', () => {
    const s = freshSession();
    bankScore(s, 0, 6, 3, false);
    expect(s.coins).toBe(1);
    bankScore(s, 0, 2, 3, false);
    expect(s.coins).toBe(3);
    bankScore(s, 0, 2, 3, false);
    expect(s.coins).toBe(3);
    bankScore(s, 0, 4, 3, true);
    expect(s.scores[0]).toBe(2);
    expect(s.altScores[0]).toBe(4);
  });
  it('uses a deterministic six-hole UTC daily and enforces bag ownership', () => {
    expect(dailyHoles('2030-01-02')).toEqual(dailyHoles('2030-01-02'));
    expect(dailyHoles('2030-01-02')).toHaveLength(6);
    const s = freshSession();
    s.coins = 20;
    expect(buy(s, 'skip', 18)).toBe(true);
    expect(equip(s, 1, 'skip')).toBe(true);
    expect(equip(s, 2, 'skip')).toBe(false);
  });
  it('rejects incomplete or malicious persisted sessions', () => {
    expect(validSession(null)).toBe(false);
    expect(validSession({ ...freshSession(), scores: Array(47).fill(0) })).toBe(false);
    expect(
      validSession({
        ...freshSession(),
        active: {
          mode: 'daily',
          hole: 99,
          daily: 'no',
          dailyIndex: 9,
          bag: [],
          strokes: -1,
          startedAt: 0,
        },
      }),
    ).toBe(false);
    expect(validSession({ ...freshSession(), unlocked: ['draw', 'draw'] })).toBe(false);
  });
  it('accepts a legitimate saved gate collision but rejects invalid ball state', () => {
    const s = freshSession();
    s.active = {
      mode: 'career',
      hole: 0,
      daily: '2030-01-02',
      dailyIndex: 0,
      bag: [...s.bag],
      tech: 'draw',
      alt: false,
      clock: 10,
      dailyTotal: 0,
      strokes: 1,
      startedAt: 1,
      ball: {
        x: 10,
        y: 10,
        vx: 1,
        vy: 1,
        strokes: 1,
        wet: false,
        holed: false,
        skips: 0,
        waterPass: false,
        last: 'gate',
        resting: false,
      },
    };
    expect(validSession(s)).toBe(true);
    s.active.ball!.last = 'exploit';
    expect(validSession(s)).toBe(false);
  });
});
