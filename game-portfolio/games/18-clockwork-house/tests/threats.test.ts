import { describe, it, expect } from 'vitest';
import {
  act,
  exitUnlocked,
  newGame,
  visibleThreatTiles,
  type Room,
  type GuardKind,
} from '../src/rules';
import rooms from '../src/rooms.json';
function hall(kind: GuardKind) {
  const room: Room = {
    ...(rooms[0] as Room),
    open: [14, 15, 16, 17, 18, 19, 20],
    shadows: [18],
    start: 20,
    crate: -1,
    gate: -1,
    guards: [{ kind, path: [15], start: 0, facing: 1 }],
  };
  return newGame(room);
}
describe('committed keeper strip', () => {
  it('ends at the real wall or crate and ignores a Listener', () => {
    const s = hall('patrol');
    expect([...visibleThreatTiles(s)]).toEqual([16, 17, 18]);
    s.crate = 17;
    expect([...visibleThreatTiles(s)]).toEqual([16]);
    s.crate = -1;
    s.room.open = s.room.open.filter((n) => n !== 17);
    expect([...visibleThreatTiles(s)]).toEqual([16]);
    expect([...visibleThreatTiles(hall('listener'))]).toEqual([]);
  });
  it('agrees with a stationary patrol capture for each candidate floor and lamp state', () => {
    for (const kind of ['patrol', 'lantern', 'listener'] as const)
      for (const lamp of [true, false]) {
        const base = hall(kind);
        base.lamp = lamp;
        const danger = visibleThreatTiles(base);
        for (const at of [16, 17, 18, 19]) {
          const s = structuredClone(base);
          s.at = at;
          act(s, 'wait');
          expect(s.status === 'lost').toBe(danger.has(at));
        }
      }
  });
});

it('shows an open door only when the simulation accepts the exit in that mode', () => {
  for (const mode of ['campaign', 'workshop', 'daily'] as const)
    for (const key of [true, false])
      for (const relic of [true, false]) {
        const state = newGame(rooms[0] as Room, mode);
        Object.assign(state, { at: state.room.exit, key, relic });
        const open = exitUnlocked(state);
        act(state, 'wait');
        expect(open).toBe(state.status === 'won');
      }
});
