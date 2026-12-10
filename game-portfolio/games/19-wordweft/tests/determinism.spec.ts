import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import {
  createWordweftHost, restoreWordweftHost, saveWordweftProgress,
  type WordweftAction,
} from '../src/sim/kernel';
import { createWeave, makePuzzle, validWeave } from '../src/rules';

const start = (host: ReturnType<typeof createWordweftHost>, id = 0, seed = 7109) =>
  host.dispatch({ type: 'START', payload: { mode: 'remix', id, seed } });

function nextAnswerAction(host: ReturnType<typeof createWordweftHost>): WordweftAction[] {
  const weave = host.getState().entities.weave!;
  const cell = weave.board.findIndex((letter, index) => !letter && !weave.puzzle.anchors[index]);
  if (cell < 0) return [{ type: 'RETRY', payload: null }];
  return [
    { type: 'SELECT', payload: { cell } },
    { type: 'PUT', payload: { letter: weave.puzzle.answer[cell] } },
  ];
}

function actionLog(seed = 7109, steps = 72) {
  const host = createWordweftHost(seed);
  const actions: WordweftAction[] = [{ type: 'START', payload: { mode: 'remix', id: 0, seed } }];
  host.dispatch(actions[0]);
  while (actions.length < steps) {
    const next = nextAnswerAction(host);
    for (const action of next) {
      if (actions.length >= steps) break;
      host.dispatch(action);
      actions.push(action);
    }
  }
  return { host, actions };
}

function assertFiniteState(value: unknown): void {
  if (typeof value === 'number') {
    expect(Number.isFinite(value)).toBe(true);
  } else if (Array.isArray(value)) {
    value.forEach(assertFiniteState);
  } else if (value instanceof Map) {
    for (const [key, entry] of value) { assertFiniteState(key); assertFiniteState(entry); }
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach(assertFiniteState);
  }
}

describe('Wordweft nullbound kernel', () => {
  it('preserves all 120 pre-migration campaign layouts and winning states byte-for-byte', () => {
    const finals = [];
    const host = createWordweftHost(19);
    for (let id = 0; id < 120; id++) {
      host.dispatch({ type: 'START', payload: { mode: 'campaign', id } });
      const puzzle = host.getState().entities.weave!.puzzle;
      for (let cell = 0; cell < puzzle.answer.length; cell++) {
        if (puzzle.answer[cell] === '#' || puzzle.anchors[cell]) continue;
        host.dispatch({ type: 'SELECT', payload: { cell } });
        host.dispatch({ type: 'PUT', payload: { letter: puzzle.answer[cell] } });
      }
      expect(host.getState().entities.weave!.status).toBe('won');
      finals.push(host.getState().entities.weave);
    }
    // SHA-256 of all full winning Weave snapshots captured from the previous
    // implementation, including each puzzle's complete layout and score.
    expect(createHash('sha256').update(JSON.stringify(finals)).digest('hex'))
      .toBe('fd8a4059bb4875ea85c3414d96ddbbf2dbc76030206fa4a08c32d4131e6310a3');
  });

  it('replays an action journal to an identical serialized snapshot and rejects tampering', () => {
    const { host, actions } = actionLog(7171);
    const initialSeed = 7171;
    const replay = host.replay(initialSeed, actions, host.getJournal());
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBeDefined();

    const second = createWordweftHost(initialSeed);
    for (const action of actions) second.dispatch(action);
    expect(second.save()).toBe(host.save());
    expect(second.getState()).toEqual(host.getState());

    const firstPut = actions.findIndex(action => action.type === 'PUT');
    const tampered = actions.slice();
    tampered[firstPut] = { type: 'PUT', payload: { letter: 'Z' } };
    expect(host.replay(initialSeed, tampered, host.getJournal()).valid).toBe(false);

    const mixed: WordweftAction[] = [
      { type: 'START', payload: { mode: 'daily', id: 0, seed: 20261204 } },
      { type: 'STEP', payload: { seconds: 1 } },
      { type: 'PENCIL', payload: null },
      { type: 'PUT', payload: { letter: 'A' } },
      { type: 'PENCIL', payload: null },
      { type: 'CHECK', payload: null },
    ];
    const daily = createWordweftHost(initialSeed);
    for (const action of mixed) daily.dispatch(action);
    expect(daily.replay(initialSeed, mixed, daily.getJournal()).valid).toBe(true);
  });

  it('restores checkpoints, random streams, and a rewind across the 64-action boundary', () => {
    const { host, actions } = actionLog(7301, 75);
    const saved = saveWordweftProgress(host);
    const restored = restoreWordweftHost(saved, 7301);
    expect(restored.save()).toBe(host.save());

    // A new remix consumes the restored host PRNG, so this catches a checkpoint
    // that only restores state while losing the random stream.
    const next: WordweftAction = { type: 'START', payload: { mode: 'remix', id: 1 } };
    host.dispatch(next);
    restored.dispatch(next);
    expect(restored.save()).toBe(host.save());

    const replayHost = createWordweftHost(7301);
    for (const action of actions) replayHost.dispatch(action);
    const beforeRewind = replayHost.getState();
    replayHost.rewind(12);
    const replayed = actions.slice(0, -12);
    const expected = createWordweftHost(7301);
    for (const action of replayed) expected.dispatch(action);
    expect(replayHost.getState()).toEqual(expected.getState());
    for (const action of actions.slice(-12)) replayHost.dispatch(action);
    expect(replayHost.getState()).toEqual(beforeRewind);
  });

  it('handles pencil, erase, undo, checks, hints, timers, scoring and terminal settlement through actions', () => {
    const host = createWordweftHost();
    start(host, 3, 7403);
    const cell = host.getState().entities.weave!.selected;
    const letter = host.getState().entities.weave!.puzzle.answer[cell];
    host.dispatch({ type: 'PENCIL', payload: null });
    host.dispatch({ type: 'PUT', payload: { letter } });
    expect(host.getState().entities.weave!.board[cell]).toBe('');
    expect(host.getState().entities.weave!.notes[cell]).toContain(letter);
    host.dispatch({ type: 'PENCIL', payload: null });
    host.dispatch({ type: 'PUT', payload: { letter } });
    host.dispatch({ type: 'UNDO', payload: null });
    expect(host.getState().entities.weave!.board[cell]).toBe('');
    host.dispatch({ type: 'PUT', payload: { letter } });
    const movesBeforeErase = host.getState().entities.weave!.moves;
    host.dispatch({ type: 'ERASE', payload: null });
    expect(host.getState().entities.weave!.board[cell]).toBe('');
    expect(host.getState().entities.weave!.moves).toBe(movesBeforeErase + 1);
    host.dispatch({ type: 'HINT', payload: null });
    host.dispatch({ type: 'CHECK', payload: null });
    host.dispatch({ type: 'STEP', payload: { seconds: 99 } });
    expect(host.getState().entities.weave!.seconds).toBe(2);
    expect(host.getState().entities.stats.letters).toBeGreaterThan(0);
    expect(host.getState().entities.weave!.hints).toBeGreaterThanOrEqual(1);

    // Finish a real game and prove a duplicate terminal action never awards it twice.
    while (host.getState().entities.weave!.status === 'playing') {
      for (const action of nextAnswerAction(host)) host.dispatch(action);
    }
    const solved = host.getState().entities.stats.solved;
    host.dispatch({ type: 'CHECK', payload: null });
    expect(host.getState().entities.stats.solved).toBe(solved);
    expect(host.getState().entities.recorded).toBe(true);
  });

  // Each independent simulation gets the normal test budget and identifies its seed.
  it.each(Array.from({ length: 10 }, (_, index) => index + 1))(
    'has no deadlock or non-finite state through sixty progressing turns for seed %i',
    (seed) => {
      const runtimeSeed = seed * 103, host = createWordweftHost(runtimeSeed);
      const actions: WordweftAction[] = [{ type: 'START', payload: { mode: 'remix', id: seed, seed: runtimeSeed } }];
      host.dispatch(actions[0]);
      let progressingTurns = 0, wins = 0, guard = 0;
      while (progressingTurns < 60 && guard++ < 400) {
        if (host.getState().entities.weave!.status !== 'playing') {
          expect(host.getState().entities.weave!.status).toBe('won');
          wins++;
          const retry: WordweftAction = { type: 'RETRY', payload: null };
          host.dispatch(retry); actions.push(retry); assertFiniteState(host.getState());
          continue;
        }
        for (const action of nextAnswerAction(host)) {
          const beforeMoves = host.getState().entities.weave!.moves;
          host.dispatch(action); actions.push(action); assertFiniteState(host.getState());
          if (action.type === 'PUT') {
            expect(host.getState().entities.weave!.moves).toBe(beforeMoves + 1);
            progressingTurns++;
          }
        }
      }
      expect(guard).toBeLessThan(400);
      expect(progressingTurns).toBe(60);
      expect(wins).toBeGreaterThanOrEqual(2);
      expect(host.replay(runtimeSeed, actions, host.getJournal()).valid).toBe(true);
    },
  );

  it('keeps valid legacy progress when its optional checkpoint is corrupt or stale', () => {
    // Use a real host-created weave, then remove fields introduced by the prior
    // scoring migration to exercise the existing legacy upgrade path.
    const host = createWordweftHost();
    host.dispatch({ type: 'START', payload: { mode: 'campaign', id: 0, seed: 0 } });
    const progress = saveWordweftProgress(host);
    const old = structuredClone(progress) as Record<string, unknown>;
    const weave = old.weave as Record<string, unknown>;
    for (const key of ['score', 'combo', 'bestCombo', 'rewarded', 'bonus', 'budgetAllowance']) delete weave[key];
    old.kernel = '{not a checkpoint';
    const restored = restoreWordweftHost(old as never);
    expect(restored.getState().entities.weave).not.toBeNull();
    expect(restored.getState().entities.weave!.puzzle).toEqual(makePuzzle(0));

    const newer = saveWordweftProgress(host);
    const changed = structuredClone(newer);
    changed.weave!.moves = 3;
    changed.weave!.seconds = 9;
    const stale = restoreWordweftHost(changed);
    expect(stale.getState().entities.weave!.moves).toBe(3);
    expect(stale.getState().entities.weave!.seconds).toBe(9);
  });

  it('rejects malformed legacy generated puzzles without throwing during recovery', () => {
    const legacy = createWeave(makePuzzle(9, 9191, 'remix')) as unknown as Record<string, unknown>;
    const puzzle = legacy.puzzle as Record<string, unknown>;
    puzzle.regions = [{ cells: null, letters: ['A'] }];
    expect(validWeave(legacy)).toBe(false);
    const progress = { ...saveWordweftProgress(createWordweftHost()), weave: legacy, kernel: '{invalid' };
    expect(() => restoreWordweftHost(progress as never)).not.toThrow();
    expect(restoreWordweftHost(progress as never).getState().entities.weave).toBeNull();
  });
});
