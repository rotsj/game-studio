import { describe, it, expect } from 'vitest';
import { start, move, endTurn, missions, preview, validState, threats, medal } from '../src/rules';
import { solve, apply } from './solver';
describe('Rookwake campaign', () => {
  it('has eighteen distinct, solvable charts', () => {
    expect(missions).toHaveLength(18);
    for (let i = 0; i < missions.length; i++) {
      const result = solve(start(i));
      expect(result, `chart ${i + 1}`).not.toBeNull();
      let s = start(i);
      for (const action of result!.actions) s = apply(s, action);
      expect(s.status).toBe('win');
      expect(validState(s)).toBe(true);
    }
  }, 30000);
  it('teaches the first chain through its bright opening and banks spare tide moves', () => {
    let s = start();
    expect(preview(s, { x: 2, y: 3 })).toMatchObject({
      legal: true,
      pickup: true,
      chain: 1,
      danger: false,
      gain: 100,
    });
    s = move(s, { x: 2, y: 3 });
    s = move(s, { x: 4, y: 3 });
    s = move(s, { x: 4, y: 1 });
    expect(s).toMatchObject({ chain: 3, bestChain: 3, ward: 1, score: 600 });
    s = move(s, { x: 4, y: 0 });
    expect(s).toMatchObject({ status: 'win', score: 750, lastGain: 150 });
    expect(medal(s)).toBe(3);
  });
  it('makes chains an earned resource and preserves risk', () => {
    let s = start(6);
    s = { ...s, rook: { x: 2, y: 3 }, lanterns: [{ x: 2, y: 3 }], chain: 2 };
    const before = s.health;
    s = endTurn(s);
    expect(s.health).toBeLessThanOrEqual(before);
    const won = {
      ...start(),
      status: 'win' as const,
      lanterns: [],
      rook: { x: 4, y: 0 },
      health: 3,
      bestChain: 3,
      turn: 4,
      bonusTurns: 1,
    };
    expect(medal(won)).toBe(3);
  });
  it('has escalating visible hazard fields', () => {
    expect(threats(start()).length).toBe(0);
    expect(threats(start(7)).length).toBe(4);
    expect(threats(start(13)).length).toBeGreaterThan(6);
  });
  it('breaks an unwarded chain before resolving a dangerous lantern, while a ward preserves and refreshes it', () => {
    const base = { ...start(6), lanterns: [{ x: 2, y: 2 }], chain: 2, bestChain: 2 };
    const struck = move(base, { x: 2, y: 2 });
    expect(struck).toMatchObject({ health: 2, chain: 1, bestChain: 2, ward: 0, lastGain: 100 });
    expect(preview(base, { x: 2, y: 2 })).toMatchObject({ chain: 1, gain: 100 });
    const shielded = move({ ...base, ward: 1 }, { x: 2, y: 2 });
    expect(shielded).toMatchObject({ health: 3, chain: 3, bestChain: 3, ward: 1, lastGain: 300 });
    expect(preview(base, { x: 3, y: 4 })).toMatchObject({
      legal: false,
      chain: 0,
      gain: 0,
      win: false,
    });
  });
  it('rejects impossible saves and leaves terminal states immutable', () => {
    expect(validState(start(10))).toBe(true);
    const s = start(),
      bad = move(s, { x: 3, y: 4 });
    expect(bad).toBe(s);
    expect(validState({ ...start(), rescued: 1 })).toBe(false);
    expect(validState({ ...start(), status: 'win' })).toBe(false);
    expect(validState({ ...start(), lanterns: [...start().lanterns, ...start().lanterns] })).toBe(
      false,
    );
    expect(
      validState({
        ...start(),
        lanterns: [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
          { x: 2, y: 2 },
        ],
      }),
    ).toBe(false);
    expect(validState({ ...start(), health: 0 })).toBe(false);
    expect(validState({ ...start(), turn: 99, status: 'play' })).toBe(false);
    const win = move(move(move(move(start(), { x: 2, y: 3 }), { x: 4, y: 3 }), { x: 4, y: 1 }), {
      x: 4,
      y: 0,
    });
    expect(move(win, { x: 4, y: 1 })).toBe(win);
    expect(endTurn(win)).toBe(win);
  });
});
