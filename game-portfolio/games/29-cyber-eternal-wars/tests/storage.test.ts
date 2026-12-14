import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBattle } from '../src/game/combat';
import { exportSave, importSave, loadSave, newSave, writeSave } from '../src/game/storage';
import type { Setup } from '../src/game/types';

function campaign() {
  const { progress } = newSave();
  const setup: Setup = {
    mode: 'campaign',
    stage: 1,
    levels: progress.levels,
    squad: progress.squad,
  };
  const host = createBattle(setup, 1337);
  host.dispatch({ type: 'TRANSFORM', payload: 0 });
  return { progress, host, setup };
}

describe('Cyber Eternal Wars saves', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('stores the latest snapshot atomically with progression and publishes only the arcade badge', async () => {
    const setItem = vi.fn();
    vi.stubGlobal('localStorage', { setItem });
    expect(await loadSave()).toEqual(newSave());
    const { progress, host, setup } = campaign();
    const save = {
      progress: {
        ...progress,
        music: false,
        bestScore: 4650,
        bestWave: 4,
        cleared: 6,
        shards: 25,
        cores: 4,
      },
      battle: { setup, snapshot: host.save() },
    };
    await Promise.all([writeSave(newSave()), writeSave(save)]);
    expect(await loadSave()).toEqual(save);
    expect(setItem).toHaveBeenLastCalledWith(
      'cyber-eternal-wars-summary',
      JSON.stringify({ bestScore: 4650, stage: 7 }),
    );

    setItem.mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    await writeSave({ ...save, battle: null });
    expect(await loadSave()).toEqual({ ...save, battle: null });
  });

  it('preserves Nullbound enemy actions and the next draw through a JSON round trip', () => {
    const { progress, host, setup } = campaign();
    host.dispatch({ type: 'END', payload: null });
    const save = importSave(exportSave({ progress, battle: { setup, snapshot: host.save() } }));
    const restored = createBattle(save.battle!.setup, 1);
    expect(restored.load(save.battle!.snapshot)).toEqual(host.getState());
    for (let i = 0; i < 10 && host.getState().entities.phase === 'enemy'; i++) {
      const action = { type: 'STEP', payload: null } as const;
      expect(restored.dispatch(action)).toEqual(host.dispatch(action));
    }
    expect(restored.getState().entities.phase).toBe('player');
    expect(restored.save()).toEqual(host.save());
  });

  it('reconstructs seeded gauntlet foes and configured skirmishes', () => {
    const { progress } = newSave();
    const { squad, levels } = progress;
    const setups: Setup[] = [
      { mode: 'gauntlet', squad, levels },
      { mode: 'skirmish', squad, levels, enemies: ['aegis', 'volt', 'rex'], difficulty: 'prime' },
    ];
    for (const setup of setups) {
      const host = createBattle(setup, 1982);
      const save = { progress, battle: { setup, snapshot: host.save() } };
      expect(importSave(exportSave(save))).toEqual(save);
    }
  });

  it('rejects broken, foreign, or incompatible data', () => {
    const backup = JSON.parse(exportSave(newSave()));
    for (const bad of [
      '{',
      'null',
      '{}',
      JSON.stringify({ ...backup, game: 'other' }),
      JSON.stringify({ ...backup, version: 2 }),
      ...[
        { music: 1 },
        { cleared: 16 },
        { bestScore: -1 },
        { levels: {} },
        { squad: ['rex', 'rex', 'volt'] },
      ].map((patch) => JSON.stringify({ ...backup, progress: { ...backup.progress, ...patch } })),
    ]) {
      expect(() => importSave(bad)).toThrow('Invalid or incompatible backup');
    }
  });

  it('rejects an incomplete deck or missing enemy intent before a turn can resume', () => {
    const { progress, host, setup } = campaign();
    const battle = host.getState().entities;
    const load = () =>
      importSave(exportSave({ progress, battle: { setup, snapshot: host.save() } }));
    const deck = battle.deck;
    battle.deck = [];
    expect(load).toThrow('Invalid or incompatible backup');
    battle.deck = deck;
    host.dispatch({ type: 'END', payload: null });
    host.getState().entities.units[3].intent = null;
    expect(load).toThrow('Invalid or incompatible backup');
  });

  it('rejects corrupt checkpoints, mismatched setups, and invalid card owners', () => {
    const { progress, host, setup } = campaign();
    const snapshot = host.save();
    // Build an intact engine checkpoint with an impossible game state.
    host.getState().entities.hand[0].owner = 42;
    for (const battle of [
      { setup, snapshot: snapshot.replace('"checkpoint"', '"missing"') },
      { setup: { ...setup, squad: [...setup.squad].reverse() }, snapshot },
      { setup, snapshot: host.save() },
    ]) {
      expect(() => importSave(exportSave({ progress, battle }))).toThrow(
        'Invalid or incompatible backup',
      );
    }
  });
});
