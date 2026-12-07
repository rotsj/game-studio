import { describe, expect, it } from 'vitest';
import { DeterministicPRNG, computeStateChecksum } from '@nullbound/core';
import {
  beatDuration,
  createRun,
  sequence,
  songFor,
  type Run,
} from '../src/game';
import {
  createBellwetherHost,
  restoreBellwetherHost,
  type BellwetherAction,
} from '../src/sim/host';

const terminal = (run: Run) => run.phase === 'won' || run.phase === 'lost';

function sameSnapshot(left: unknown, right: unknown) {
  expect(JSON.stringify(left)).toBe(JSON.stringify(right));
}

function expectFiniteState(run: Run, rngState: number) {
  for (const value of [
    run.time,
    run.round,
    run.score,
    run.combo,
    run.bestCombo,
    run.mistakes,
    run.roundMistakes,
    run.bonus,
    run.hits,
    run.perfect,
    run.seed,
    rngState,
  ])
    expect(Number.isFinite(value)).toBe(true);
}

/** Play the public action API exactly as the UI does, without touching rule functions. */
function playPerfect(
  host: ReturnType<typeof createBellwetherHost>,
  level: number,
  daily: boolean,
): BellwetherAction[] {
  const actions: BellwetherAction[] = [{ type: 'START', payload: { level, practice: false, daily } }];
  host.dispatch(actions[0]);

  for (let step = 0; step < 8_000 && !terminal(host.getState().entities); step++) {
    let run = host.getState().entities;
    if (run.phase === 'answer') {
      const notes = sequence(run);
      const beat = beatDuration(run);
      for (const pending of [...run.pending]) {
        const note = notes[pending.note];
        if (note?.hold && run.time >= pending.started + note.hold * beat) {
          const action: BellwetherAction = { type: 'RELEASE', payload: { pad: pending.pad, offset: 0 } };
          actions.push(action);
          host.dispatch(action);
          run = host.getState().entities;
        }
      }
      for (const [index, note] of sequence(run).entries()) {
        if (
          run.judged.includes(index) ||
          run.pending.some((pending) => pending.note === index) ||
          run.time < (note.beat + 1) * beat ||
          run.time >= (note.beat + 1) * beat + 0.06
        )
          continue;
        const pads = note.chord
          ? sequence(run)
              .filter((member) => member.chord && member.beat === note.beat)
              .map((member) => member.pad)
          : [note.pad];
        for (const pad of pads) {
          if (host.getState().entities.judged.includes(index)) break;
          const action: BellwetherAction = { type: 'PRESS', payload: { pad, offset: 0 } };
          actions.push(action);
          host.dispatch(action);
        }
      }
    }
    const advance: BellwetherAction = { type: 'ADVANCE', payload: { dt: 0.05 } };
    actions.push(advance);
    host.dispatch(advance);
  }
  expect(host.getState().entities.phase).toBe('won');
  expect(host.getState().entities.mistakes).toBe(0);
  return actions;
}

function advanceToAnswer(host: ReturnType<typeof createBellwetherHost>) {
  for (let step = 0; step < 1_000 && host.getState().entities.phase !== 'answer'; step++)
    host.dispatch({ type: 'ADVANCE', payload: { dt: 0.05 } });
  expect(host.getState().entities.phase).toBe('answer');
}

describe('Bellwether nullbound simulation host', () => {
  it.each([false, true])('replays to byte-identical snapshots and rejects altered input (daily=%s)', (daily) => {
    const seed = 20261203;
    const host = createBellwetherHost(seed);
    const actions = playPerfect(host, 10, daily);
    const snapshot = host.getState();
    const journal = host.getJournal();
    expect(snapshot.entities.hits).toBeGreaterThan(0);
    expect(snapshot.entities.score).toBeGreaterThan(0);
    expect(journal.length).toBe(actions.length);
    if (daily) {
      const prng = new DeterministicPRNG(seed);
      expect(snapshot.entities.daily).toEqual({ index: prng.nextInt(0, 29), transposition: prng.nextInt(1, 3) });
      expect(snapshot.flags.rngState).toBe(prng.getState());
    }

    const replay = createBellwetherHost(seed).replay(seed, actions, journal);
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(computeStateChecksum(snapshot));

    const independentlyReplayed = createBellwetherHost(seed);
    for (const action of actions) independentlyReplayed.dispatch(action);
    sameSnapshot(independentlyReplayed.getState(), snapshot);

    const changed = actions.map((action) => ({ ...action }));
    changed[0] = { type: 'START', payload: { level: 11, practice: false, daily: false } };
    expect(createBellwetherHost(seed).replay(seed, changed, journal).valid).toBe(false);
  });

  it('saves and restores pending holds without changing the deterministic continuation', () => {
    const host = createBellwetherHost(77);
    host.dispatch({ type: 'START', payload: { level: 15, practice: false, daily: false } });
    advanceToAnswer(host);
    const run = host.getState().entities;
    const hold = sequence(run).find((note) => note.hold)!;
    while (host.getState().entities.time < (hold.beat + 1) * beatDuration(host.getState().entities))
      host.dispatch({ type: 'ADVANCE', payload: { dt: 0.05 } });
    host.dispatch({ type: 'PRESS', payload: { pad: hold.pad, offset: 0 } });
    expect(host.getState().entities.pending).toHaveLength(1);

    const restored = restoreBellwetherHost(host.getState().entities, host.save());
    sameSnapshot(restored.getState(), host.getState());
    const pending = host.getState().entities.pending[0];
    const duration = hold.hold! * beatDuration(host.getState().entities);
    while (host.getState().entities.time < pending.started + duration) {
      const action: BellwetherAction = { type: 'ADVANCE', payload: { dt: 0.05 } };
      host.dispatch(action);
      restored.dispatch(action);
    }
    const release: BellwetherAction = { type: 'RELEASE', payload: { pad: hold.pad, offset: 0 } };
    host.dispatch(release);
    restored.dispatch(release);
    sameSnapshot(restored.getState(), host.getState());
  });

  it('restores pending chords and falls back to the exact legacy daily layout on a corrupt checkpoint', () => {
    const chordHost = createBellwetherHost(88);
    chordHost.dispatch({ type: 'START', payload: { level: 10, practice: false, daily: false } });
    advanceToAnswer(chordHost);
    const chordNotes = sequence(chordHost.getState().entities).filter((note) => note.chord && note.beat === 0);
    while (chordHost.getState().entities.time < beatDuration(chordHost.getState().entities))
      chordHost.dispatch({ type: 'ADVANCE', payload: { dt: 0.05 } });
    chordHost.dispatch({ type: 'PRESS', payload: { pad: chordNotes[0].pad, offset: 0 } });
    expect(chordHost.getState().entities.pending).toHaveLength(1);
    const restoredChord = restoreBellwetherHost(chordHost.getState().entities, chordHost.save());
    restoredChord.dispatch({ type: 'PRESS', payload: { pad: chordNotes[1].pad, offset: 0 } });
    chordHost.dispatch({ type: 'PRESS', payload: { pad: chordNotes[1].pad, offset: 0 } });
    sameSnapshot(restoredChord.getState(), chordHost.getState());
    expect(chordHost.getState().entities.hits).toBe(2);

    const modernDaily = createRun(4, false, 20261130);
    const { daily: _discardDaily, ...legacyDaily } = modernDaily;
    const fallback = restoreBellwetherHost(legacyDaily, '{corrupt checkpoint');
    expect(fallback.getState().entities.daily).toBeUndefined();
    expect(songFor(fallback.getState().entities)).toEqual(songFor(legacyDaily));
    sameSnapshot(fallback.getState().entities, legacyDaily);
  });

  it('rejects invalid actions without mutating the current snapshot or journal', () => {
    const host = createBellwetherHost(4);
    host.dispatch({ type: 'START', payload: { level: 0, practice: false, daily: false } });
    const before = JSON.stringify(host.getState());
    const journalLength = host.getJournal().length;
    expect(() => host.dispatch({ type: 'ADVANCE', payload: { dt: Infinity } })).toThrow('Invalid elapsed time');
    expect(() => host.dispatch({ type: 'PRESS', payload: { pad: 3, offset: 0 } })).toThrow('Invalid bell input');
    expect(() => host.dispatch({ type: 'RELEASE', payload: { pad: 0, offset: 0.16 } })).toThrow('Invalid bell input');
    expect(JSON.stringify(host.getState())).toBe(before);
    expect(host.getJournal()).toHaveLength(journalLength);
  });

  it('rewinds across a 64-step history checkpoint and reproduces the abandoned future', () => {
    const host = createBellwetherHost(5);
    host.dispatch({ type: 'START', payload: { level: 0, practice: false, daily: false } });
    for (let step = 0; step < 72; step++) host.dispatch({ type: 'ADVANCE', payload: { dt: 0.01 } });
    const after = host.getState();
    const rewound = host.rewind(70);
    expect(rewound.tick).toBeLessThan(after.tick);
    const resumed = host.dispatch({ type: 'ADVANCE', payload: { dt: 0.01 } }).snapshot;
    expect(resumed.tick).toBe(rewound.tick + 1);
    for (let step = 1; step < 70; step++) host.dispatch({ type: 'ADVANCE', payload: { dt: 0.01 } });
    sameSnapshot(host.getState(), after);
  });

  it('completes every authored phrase and ten seeded daily phrases without deadlocks', () => {
    for (let level = 0; level < 30; level++) {
      const host = createBellwetherHost(level + 1);
      const actions = playPerfect(host, level, false);
      expect(actions.filter((action) => action.type === 'ADVANCE').length).toBeGreaterThan(50);
      expectFiniteState(host.getState().entities, host.getState().flags.rngState);
    }
    for (let seed = 1; seed <= 10; seed++) {
      const host = createBellwetherHost(seed);
      const actions = playPerfect(host, 4, true);
      expect(actions.filter((action) => action.type === 'ADVANCE').length).toBeGreaterThan(50);
      expectFiniteState(host.getState().entities, host.getState().flags.rngState);
    }
  });
});
