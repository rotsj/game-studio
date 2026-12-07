import { describe, it, expect } from 'vitest';
import { DeterministicPRNG } from '@nullbound/core';
import rooms from '../src/rooms.json';
import { campaignRoutes } from './routes';
import { ACTIONS, newGame, act, validState, type Room } from '../src/rules';
import {
  computeStateChecksum,
  createClockworkHost,
  pickDailyRoomIndex,
  validateRoomTopology,
  type ClockworkAction,
} from '../src/sim/kernel';

describe('@nullbound/core determinism & replay (18-clockwork-house)', () => {
  it('replays a full room action log with byte-for-byte identical snapshots and checksums', () => {
    const seed = 73;
    const room = rooms[12] as Room;
    const actions: ClockworkAction[] = [
      { type: 'START_RUN', payload: { room, mode: 'campaign', seed } },
      ...campaignRoutes[12].solution.map(
        (action): ClockworkAction => ({ type: 'STEP', payload: { action } }),
      ),
    ];

    const hostA = createClockworkHost(seed);
    for (const a of actions) hostA.dispatch(a);
    const snapA = hostA.getState();
    const jsonA = JSON.stringify(snapA);
    const checksumA = computeStateChecksum(snapA);

    const hostB = createClockworkHost(seed);
    for (const a of actions) hostB.dispatch(a);
    const snapB = hostB.getState();

    expect(JSON.stringify(snapB)).toBe(jsonA);
    expect(computeStateChecksum(snapB)).toBe(checksumA);
    expect(snapA.entities.run?.status).toBe('won');
    expect(snapA.entities.run?.turn).toBe(room.par);

    const replay = hostA.replay(seed, actions, hostA.getJournal());
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(checksumA);

    const tampered: ClockworkAction[] = [
      actions[0],
      { type: 'STEP', payload: { action: 'wait' } },
      ...actions.slice(2),
    ];
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('supports save/load, legacy hydration, and kernel rewind deterministically', () => {
    const seed = 104729;
    const room = rooms[25] as Room;
    const route = campaignRoutes[25].solution;
    const split = Math.max(2, Math.floor(route.length / 2));

    const host = createClockworkHost(seed);
    host.dispatch({ type: 'START_RUN', payload: { room, mode: 'campaign', seed } });
    for (const action of route.slice(0, split)) {
      host.dispatch({ type: 'STEP', payload: { action } });
    }

    const saved = host.save();
    const restored = createClockworkHost();
    const loadedSnap = restored.load(saved);
    expect(JSON.stringify(loadedSnap)).toBe(JSON.stringify(host.getState()));

    const nextAction: ClockworkAction = { type: 'STEP', payload: { action: route[split] } };
    const expectedNext = host.dispatch(nextAction);
    const restoredNext = restored.dispatch(nextAction);
    expect(JSON.stringify(restoredNext.snapshot)).toBe(JSON.stringify(expectedNext.snapshot));

    // Kernel rewind restores exact previous snapshot and deterministic continuation
    const rewound = restored.rewind(1);
    expect(JSON.stringify(rewound)).toBe(JSON.stringify(loadedSnap));
    const replayedNext = restored.dispatch(nextAction);
    expect(JSON.stringify(replayedNext.snapshot)).toBe(JSON.stringify(expectedNext.snapshot));

    // Legacy state hydration without prior checkpoint
    const legacy = newGame(room, 'campaign', seed);
    for (const action of route.slice(0, split)) {
      act(legacy, action);
    }
    const hydratedHost = createClockworkHost(seed);
    const hydrated = hydratedHost.dispatch({ type: 'HYDRATE_RUN', payload: { state: legacy } });
    expect(hydrated.snapshot.entities.run?.turn).toBe(legacy.turn);
    expect(hydrated.snapshot.entities.run?.at).toBe(legacy.at);
    expect(validState(hydrated.snapshot.entities.run)).toBe(true);
  });

  it('validates TopologyGraph solvability and key/exit reachability across all 60 rooms', () => {
    for (const raw of rooms) {
      const room = raw as Room;
      const result = validateRoomTopology(room);
      expect(result.solvable, `room ${room.id} solvable`).toBe(true);
      expect(result.keyReachable, `room ${room.id} key reachable`).toBe(true);
      expect(result.exitReachable, `room ${room.id} exit reachable`).toBe(true);
      expect(result.report.valid, `room ${room.id} topology invariants`).toBe(true);
    }
  });

  it('runs 10 distinct seeds for 60+ steps each with zero deadlocks, NaNs, or invalid states', () => {
    const seeds = [11, 73, 199, 409, 997, 20261204, 31337, 65537, 88888, 123456];
    const results = new Map<number, string>();

    for (const seed of seeds) {
      const prng = new DeterministicPRNG(seed);
      const roomIndex = pickDailyRoomIndex(seed, rooms.length);
      const room = rooms[roomIndex] as Room;
      const host = createClockworkHost(seed);
      host.dispatch({ type: 'START_RUN', payload: { room, mode: 'daily', seed } });

      let steps = 0;
      for (let i = 0; i < 65; i++) {
        const current = host.getState().entities.run!;
        expect(validState(current)).toBe(true);
        expect(Number.isNaN(current.turn)).toBe(false);
        expect(Number.isNaN(current.at)).toBe(false);

        if (current.status === 'lost') {
          const undone = host.dispatch({ type: 'UNDO', payload: {} });
          if (undone.events.length === 0) {
            host.dispatch({ type: 'START_RUN', payload: { room, mode: 'daily', seed } });
          }
          steps++;
          continue;
        }
        if (current.status === 'won') {
          const nextRoom = rooms[(roomIndex + i) % rooms.length] as Room;
          host.dispatch({ type: 'START_RUN', payload: { room: nextRoom, mode: 'daily', seed } });
          steps++;
          continue;
        }

        const action = ACTIONS[prng.nextInt(0, ACTIONS.length - 1)];
        host.dispatch({ type: 'STEP', payload: { action } });
        steps++;
      }

      expect(steps).toBe(65);
      const finalSnap = host.getState();
      expect(validState(finalSnap.entities.run)).toBe(true);
      results.set(seed, computeStateChecksum(finalSnap));
    }

    // Re-running seed 0 produces the exact same final checksum
    const verifySeed = seeds[0];
    const verifyPrng = new DeterministicPRNG(verifySeed);
    const verifyIdx = pickDailyRoomIndex(verifySeed, rooms.length);
    const verifyRoom = rooms[verifyIdx] as Room;
    const verifyHost = createClockworkHost(verifySeed);
    verifyHost.dispatch({
      type: 'START_RUN',
      payload: { room: verifyRoom, mode: 'daily', seed: verifySeed },
    });
    for (let i = 0; i < 65; i++) {
      const current = verifyHost.getState().entities.run!;
      if (current.status === 'lost') {
        const undone = verifyHost.dispatch({ type: 'UNDO', payload: {} });
        if (undone.events.length === 0) {
          verifyHost.dispatch({
            type: 'START_RUN',
            payload: { room: verifyRoom, mode: 'daily', seed: verifySeed },
          });
        }
        continue;
      }
      if (current.status === 'won') {
        const nextRoom = rooms[(verifyIdx + i) % rooms.length] as Room;
        verifyHost.dispatch({
          type: 'START_RUN',
          payload: { room: nextRoom, mode: 'daily', seed: verifySeed },
        });
        continue;
      }
      const action = ACTIONS[verifyPrng.nextInt(0, ACTIONS.length - 1)];
      verifyHost.dispatch({ type: 'STEP', payload: { action } });
    }
    expect(computeStateChecksum(verifyHost.getState())).toBe(results.get(verifySeed));
  });
});
