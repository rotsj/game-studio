import 'fake-indexeddb/auto';
import { openDB } from 'idb';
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

function legacyBackup() {
  const { progress } = newSave();
  const levels = { aegis: 1, volt: 1, bastion: 1, rex: 1, nightwing: 1, scrapjaw: 1 };
  const setup: Setup = { mode: 'gauntlet', squad: progress.squad, levels: progress.levels };
  const host = createBattle(setup, 1337);
  host.dispatch({ type: 'TRANSFORM', payload: 0 });
  host.dispatch({ type: 'END', payload: null });
  const snapshot = host.save();
  // Captured from the six-hero release at e3d19b0, after the same two actions.
  expect(JSON.parse(JSON.parse(snapshot).checkpoint).checksum).toBe(3197370152);
  return {
    game: 'cyber-eternal-wars',
    version: 1,
    progress: {
      version: 1,
      squad: setup.squad,
      levels: { ...levels, aegis: 2 },
      shards: 40,
      cores: 3,
      cleared: 7,
      bestWave: 4,
      bestScore: 3500,
      music: false,
      sfx: true,
    },
    battle: { setup: { ...setup, levels }, snapshot },
  };
}

describe('Cyber Eternal Wars saves', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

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

  it('migrates a live v1 gauntlet once without changing the saved battle or the current upgrade', async () => {
    const backup = legacyBackup();
    const converted = importSave(JSON.stringify(backup));
    expect(converted.progress).toMatchObject({
      ...backup.progress,
      version: 2,
      levels: { ...backup.progress.levels, aurora: 1, quarry: 1, vesper: 1 },
    });
    const checkpoint = converted.battle!;
    expect(checkpoint.setup.levels).toEqual({
      ...backup.battle.setup.levels,
      aurora: 1,
      quarry: 1,
      vesper: 1,
    });
    expect(checkpoint.snapshot).toBe(backup.battle.snapshot);
    const resumed = createBattle(checkpoint.setup, 1);
    expect(resumed.load(checkpoint.snapshot).entities.phase).toBe('enemy');
    expect(resumed.dispatch({ type: 'STEP', payload: null }).snapshot.tick).toBe(3);

    await loadSave();
    const db = await openDB(backup.game);
    try {
      await db.put('saves', JSON.stringify(backup), 'current');
      const put = vi.spyOn(IDBObjectStore.prototype, 'put');
      expect(await Promise.all([loadSave(), loadSave()])).toEqual([converted, converted]);
      expect(put).toHaveBeenCalledTimes(1);
      const stored = await db.get('saves', 'current');
      expect(JSON.parse(stored)).toEqual({ game: backup.game, version: 2, ...converted });
      expect(importSave(stored)).toEqual(converted);
    } finally {
      await db.delete('saves', 'current');
      db.close();
    }
  });

  it('keeps the original and a playable save if the migration write aborts', async () => {
    const backup = legacyBackup();
    const original = JSON.stringify({ ...backup, battle: null });
    await loadSave();
    const db = await openDB(backup.game);
    try {
      await db.put('saves', original, 'current');
      const put = IDBObjectStore.prototype.put;
      vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(function (
        this: IDBObjectStore,
        value,
        key,
      ) {
        const request = put.call(this, value, key);
        this.transaction.abort();
        return request;
      });
      const recovered = await loadSave();
      expect(recovered).toEqual(importSave(original));
      expect(await db.get('saves', 'current')).toBe(original);
      expect(await loadSave()).toEqual(recovered);
      expect(await db.get('saves', 'current')).toBe(exportSave(recovered));
    } finally {
      await db.delete('saves', 'current');
      db.close();
    }
  });

  it('rejects malformed v1 levels without replacing the original data', async () => {
    const backup = legacyBackup();
    const levels = backup.battle.setup.levels;
    const invalid = [
      { ...levels, volt: 0 },
      { ...levels, volt: undefined },
      { ...levels, aurora: 1 },
    ];
    for (const bad of invalid) {
      expect(() =>
        importSave(JSON.stringify({ ...backup, progress: { ...backup.progress, levels: bad } })),
      ).toThrow();
      expect(() =>
        importSave(
          JSON.stringify({
            ...backup,
            battle: { ...backup.battle, setup: { ...backup.battle.setup, levels: bad } },
          }),
        ),
      ).toThrow();
    }
    const original = JSON.stringify({ ...backup, battle: { ...backup.battle, snapshot: '{}' } });
    await loadSave();
    const db = await openDB(backup.game);
    try {
      await db.put('saves', original, 'current');
      await expect(loadSave()).rejects.toThrow('Invalid or incompatible backup');
      expect(await db.get('saves', 'current')).toBe(original);
    } finally {
      await db.delete('saves', 'current');
      db.close();
    }
  });

  it('restores deployed equipment independently of Hangar choices and rejects inconsistent checkpoints', () => {
    const { progress, setup } = campaign();
    progress.gear = ['flare', 'prism', 'ward'];
    progress.loadouts = { aegis: { weapon: 'prism' } };
    setup.loadouts = { aegis: { weapon: 'flare', ability: 'ward' } };
    const host = createBattle(setup, 1);
    const save = () => ({ progress, battle: { setup, snapshot: host.save() } });
    const restore = () => importSave(exportSave(save()));
    expect(restore()).toEqual(save());
    progress.gear = ['prism', 'ward'];
    expect(restore).toThrow();
    progress.gear.push('flare');
    const [aegis, , , enemy] = host.getState().entities.units;
    enemy.loadout = { weapon: 'flare' };
    expect(restore).toThrow();
    delete enemy.loadout;
    aegis.loadout = { weapon: 'prism', ability: 'ward' };
    expect(restore).toThrow();
    aegis.loadout = { weapon: 'ward' };
    expect(restore).toThrow();
    delete aegis.loadout;
    expect(restore).toThrow();
  });

  it('rejects a locked player hero in an otherwise valid checkpoint', () => {
    const { progress, setup } = campaign();
    setup.squad = ['vesper', 'volt', 'bastion'];
    const snapshot = createBattle(setup, 1).save();
    expect(() => importSave(exportSave({ progress, battle: { setup, snapshot } }))).toThrow();
  });

  it('rejects broken, foreign, or incompatible data', () => {
    const backup = JSON.parse(exportSave(newSave()));
    for (const bad of [
      '{',
      'null',
      '{}',
      JSON.stringify({ ...backup, game: 'other' }),
      JSON.stringify({ ...backup, version: 1 }),
      JSON.stringify({ ...backup, version: 3 }),
      JSON.stringify({ ...backup, progress: legacyBackup().progress }),
      ...[
        { music: 1 },
        { salvage: -1 },
        { seen: 1 },
        { gear: ['missing'] },
        { gear: ['flare', 'flare'] },
        { gear: ['flare'], loadouts: { aegis: { ability: 'flare' } } },
        { gear: [], loadouts: { aegis: { weapon: 'flare' } } },
        { gear: ['ward'], loadouts: { unknown: { ability: 'ward' } } },
        { gear: ['ward'], loadouts: { aegis: { bogus: 'ward' } } },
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
