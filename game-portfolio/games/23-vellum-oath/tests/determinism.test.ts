import { describe, expect, it } from 'vitest';
import { SCHOOLS, type School } from '../src/content';
import {
  copy,
  freshCareer,
  makeRun,
  playCard,
  endBeat,
  validCareer,
  validRun,
  type Mode,
  type Run,
} from '../src/rules';
import {
  computeStateChecksum,
  createVellumHost,
  type VellumAction,
} from '../src/sim/kernel';
import { choose, revision } from './policy';

function nextHostAction(run: Run): VellumAction {
  if (run.status === 'battle') {
    const move = choose(run);
    if (move.kind === 'play') return { type: 'PLAY_CARD', payload: { index: move.index } };
    if (move.kind === 'seal') return { type: 'SEAL_CARD', payload: { index: move.index } };
    if (move.kind === 'break') return { type: 'BREAK_LAW', payload: { index: move.index } };
    return { type: 'END_BEAT', payload: {} };
  }
  if (run.status === 'reward') {
    return { type: 'REVISE', payload: { choice: revision(run), route: 'open' } };
  }
  if (run.status === 'chapter') {
    return { type: 'CONTINUE_CHAPTER', payload: {} };
  }
  return {
    type: 'START_RUN',
    payload: {
      school: run.school,
      mode: run.mode,
      seed: (run.seed + 1) >>> 0,
      start: 0,
      ascension: run.ascension,
      day: run.day,
    },
  };
}

function assertNoNaN(value: unknown): void {
  if (typeof value === 'number') {
    expect(Number.isNaN(value)).toBe(false);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) assertNoNaN(item);
    return;
  }
  if (value && typeof value === 'object') {
    for (const entry of Object.values(value)) assertNoNaN(entry);
  }
}

describe('@nullbound/core determinism & kernel integration', () => {
  it('replays identical (seed, actionLog) sequences to byte-for-byte identical snapshots', () => {
    const seed = 20261204;
    const hostA = createVellumHost(seed);
    const actions: VellumAction[] = [
      {
        type: 'START_RUN',
        payload: { school: 'ember', mode: 'campaign', seed, start: 0, ascension: 0, day: '' },
      },
    ];
    hostA.dispatch(actions[0]);

    for (let step = 0; step < 30; step++) {
      const run = hostA.getState().entities.run!;
      const act = nextHostAction(run);
      actions.push(act);
      hostA.dispatch(act);
    }

    const finalA = hostA.getState();
    const checksumA = computeStateChecksum(finalA);

    const hostB = createVellumHost(seed);
    for (const act of actions) hostB.dispatch(act);
    const finalB = hostB.getState();

    expect(JSON.stringify(finalB)).toBe(JSON.stringify(finalA));
    expect(computeStateChecksum(finalB)).toBe(checksumA);

    const replay = hostA.replay(seed, actions, hostA.getJournal());
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(checksumA);

    const tampered: VellumAction[] = [
      actions[0],
      { type: 'END_BEAT', payload: {} },
      ...actions.slice(2),
    ];
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('persists and restores checkpoints with DeterministicPRNG continuation and tamper detection', () => {
    const seed = 77123;
    const host = createVellumHost(seed);
    host.dispatch({
      type: 'START_RUN',
      payload: { school: 'jade', mode: 'expedition', seed, start: 0, ascension: 1, day: '' },
    });

    for (let i = 0; i < 12; i++) {
      host.dispatch(nextHostAction(host.getState().entities.run!));
    }

    const saved = host.save();
    const restored = createVellumHost(1);
    const loadedSnapshot = restored.load(saved);
    expect(JSON.stringify(loadedSnapshot)).toBe(JSON.stringify(host.getState()));

    for (let i = 0; i < 12; i++) {
      const act = nextHostAction(host.getState().entities.run!);
      const stepA = host.dispatch(act);
      const stepB = restored.dispatch(act);
      expect(JSON.stringify(stepB.snapshot)).toBe(JSON.stringify(stepA.snapshot));
    }

    const envelope = JSON.parse(saved) as {
      gameId: string;
      gameVersion: string;
      checkpoint: string;
    };
    const inner = JSON.parse(envelope.checkpoint) as { prngState: number };
    const tampered = JSON.stringify({
      ...envelope,
      checkpoint: JSON.stringify({ ...inner, prngState: (inner.prngState + 1) >>> 0 }),
    });
    expect(() => createVellumHost(1).load(tampered)).toThrow();
  });

  it('supports rewind across the 64-tick checkpoint boundary with deterministic continuation', () => {
    const seed = 9001;
    const host = createVellumHost(seed);
    host.dispatch({
      type: 'START_RUN',
      payload: { school: 'iron', mode: 'campaign', seed, start: 0, ascension: 0, day: '' },
    });

    const tailActions: VellumAction[] = [];
    for (let i = 0; i < 72; i++) {
      const act = nextHostAction(host.getState().entities.run!);
      if (i >= 62) tailActions.push(act);
      host.dispatch(act);
    }

    const expectedFinal = copy(host.getState());
    const rewound = host.rewind(10);
    expect(rewound.tick).toBe(63);

    for (const act of tailActions) host.dispatch(act);
    expect(JSON.stringify(host.getState())).toBe(JSON.stringify(expectedFinal));
    expect(computeStateChecksum(host.getState())).toBe(computeStateChecksum(expectedFinal));
  });

  it('hydrates legacy saves and continues deterministically', () => {
    const legacyCareer = freshCareer();
    const legacyRun = makeRun('echo', 'campaign', 555, 0, 0, '');
    playCard(legacyRun, 0);
    endBeat(legacyRun);

    const host = createVellumHost(legacyRun.seed);
    host.dispatch({
      type: 'HYDRATE_STATE',
      payload: { career: legacyCareer, run: legacyRun },
    });

    const direct = copy(legacyRun);
    endBeat(direct);

    const { snapshot } = host.dispatch({ type: 'END_BEAT', payload: {} });
    expect(JSON.stringify(snapshot.entities.run)).toBe(JSON.stringify(direct));
  });

  it('runs 10 distinct seeds for 65+ host steps with zero deadlocks, NaNs, or replay mismatches', () => {
    const modes: Mode[] = ['campaign', 'expedition', 'daily', 'endless'];
    const seeds = [1, 7, 19, 42, 108, 256, 512, 1337, 4096, 98765];

    for (const [idx, seed] of seeds.entries()) {
      const school: School = SCHOOLS[idx % SCHOOLS.length].id;
      const mode: Mode = modes[idx % modes.length];
      const host = createVellumHost(seed);
      const actions: VellumAction[] = [
        {
          type: 'START_RUN',
          payload: {
            school,
            mode,
            seed,
            start: 0,
            ascension: idx % 3,
            day: mode === 'daily' ? '2026-12-04' : '',
          },
        },
      ];
      host.dispatch(actions[0]);

      for (let step = 0; step < 65; step++) {
        const state = host.getState();
        const act = nextHostAction(state.entities.run!);
        actions.push(act);
        const { snapshot, events } = host.dispatch(act);
        expect(events.some((e) => e.type === 'ACTION_REJECTED')).toBe(false);
        expect(validCareer(snapshot.entities.career)).toBe(true);
        expect(snapshot.entities.run).not.toBeNull();
        expect(validRun(snapshot.entities.run)).toBe(true);
        assertNoNaN(snapshot);
      }

      const replay = host.replay(seed, actions, host.getJournal());
      expect(replay.valid).toBe(true);
    }
  });
});
