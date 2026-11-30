import { describe, it, expect } from 'vitest';
import {
  start,
  move,
  endTurn,
  flare,
  validState,
  missions,
  missionFor,
  reach,
  threats,
} from '../src/rules';
import { solve, apply } from './solver';
describe('rescue, ordered relays, and heavy cargo', () => {
  it('completes all 30 operations using legal tactical actions', () => {
    for (let m = 0; m < missions.length; m++) {
      const result = solve(start(m));
      expect(result, `mission ${m + 1}`).not.toBeNull();
      let s = start(m);
      for (const a of result!.actions) s = apply(s, a);
      expect(s.status).toBe('win');
      expect(validState(s)).toBe(true);
    }
  }, 30000);
  it('offers distinct objective orders and three hazard patterns', () => {
    expect(new Set(missions.map((m) => m.objective)).size).toBe(3);
    expect(
      new Set(missions.map((m) => JSON.stringify([m.walls, m.lanterns, m.relays, m.exit, m.flood])))
        .size,
    ).toBe(30);
    expect(threats({ ...start(10), turn: 2 }).length).toBeGreaterThan(1);
    expect(threats({ ...start(20), turn: 4 }).length).toBeGreaterThan(
      threats({ ...start(20), turn: 1 }).length,
    );
  });
  it('relay missions require all numbered relays in order, then the specified dock', () => {
    const m = missionFor(1);
    let s = { ...start(1), rook: m.relays[1] };
    s = endTurn(s);
    expect(s.relayIndex).toBe(0);
    s = endTurn({ ...s, rook: m.relays[0] });
    expect(s.relayIndex).toBe(1);
    s = endTurn({ ...s, rook: m.exit });
    expect(s.status).toBe('play');
    s = endTurn({ ...s, rook: m.relays[1] });
    expect(s.relayIndex).toBe(2);
    s = endTurn({ ...s, rook: m.relays[2] });
    expect(s.relayIndex).toBe(3);
    s = endTurn({ ...s, rook: m.exit });
    expect(s.status).toBe('win');
  });
  it('heavy cargo slows even scouts and cannot leave a locked or wrong dock', () => {
    const m = missionFor(2);
    let s = endTurn({ ...start(2, 'scout'), rook: m.lanterns[0] });
    expect(s.carrying).toBe(true);
    expect(reach(s)).toBe(1);
    expect(move(s, { x: s.rook.x + 2, y: s.rook.y })).toBe(s);
    s = endTurn({ ...s, rook: m.exit });
    expect(s.rescued).toBe(0);
    s = endTurn({ ...s, rook: m.switch! });
    expect(s.doorOpen).toBe(true);
    s = endTurn({ ...s, rook: m.exit });
    expect(s.status).toBe('win');
  });
  it('scout trades one shield for longer range; waits consume the action budget', () => {
    expect(reach(start(0, 'scout'))).toBe(3);
    expect(start(0, 'scout').flares).toBe(1);
    let s = flare(start());
    expect(s.flares).toBe(1);
    for (let i = 0; i < 40; i++) s = endTurn(s);
    expect(s.status).toBe('loss');
  });
  it('validates conservation, legal positions and true objective completion', () => {
    expect(validState(start(11))).toBe(true);
    expect(validState({ ...start(), rescued: 1 })).toBe(false);
    expect(validState({ ...start(), rook: { x: NaN, y: 2 } })).toBe(false);
    expect(validState({ ...start(1), status: 'win' })).toBe(false);
    expect(validState({ ...start(), lanterns: [...start().lanterns, ...start().lanterns] })).toBe(
      false,
    );
  });
});
