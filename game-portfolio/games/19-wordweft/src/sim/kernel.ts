import {
  DeterministicPRNG, EngineHost, computeStateChecksum,
  type EngineAction, type EngineEvent, type EngineSnapshot, type GameDefinition,
  type TopologyGraph,
} from '@nullbound/core';
import {
  check, createWeave, erase, hint, makePuzzle, put, seal, select, undo,
  upgradeWeave, validWeave, type Puzzle, type Weave,
} from './rules';
import { puzzleTopology } from './topology';

export type Progress = {
  version: 1;
  weave: Weave | null;
  unlocked: number;
  seals: number[];
  best: number[];
  tutorial: boolean;
  daily: Record<string, { seal: number; seconds: number }>;
  stats: { letters: number; solved: number; hints: number; remixes: number };
  recorded: boolean;
};
export type SavedProgress = Progress & { kernel?: unknown };
export type WordweftSnapshot = EngineSnapshot<TopologyGraph | null, Progress>;
export type WordweftAction =
  | EngineAction<'START', { mode: Puzzle['mode']; id: number; seed?: number }>
  | EngineAction<'SELECT', { cell: number }>
  | EngineAction<'PUT', { letter: string }>
  | EngineAction<'STEP', { seconds: number }>
  | EngineAction<'ERASE' | 'UNDO' | 'CHECK' | 'HINT' | 'PENCIL' | 'RETRY' | 'RESET_TUTORIAL', null>
  | EngineAction<'HYDRATE', Progress>;

export const defaultProgress = (): Progress => ({
  version: 1, weave: null, unlocked: 0, seals: Array(120).fill(0), best: Array(120).fill(0),
  tutorial: false, daily: {}, stats: { letters: 0, solved: 0, hints: 0, remixes: 0 }, recorded: false,
});

export function validProgress(value: unknown): value is Progress {
  if (!value || typeof value !== 'object') return false;
  const s = value as Progress;
  return s.version === 1 && (s.weave === null || validWeave(s.weave)) &&
    Number.isInteger(s.unlocked) && s.unlocked >= 0 && s.unlocked < 120 &&
    Array.isArray(s.seals) && s.seals.length === 120 &&
    s.seals.every(n => Number.isInteger(n) && n >= 0 && n <= 3) &&
    Array.isArray(s.best) && s.best.length === 120 && s.best.every(n => Number.isFinite(n) && n >= 0) &&
    typeof s.tutorial === 'boolean' && typeof s.recorded === 'boolean' &&
    !!s.daily && typeof s.daily === 'object' && !Array.isArray(s.daily) &&
    Object.values(s.daily).every(d => !!d && Number.isInteger(d.seal) && d.seal >= 0 && d.seal <= 3 &&
      Number.isFinite(d.seconds) && d.seconds >= 0) &&
    !!s.stats && ['letters', 'solved', 'hints', 'remixes'].every(k => {
      const n = s.stats[k as keyof Progress['stats']];
      return Number.isFinite(n) && n >= 0;
    });
}

// Select fields explicitly so settings and optional checkpoints cannot enter
// simulation snapshots or recursively accumulate inside save files.
function copyProgress(source: Progress): Progress {
  const { version, weave, unlocked, seals, best, tutorial, daily, stats, recorded } = source;
  return structuredClone({ version, weave, unlocked, seals, best, tutorial, daily, stats, recorded });
}

export function upgradeProgress(value: unknown): Progress | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Progress;
  const weave = source.weave ? upgradeWeave(source.weave) : null;
  const progress = { ...source, weave, recorded: typeof source.recorded === 'boolean'
    ? source.recorded : weave?.status === 'won' };
  return validProgress(progress) ? copyProgress(progress) : null;
}

function settle(progress: Progress) {
  const w = progress.weave!;
  if (w.status !== 'won' || progress.recorded) return false;
  progress.recorded = true;
  const n = seal(w);
  progress.stats.solved++;
  progress.stats.hints += w.hints;
  if (w.puzzle.mode === 'campaign') {
    progress.seals[w.puzzle.id] = Math.max(progress.seals[w.puzzle.id], n);
    progress.unlocked = Math.max(progress.unlocked, Math.min(119, w.puzzle.id + 1));
    if (!progress.best[w.puzzle.id] || w.seconds < progress.best[w.puzzle.id])
      progress.best[w.puzzle.id] = w.seconds;
  } else if (w.puzzle.mode === 'daily') {
    const old = progress.daily[String(w.puzzle.seed)];
    if (!old || n > old.seal || (n === old.seal && w.seconds < old.seconds))
      progress.daily[String(w.puzzle.seed)] = { seal: n, seconds: w.seconds };
  } else progress.stats.remixes++;
  return true;
}

export const wordweftDefinition: GameDefinition<WordweftAction, WordweftSnapshot> = {
  id: 'wordweft', version: '1', defaultSeed: 19067,
  initialStateFactory: (seed, prng) => ({
    seed, tick: 0, topology: null, entities: defaultProgress(), flags: { randomState: prng.getState() },
  }),
  registerHandlers(kernel) {
    for (const type of ['START', 'SELECT', 'PUT', 'STEP', 'ERASE', 'UNDO', 'CHECK', 'HINT',
      'PENCIL', 'RETRY', 'RESET_TUTORIAL', 'HYDRATE'] as const) {
      kernel.registerHandler(type, (state, action, prng) => {
        let progress = copyProgress(state.entities);
        const events: EngineEvent[] = [];
        const emit = (event: string) => events.push({ type: event, data: null, tick: state.tick + 1 });
        const w = progress.weave;
        switch (action.type) {
          case 'START': {
            let { id, seed } = action.payload;
            const { mode } = action.payload;
            if (!['campaign', 'daily', 'remix', 'sprint'].includes(mode) ||
              !Number.isInteger(id) || id < 0 || id >= 120 ||
              (seed !== undefined && (!Number.isSafeInteger(seed) || seed < 0)) ||
              (mode === 'daily' && seed === undefined)) throw new Error('Invalid weave start');
            seed = mode === 'campaign' ? 0 : seed ?? prng.nextInt(0, 999998);
            prng.setState(seed);
            if (mode === 'daily') id = (seed * 37) % 120;
            if (mode === 'remix' || mode === 'sprint') id = prng.nextInt(0, 119);
            prng.setState(new DeterministicPRNG(seed + id * 7919 + 67).getState());
            progress.weave = createWeave(makePuzzle(id, seed, mode, prng));
            progress.recorded = false;
            emit('STARTED');
            break;
          }
          case 'RETRY':
            if (w) {
              // Keep the saved layout, including pre-kernel daily/remix clues.
              progress.weave = createWeave(w.puzzle);
              progress.recorded = false;
              emit('STARTED');
            }
            break;
          case 'SELECT':
            if (w && Number.isInteger(action.payload.cell)) select(w, action.payload.cell);
            break;
          case 'PUT':
            if (w) {
              const moves = w.moves;
              if (put(w, action.payload.letter)) {
                if (w.moves > moves) {
                  progress.stats.letters++;
                  progress.tutorial = true;
                }
                emit('LETTER_PLACED');
              }
            }
            break;
          case 'ERASE': if (w) erase(w); break;
          // In-game undo spends a stitch and retains banked scores. It is an
          // action, distinct from host.rewind(), which restores an entire tick.
          case 'UNDO': if (w) undo(w); break;
          case 'CHECK': if (w) check(w); break;
          case 'HINT': if (w) hint(w); break;
          case 'PENCIL': if (w) w.pencil = !w.pencil; break;
          case 'STEP':
            if (w?.status === 'playing' && Number.isFinite(action.payload.seconds))
              w.seconds += Math.max(0, Math.min(2, action.payload.seconds));
            break;
          case 'RESET_TUTORIAL': progress.tutorial = false; break;
          case 'HYDRATE':
            if (!validProgress(action.payload)) throw new Error('Invalid saved progress');
            progress = copyProgress(action.payload);
            prng.setState(progress.weave?.puzzle.seed ?? state.seed);
            emit('RESTORED');
            break;
        }
        if (['PUT', 'ERASE', 'UNDO', 'CHECK', 'HINT'].includes(action.type) &&
          progress.weave && settle(progress)) emit('WON');
        const topologyChanged = ['START', 'RETRY', 'HYDRATE'].includes(action.type);
        return {
          nextState: {
            ...state, entities: progress, flags: { randomState: prng.getState() },
            topology: topologyChanged ? progress.weave ? puzzleTopology(progress.weave.puzzle) : null : state.topology,
          },
          events,
        };
      });
    }
  },
};

export function createWordweftHost(seed = wordweftDefinition.defaultSeed) {
  const host = new EngineHost(wordweftDefinition);
  host.boot(seed);
  return host;
}

export function restoreWordweftHost(saved: SavedProgress, seed = wordweftDefinition.defaultSeed) {
  const host = createWordweftHost(seed);
  const progress = upgradeProgress(saved) ?? defaultProgress();
  if (typeof saved?.kernel === 'string') {
    try {
      const state = host.load(saved.kernel);
      if (validProgress(state.entities) && computeStateChecksum(state) === computeStateChecksum({
        ...state, entities: progress,
        topology: progress.weave ? puzzleTopology(progress.weave.puzzle) : null,
      })) return host;
    } catch { /* Preserve valid legacy progress when its optional checkpoint is damaged. */ }
  }
  host.boot(seed);
  host.dispatch({ type: 'HYDRATE', payload: progress });
  return host;
}

export function saveWordweftProgress(host: ReturnType<typeof createWordweftHost>): SavedProgress {
  return { ...copyProgress(host.getState().entities), kernel: host.save() };
}
