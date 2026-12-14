import { create } from 'zustand';
import { createBattle, validAction } from '../game/combat';
import { reward } from '../game/progression';
import { loadSave, writeSave, newSave, type Save } from '../game/storage';
import type { Action, Battle, Mode, Progress, Setup } from '../game/types';
import { audio } from '../engine/AudioEngine';

type Screen = Mode | 'home' | 'hangar' | 'battle';
interface State {
  screen: Screen;
  save: Save;
  ready: boolean;
  notice: string;
  paused: boolean;
  battle: Battle | null;
  busy: boolean;
  earned: { shards: number; cores: number };
  initialize(): Promise<void>;
  navigate(screen: Screen): void;
  replace(save: Save): void;
  update(progress: Progress): void;
  deploy(setup: Setup): void;
  resume(): void;
  act(action: Action): void;
}

// Keep the kernel and its journal out of React. Render only committed game states.
// UI timers can advance cinematics, but every move goes through the same host.
let host: ReturnType<typeof createBattle> | undefined;
let pending = Promise.resolve();
export const useGameStore = create<State>((set, get) => ({
  screen: 'home',
  save: newSave(),
  ready: false,
  notice: '',
  paused: false,
  busy: false,
  battle: null,
  earned: { shards: 0, cores: 0 },
  async initialize() {
    try {
      const save = await loadSave();
      set({ save });
    } catch {
      set({ notice: 'Save could not be opened. Check your storage or import a backup.' });
    }
    audio.configure(get().save.progress);
    set({ ready: true });
  },
  navigate(screen) {
    host = undefined;
    set({ screen, paused: false, busy: false, battle: null });
  },
  replace(save) {
    set({ save });
    audio.configure(save.progress);
    // Preserve ordering when two taps arrive during one IndexedDB transaction.
    pending = pending
      .then(() => writeSave(save))
      .catch(() => {
        set({ notice: 'Cannot save on this device. Export a backup from Settings.' });
      });
  },
  update(progress) {
    get().replace({ ...get().save, progress });
  },
  deploy(setup) {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
    host = createBattle(setup, seed);
    get().replace({ ...get().save, battle: { setup, snapshot: host.save() } });
    set({
      battle: host.getState().entities,
      screen: 'battle',
      busy: false,
      paused: false,
      earned: { shards: 0, cores: 0 },
    });
  },
  resume() {
    const checkpoint = get().save.battle;
    if (!checkpoint) return;
    try {
      host = createBattle(checkpoint.setup, 1);
      const battle = host.load(checkpoint.snapshot).entities;
      set({
        screen: 'battle',
        battle,
        paused: false,
        busy: false,
        earned: { shards: 0, cores: 0 },
      });
    } catch {
      set({ notice: 'This battle could not be restored. Your squad is still available.' });
    }
  },
  act(action) {
    const { save, battle, busy, paused } = get();
    if (!host || !battle || !save.battle || busy || paused || !validAction(battle, action)) return;
    const next = host.dispatch(action).snapshot.entities;
    const finished = next.phase === 'won' || next.phase === 'lost';
    const progress = reward(save.progress, next);
    const earned = {
      shards: progress.shards - save.progress.shards,
      cores: progress.cores - save.progress.cores,
    };
    get().replace({
      progress,
      battle: finished ? null : { setup: save.battle.setup, snapshot: host.save() },
    });
    set({ battle: next, busy: !!next.last, earned });
  },
}));
