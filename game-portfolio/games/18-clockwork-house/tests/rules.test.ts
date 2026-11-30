import { describe, it, expect } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import rooms from '../src/rooms.json';
import {
  newGame,
  act,
  undo,
  snapshot,
  gateOpen,
  validState,
  solve,
  ACTIONS,
  type Room,
  type Action,
  type GuardKind,
} from '../src/rules';
const routes = JSON.parse(readFileSync('evidence/room-routes.json', 'utf8')) as {
  id: number;
  solution: Action[];
  par: number;
}[];
const memory = JSON.parse(readFileSync('evidence/memory-routes.json', 'utf8')) as {
  id: number;
  route: Action[];
}[];
const lab = (extra: Partial<Room> = {}): Room => ({
  id: 0,
  wing: 0,
  name: 'Mechanism fixture',
  open: Array.from({ length: 7 }, (_, y) =>
    Array.from({ length: 5 }, (_, x) => (y + 1) * 7 + x + 1),
  ).flat(),
  start: 50,
  exit: 12,
  key: 8,
  relic: 9,
  crate: -1,
  plate: -1,
  gate: -1,
  lever: -1,
  lift: -1,
  gateRule: 'none',
  gears: [],
  shadows: [],
  bell: 12,
  guards: [],
  par: 0,
  ...extra,
});
describe('the sixty rooms', () => {
  it('has60 distinct geometry/mechanism layouts and all authored guard paths remain cardinal', () => {
    expect(rooms).toHaveLength(60);
    expect(new Set(rooms.map(({ id, wing, name, par, ...r }) => JSON.stringify(r))).size).toBe(60);
    for (const r of rooms) {
      expect(validState(newGame(r as Room)), `room${r.id}`).toBe(true);
      for (const g of r.guards)
        for (let i = 0; i < g.path.length; i++) {
          const a = g.path[i],
            b = g.path[(i + 1) % g.path.length];
          expect(
            Math.abs((a % 7) - (b % 7)) + Math.abs(Math.floor(a / 7) - Math.floor(b / 7)),
          ).toBeLessThanOrEqual(1);
        }
    }
  });
  it('replays every independently solved campaign route with legal actions and no state grants', () => {
    const actions = new Set<Action>(),
      audit = [];
    for (const r of rooms) {
      const s = newGame(r as Room);
      for (const a of routes[r.id].solution) {
        actions.add(a);
        expect(act(s, a), `${r.id}:${a}`).toBe(true);
        expect(s.status).not.toBe('lost');
      }
      expect(s.status).toBe('won');
      expect(s.turn).toBe(r.par);
      expect(s.key).toBe(true);
      audit.push({
        id: r.id,
        beats: s.turn,
        memory: s.relic,
        mechanics: r.gateRule,
        guard: r.guards[0]?.kind ?? 'none',
        upper: r.exit >= 63,
      });
    }
    expect(actions.size).toBe(8);
    writeFileSync('evidence/campaign-audit.json', JSON.stringify(audit, null, 2));
  });
  it('also solves all60 memory workshops and makes memory mandatory', () => {
    expect(memory).toHaveLength(60);
    for (const r of rooms) {
      const s = newGame(r as Room, 'workshop');
      expect(memory[r.id].route).toBeTruthy();
      for (const a of memory[r.id].route) expect(act(s, a)).toBe(true);
      expect(s.status, `room${r.id}`).toBe('won');
      expect(s.relic).toBe(true);
    }
    const r = lab({ start: 11, key: 11, relic: 50 }),
      s = newGame(r, 'workshop');
    act(s, 'wait');
    act(s, 'right');
    expect(s.key).toBe(true);
    expect(s.status).toBe('active');
  });
  it('planning beats the same repeated directional input in every wing', () => {
    let won = 0,
      lost = 0;
    for (const r of rooms) {
      const s = newGame(r as Room);
      for (let n = 0; n < 100 && s.status === 'active'; n++) act(s, n % 2 ? 'right' : 'up');
      won += Number(s.status === 'won');
      lost += Number(s.status === 'lost');
    }
    expect(won).toBeLessThan(6);
    expect(lost).toBeGreaterThan(10);
  });
  it('a bounded search independently recovers early, middle and final routes', () => {
    for (const id of [0, 10, 20, 30, 40, 59]) {
      const s = newGame(rooms[id] as Room);
      const route = solve(s, 220000);
      expect(route).toBeTruthy();
      for (const a of route!) act(s, a);
      expect(s.status).toBe('won');
    }
  }, 20000);
});
describe('mechanisms with consequences', () => {
  it('a pushed crate holds the gate and undo restores the complete mechanism phase', () => {
    const s = newGame(lab({ start: 38, crate: 31, plate: 24, gate: 17, gateRule: 'plate' }));
    const prior = snapshot(s);
    expect(gateOpen(s)).toBe(false);
    act(s, 'up');
    expect(s.crate).toBe(24);
    expect(gateOpen(s)).toBe(true);
    expect(undo(s)).toBe(true);
    expect(snapshot(s)).toEqual(prior);
    expect(s.undos).toBe(1);
  });
  it('clock gates and exposed gears operate on real four-beat phases', () => {
    const s = newGame(lab({ lever: 49, gate: 17, gateRule: 'clock', gears: [50] }));
    act(s, 'interact');
    expect(gateOpen(s)).toBe(true);
    act(s, 'wait');
    expect(gateOpen(s)).toBe(false);
    act(s, 'wait');
    act(s, 'wait');
    expect(s.status).toBe('lost');
    undo(s);
    expect(s.status).toBe('active');
    expect(s.turn).toBe(3);
  });
  it('an adjacent switch powers a lift with a real separate upper floor', () => {
    const r = lab({ start: 49, lever: 42, lift: 50 });
    r.open.push(113);
    const s = newGame(r);
    act(s, 'interact');
    act(s, 'right');
    act(s, 'interact');
    expect(s.at).toBe(113);
    act(s, 'interact');
    expect(s.at).toBe(50);
  });
  it('closed lamps hide objects until opened', () => {
    const s = newGame(lab({ key: 51 }));
    act(s, 'lamp');
    act(s, 'right');
    expect(s.key).toBe(false);
    act(s, 'lamp');
    expect(s.key).toBe(true);
  });
  it('allfive keepers execute distinct movement, light or hearing behavior', () => {
    const signatures = new Set<string>();
    for (const kind of ['patrol', 'sentry', 'listener', 'lantern', 'hunter'] as GuardKind[]) {
      const s = newGame(
        lab({ start: 38, shadows: [38], guards: [{ kind, path: [17], start: 0, facing: 2 }] }),
      );
      s.lamp = false;
      act(s, 'wait');
      const quiet = [s.guards[0].at, s.guards[0].facing, s.status];
      const t = newGame(
        lab({ start: 38, shadows: [38], guards: [{ kind, path: [17], start: 0, facing: 2 }] }),
      );
      act(t, 'chime');
      signatures.add(JSON.stringify([quiet, t.guards, t.status]));
    }
    expect(signatures.size).toBe(5);
  });
  it('the Listener follows a bell away from its blocking position', () => {
    const s = newGame(lab({ guards: [{ kind: 'listener', path: [31], start: 0, facing: 2 }] }));
    act(s, 'wait');
    expect(s.guards[0].at).toBe(31);
    act(s, 'chime');
    expect(s.guards[0].at).not.toBe(31);
    expect(s.guards[0].target).toBe(12);
    expect(s.bell).toBe(4);
  });
  it('a hunter pursues light, while closing the lamp changes the chase', () => {
    const r = lab({ start: 38, guards: [{ kind: 'hunter', path: [17], start: 0, facing: 2 }] });
    const lit = newGame(r),
      dark = newGame(r);
    act(lit, 'wait');
    act(dark, 'lamp');
    expect(lit.guards[0].at).toBe(24);
    expect(dark.guards[0].at).toBe(17);
    expect(lit.status).toBe('lost');
    expect(dark.status).toBe('active');
  });
  it('save validation rejects malformed mechanisms, histories and actor state without throwing', () => {
    const s = newGame(rooms[20] as Room);
    for (const a of routes[20].solution.slice(0, 3)) act(s, a);
    expect(validState(JSON.parse(JSON.stringify(s)))).toBe(true);
    for (const edit of [
      (v: any) => (v.guards[0] = null),
      (v: any) => (v.guards[0].facing = 9),
      (v: any) => (v.room.guards[0] = null),
      (v: any) => (v.history[0].guards = [null]),
      (v: any) => (v.turn = Infinity),
      (v: any) => v.room.open.push(-1),
    ]) {
      const bad = structuredClone(s);
      edit(bad);
      expect(() => validState(bad)).not.toThrow();
      expect(validState(bad)).toBe(false);
    }
  });
  it('invalid moves consume neither beat nor undo history', () => {
    const s = newGame(lab({ start: 8 }));
    const before = snapshot(s);
    expect(act(s, 'left')).toBe(false);
    expect(snapshot(s)).toEqual(before);
    expect(s.history).toEqual([]);
    expect(ACTIONS).toHaveLength(8);
  });
});
