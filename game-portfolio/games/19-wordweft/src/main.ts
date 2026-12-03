import './style.css';
import { titleArt, ghostHand, spoolArt } from './art';
import { createApp, h, reactive, ref, computed, nextTick, type VNodeChild } from 'vue';
import {
  FAMILIES,
  DICTIONARY,
  bank,
  check,
  createWeave,
  erase,
  hint,
  makePuzzle,
  put,
  regionOf,
  seal,
  select,
  undo,
  validWeave,
  upgradeWeave,
  stageRule,
  remaining,
  completedWords,
  type Weave,
  type Puzzle,
} from './rules';
import {
  defaultAudio,
  readStored,
  registerPWA,
  Sound,
  writeStored,
  type AudioSettings,
} from './platform';
type Save = {
  version: 1;
  weave: Weave | null;
  unlocked: number;
  seals: number[];
  best: number[];
  tutorial: boolean;
  settings: AudioSettings;
  daily: Record<string, { seal: number; seconds: number }>;
  stats: { letters: number; solved: number; hints: number; remixes: number };
};
const blank = (): Save => ({
  version: 1,
  weave: null,
  unlocked: 0,
  seals: Array(120).fill(0),
  best: Array(120).fill(0),
  tutorial: false,
  settings: defaultAudio(),
  daily: {},
  stats: { letters: 0, solved: 0, hints: 0, remixes: 0 },
});
function valid(v: unknown): v is Save {
  if (!v || typeof v !== 'object') return false;
  const s = v as Save;
  return (
    s.version === 1 &&
    (s.weave === null || validWeave(s.weave)) &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= 0 &&
    s.unlocked < 120 &&
    Array.isArray(s.seals) &&
    s.seals.length === 120 &&
    s.seals.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
    Array.isArray(s.best) &&
    s.best.length === 120 &&
    s.best.every((n) => Number.isFinite(n) && n >= 0) &&
    typeof s.tutorial === 'boolean' &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    ) &&
    !!s.daily &&
    Object.values(s.daily).every(
      (d) =>
        Number.isInteger(d.seal) &&
        d.seal >= 0 &&
        d.seal <= 3 &&
        Number.isFinite(d.seconds) &&
        d.seconds >= 0,
    ) &&
    !!s.stats &&
    Object.values(s.stats).every((n) => Number.isFinite(n) && n >= 0)
  );
}
const save = reactive(readStored('wordweft-save', blank, valid, (value) => {
  if (value && typeof value === 'object' && 'weave' in value && value.weave)
    value.weave = upgradeWeave(value.weave);
  return value;
}));
const sound = new Sound(
  save.settings,
  [261.63, 329.63, 392, 523.25, 440, 392, 329.63, 293.66],
  'sine',
);
const persist = () => writeStored('wordweft-save', save);
const colors = ['#c85a32', '#2b7a78', '#1e2433'];
createApp({
  setup() {
    const screen = ref<
        'menu' | 'play' | 'pause' | 'settings' | 'book' | 'credits' | 'stats'
      >('menu'),
      back = ref('menu'),
      chapter = ref(0),
      guidance = ref(false),
      handVisible = ref(false),
      preview = ref(''),
      burst = ref(''),
      recorded = ref(false),
      busy = ref(false);
    let timer: ReturnType<typeof setInterval> | undefined,
      lastTick = 0;
    const current = computed(() => save.weave!),
      activeRegion = computed(() =>
        save.weave ? regionOf(save.weave.puzzle, save.weave.selected) : -1,
      );
    const b = (
      text: VNodeChild,
      action: () => void,
      cls = '',
      extra: Record<string, unknown> = {},
    ) =>
      h(
        'button',
        {
          type: 'button',
          class: cls,
          onPointerdown: () => {
            sound.unlock();
            if (screen.value === 'play') handVisible.value = false;
          },
          onClick: () => {
            sound.unlock();
            action();
          },
          ...extra,
        },
        [text],
      );
    const title = (label: string, control?: VNodeChild) =>
      h('header', [
        h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, 'w.'),
        h('span', label),
        control,
      ]);
    function stop() {
      if (timer) clearInterval(timer);
      timer = undefined;
      sound.stop();
    }
    function change(next: typeof screen.value) {
      stop();
      screen.value = next;
      preview.value = '';
      handVisible.value = next === 'play' && guidance.value;
      void nextTick(() => window.scrollTo(0, 0));
      if (next === 'play') {
        sound.resume();
        lastTick = Date.now();
        timer = setInterval(() => {
          if (current.value.status === 'playing') {
            const now = Date.now();
            current.value.seconds += Math.min(2, (now - lastTick) / 1000);
            lastTick = now;
            if (Math.floor(current.value.seconds) % 5 === 0) persist();
          }
        }, 1000);
      }
    }
    function start(mode: Puzzle['mode'] = 'campaign', id = save.unlocked) {
      const day = Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));
      const seed =
        mode === 'campaign' ? 0 : mode === 'daily' ? day : Math.floor(Math.random() * 999999);
      if (mode === 'daily') id = (day * 37) % 120;
      if (mode === 'remix' || mode === 'sprint') id = Math.floor(Math.random() * 120);
      save.weave = createWeave(makePuzzle(id, seed, mode));
      recorded.value = false;
      persist();
      guidance.value = !save.tutorial;
      change('play');
    }
    function win() {
      if (current.value.status !== 'won' || recorded.value) return;
      recorded.value = true;
      const w = current.value,
        n = seal(w);
      save.stats.solved++;
      save.stats.hints += w.hints;
      if (w.puzzle.mode === 'campaign') {
        save.seals[w.puzzle.id] = Math.max(save.seals[w.puzzle.id], n);
        save.unlocked = Math.max(save.unlocked, Math.min(119, w.puzzle.id + 1));
        if (!save.best[w.puzzle.id] || w.seconds < save.best[w.puzzle.id])
          save.best[w.puzzle.id] = w.seconds;
      } else if (w.puzzle.mode === 'daily') {
        const old = save.daily[String(w.puzzle.seed)];
        if (!old || n > old.seal || (n === old.seal && w.seconds < old.seconds))
          save.daily[String(w.puzzle.seed)] = { seal: n, seconds: w.seconds };
      } else save.stats.remixes++;
      persist();
      sound.tone(523.25, 0.4);
    }
    function letter(c: string) {
      preview.value = '';
      const w = current.value, before = w.moves, oldScore = w.score, oldCombo = w.combo;
      if (put(w, c)) {
        if (w.moves > before) {
          save.stats.letters++;
          guidance.value = false;
          save.tutorial = true;
        }
        if (w.score > oldScore) {
          burst.value = `+${w.score - oldScore} · ${w.combo > 1 ? 'CROSSING CHAIN' : 'WORD WOVEN'}`;
          setTimeout(() => burst.value = '', 1800);
        }
        sound.tone(261.63 * 2 ** (Math.max(0, w.combo - 1) / 12), w.combo > oldCombo ? 0.22 : 0.09);
        win();
        persist();
      }
    }
    function act(fn: (w: Weave) => unknown) {
      fn(current.value);
      preview.value = '';
      win();
      persist();
    }
    function retry() {
      save.weave = createWeave(current.value.puzzle);
      recorded.value = false;
      guidance.value = false;
      burst.value = '';
      persist();
      change('play');
    }
    function time(n: number) {
      return `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
    }
    function pause() {
      if (screen.value === 'play') {
        persist();
        change('pause');
      } else stop();
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause();
    });
    window.addEventListener('pagehide', () => {
      persist();
      stop();
    });
    window.addEventListener('beforeunload', () => {
      persist();
      stop();
      sound.dispose();
    });
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) change('menu');
    });
    function menu() {
      return [
        title(
          'THE WORDWEFT STUDIO',
          b(
            'Settings',
            () => {
              back.value = 'menu';
              change('settings');
            },
            'quiet',
            { 'data-testid': 'settings' },
          ),
        ),
        h('section', { class: 'cover-page' }, [
          h('p', { class: 'eyebrow' }, 'A DAILY PRACTICE IN WORDS'),
          h('h1', ['word', h('em', 'weft')]),
          h('p', { class: 'cover-deck' }, ['A little order.', h('br'), 'A beautiful tangle.']),
          h('div', { innerHTML: titleArt }),
          h('p', { class: 'cover-caption' }, '120 little weaves. Six books to make your own.'),
        ]),
        h('nav', { class: 'menu-actions' }, [
          b(
            [h('span', 'Begin weaving'), h('small', `WEAVE ${String(save.unlocked + 1).padStart(2, '0')} / 120`)],
            () => start(),
            'primary',
            { 'data-testid': 'new-game' },
          ),
          save.weave
            ? b(
                ['Continue your weave', h('small', save.weave.puzzle.title)],
                () => {
                  recorded.value = save.weave?.status === 'won';
                  change('play');
                },
                'secondary',
                { 'data-testid': 'continue' },
              )
            : null,
          h('div', { class: 'modes' }, [
            b(['Daily', h('small', 'Today’s shared tangle')], () => start('daily')),
            b(['Remix', h('small', 'Fresh spool arrangements')], () => start('remix')),
            b(['Sprint', h('small', 'Race your own clock')], () => start('sprint')),
          ]),
          h('div', { class: 'menu-links' }, [
            b('Puzzle book', () => {
              chapter.value = Math.floor(save.unlocked / 20);
              change('book');
            }),
            b('Your stitches', () => change('stats')),
            b('Credits', () => change('credits'), ' ', { 'data-testid': 'credits' }),
          ]),
        ]),
        h(
          'p',
          { class: 'footer' },
          `${save.seals.filter((n) => n > 0).length}/120 woven · ${save.seals.reduce((a, b) => a + b, 0)} seals collected`,
        ),
      ];
    }
    function ribbon() {
      const w = current.value;
      return h('nav', { class: 'spool-ribbon', 'aria-label': 'Letter spools' }, w.puzzle.regions.map((r, ri) => {
        const left = r.cells.filter(i => !w.board[i]).length;
        return b([
          h('span', { class: 'spool-art', innerHTML: spoolArt(colors[ri % colors.length]) }),
          h('span', { class: 'spool-name' }, String.fromCharCode(65 + ri)),
          h('small', left ? String(left).padStart(2, '0') : '✓'),
        ], () => {
          select(w, r.cells.find(i => !w.board[i]) ?? r.cells.find(i => !w.puzzle.anchors[i]) ?? r.cells[0]);
          guidance.value = false;
          persist();
        }, `spool ${activeRegion.value === ri ? 'current' : ''}`, {
          'aria-label': `Spool ${String.fromCharCode(65 + ri)}, ${left} letters left`,
          'aria-pressed': activeRegion.value === ri, 'data-spool': ri,
        });
      }));
    }
    function grid() {
      const w = current.value, p = w.puzzle;
      return h('div', { class: 'loom', 'data-width': p.width }, [
        h('div', { class: 'loom-top', 'aria-hidden': 'true' }, Array.from({length: 17}, () => h('i'))),
        h('div', {
          class: 'puzzle-grid', style: { gridTemplateColumns: `repeat(${p.width},1fr)` },
          'data-testid': 'game-board', 'aria-label': 'Crossing word puzzle',
        }, w.board.map((c, i) => {
          if (c === '#') return h('div', { key: i, class: 'blocked', 'aria-hidden': 'true' });
          const ri = regionOf(p, i), mirror = p.mirrors.findIndex(pair => pair.includes(i)),
            selected = w.selected === i, active = ri === activeRegion.value,
            ghost = selected && !c && guidance.value ? p.answer[i] : '',
            shown = selected && preview.value ? preview.value : c || ghost,
            woven = p.slots.some((slot, si) => completedWords(w).some(word => word.index === si) && slot.includes(i));
          return b([
            h('span', { class: 'region-id', style: { color: colors[ri % colors.length] } }, String.fromCharCode(65 + ri)),
            p.anchors[i] ? h('span', { class: 'rivet', 'aria-hidden': 'true' }, '◆') : null,
            mirror >= 0 ? h('span', { class: 'mirror', 'aria-hidden': 'true' }, String(mirror + 1)) : null,
            h('span', { class: `cell-letter ${ghost && !preview.value ? 'ghost-letter' : ''} ${selected && preview.value ? 'preview-letter' : ''}` }, shown),
            !c && w.notes[i]?.length ? h('span', { class: 'pencil-notes' }, w.notes[i].join(' ')) : null,
            p.restrictions[i] ? h('span', { class: 'restriction', 'aria-hidden': 'true' }, p.restrictions[i] === 'vowel' ? '•••' : '///') : null,
          ], () => {
            select(w, i);
            preview.value = '';
            persist();
          }, `letter-cell ${selected ? 'selected' : ''} ${active ? 'active-region' : ''} ${p.anchors[i] ? 'anchored' : ''} ${w.mistakes.includes(i) ? 'mistake' : ''} ${woven ? 'woven' : ''} ${ghost ? 'first-target' : ''}`, {
            key: i, 'data-cell': i,
            'aria-label': `Row ${Math.floor(i / p.width) + 1}, column ${(i % p.width) + 1}, spool ${String.fromCharCode(65 + ri)}, ${c || 'empty'}${p.anchors[i] ? ', fixed letter' : ''}${mirror >= 0 ? ', mirror ' + (mirror + 1) : ''}${p.restrictions[i] ? ', ' + p.restrictions[i] : ''}`,
            'aria-pressed': selected, disabled: w.status !== 'playing',
          });
        })),
        h('div', { class: 'loom-fringe', 'aria-hidden': 'true' }, Array.from({length: 21}, () => h('i'))),
      ]);
    }
    function panel() {
      const w = current.value, p = w.puzzle, r = p.regions[activeRegion.value],
        letters = bank(w), unique = [...new Set(r?.letters ?? [])];
      return h('section', { class: 'spool-panel' }, [
        h('div', { class: 'tray-caption' }, [
          h('span', ['SPOOL ', h('b', String.fromCharCode(65 + activeRegion.value))]),
          h('span', { class: 'crossings', 'aria-label': 'Crossing preview' }, p.slots.filter(slot => slot.includes(w.selected))
            .map(slot => slot.map(i => i === w.selected && preview.value ? preview.value : w.board[i] || '·').join('')).join(' / ')),
          b('Erase', () => act(erase), 'erase', { 'data-testid': 'erase', disabled: !w.board[w.selected] || !!p.anchors[w.selected] }),
        ]),
        h('div', { class: 'letter-tray', 'aria-label': 'Available letters' }, Array.from({ length: 8 }, (_, index) => {
          const c = unique[index];
          if (!c) return h('span', { class: 'empty-thread', 'aria-hidden': 'true' }, h('i'));
          const count = letters.filter(x => x === c).length,
            guided = guidance.value && c === p.answer[w.selected] && !w.board[w.selected];
          return b([
            h('b', c), h('small', String(count)),
            guided && handVisible.value ? h('span', { class: 'ghost-hand', innerHTML: ghostHand, 'aria-hidden': 'true' }) : null,
          ], () => letter(c), `thread-letter ${guided ? 'first-letter' : ''}`, {
            'data-letter': c, 'data-guided': guided ? 'true' : undefined,
            disabled: count === 0 || !!p.anchors[w.selected], 'aria-label': `${c}, ${count} available`,
            onPointerdown: () => {
              sound.unlock(); handVisible.value = false;
              preview.value = c;
            },
            onPointerup: () => { preview.value = ''; },
            onPointercancel: () => { preview.value = ''; },
            onPointerleave: () => { preview.value = ''; },
            onBlur: () => { preview.value = ''; },
          });
        })),
        h('div', { class: 'tools' }, [
          b([h('span', { class: 'tool-symbol', 'aria-hidden': 'true' }, '╱'), w.pencil ? 'Pen' : 'Pencil'], () => { w.pencil = !w.pencil; persist(); }, '', { 'aria-pressed': w.pencil, 'data-testid': 'pencil' }),
          b([h('span', { class: 'tool-symbol', 'aria-hidden': 'true' }, '✓'), 'Check', h('small', '−1')], () => act(check), 'check', { 'data-testid': 'check', 'aria-label': 'Check crossing, costs one stitch' }),
          b([h('span', { class: 'tool-symbol', 'aria-hidden': 'true' }, '↶'), 'Undo'], () => act(undo), '', { disabled: !w.history.length, 'data-testid': 'undo' }),
        ]),
        h('div', { class: 'hint-row' }, [
          h('span', { class: 'stitch-rule' }, w.pencil ? 'PENCIL · no stitches spent' : 'Every crossing, a word.'),
          b(busy.value ? 'Finding…' : 'Reveal a thread', () => {
            busy.value = true;
            setTimeout(() => { act(hint); guidance.value = false; busy.value = false; }, 20);
          }, 'hint', { disabled: busy.value, 'data-testid': 'hint' }),
        ]),
        h('span', { class: 'sr-only', role: 'status' }, w.message),
      ]);
    }
    function result() {
      const w = current.value, won = w.status === 'won',
        unfilled = w.board.filter(c => !c).length,
        short = unfilled || Math.max(1, w.puzzle.slots.length - completedWords(w).length);
      return h('section', { class: `result-page ${won ? 'victory' : 'unravelled'}`, 'data-testid': 'result', 'data-outcome': w.status }, [
        h('div', { class: 'result-art', innerHTML: titleArt, 'aria-hidden': 'true' }),
        h('p', { class: 'eyebrow' }, won ? 'THE LAST THREAD FALLS INTO PLACE' : 'THE THREAD RAN OUT'),
        h('h1', won ? 'Beautifully woven.' : 'So nearly woven.'),
        h('p', { class: 'result-deck' }, won ? `${stageRule(w.puzzle).name} · weave ${w.puzzle.id + 1} complete` : `${short} ${unfilled ? (short === 1 ? 'letter' : 'letters') : (short === 1 ? 'crossing' : 'crossings')} from a finished weave.`),
        h('div', { class: 'result-stats' }, [
          h('p', [h('b', String(w.score)), h('span', 'POINTS')]),
          h('p', [h('b', `×${Math.max(1, w.bestCombo)}`), h('span', 'BEST CHAIN')]),
          h('p', [h('b', won ? `+${w.bonus}` : `${completedWords(w).length}/${w.puzzle.slots.length}`), h('span', won ? 'THREAD BONUS' : 'WORDS WOVEN')]),
        ]),
        won ? h('p', { class: 'seal', 'aria-label': `${seal(w)} seals` }, '✦'.repeat(seal(w))) : h('p', { class: 'retry-note' }, 'A fresh spool. The same beautiful possibility.'),
        b(won ? w.puzzle.mode === 'campaign' && w.puzzle.id === 119 ? 'Open your finished book' : 'The next weave' : 'Try this weave again', () => {
          if (!won) retry();
          else if (w.puzzle.mode === 'campaign' && w.puzzle.id === 119) change('book');
          else start(w.puzzle.mode, w.puzzle.id + 1);
        }, 'primary', { 'data-testid': won ? 'next-stage' : 'retry' }),
        won ? h('p', { class: 'next-preview' }, `NEXT · ${stageRule(makePuzzle(Math.min(119, w.puzzle.id + 1))).name}`) : null,
        b('Back to the cover', () => change('menu'), 'text-button'),
      ]);
    }
    function play() {
      const w = current.value, stage = stageRule(w.puzzle), words = completedWords(w).length;
      return [
        title(`WEAVE ${String(w.puzzle.id + 1).padStart(2, '0')} / 120`, b('Ⅱ', () => { persist(); change('pause'); }, 'quiet pause-icon', { 'data-testid': 'pause', 'aria-label': 'Pause' })),
        w.status !== 'playing' ? result() : [
          ribbon(),
          h('div', { class: 'play-heading' }, [
            h('div', [h('p', { class: 'eyebrow' }, `BOOK ${FAMILIES[w.puzzle.family].mark} · ${stage.name}`), h('h1', FAMILIES[w.puzzle.family].name)]),
            h('div', { class: `thread-budget ${remaining(w) <= 3 ? 'low' : ''}` }, [h('strong', String(remaining(w)).padStart(2, '0')), h('span', 'STITCHES')]),
          ]),
          h('div', { class: 'weave-ledger' }, [
            h('span', `${words} / ${w.puzzle.slots.length} words`),
            h('span', { class: `combo ${w.combo > 1 ? 'lit' : ''}`, 'data-testid': 'combo' }, `×${Math.max(1, w.combo)} ${w.combo > 1 ? 'chain' : 'thread'}`),
            h('span', { class: 'score', 'data-testid': 'score' }, `${w.score} pts`),
          ]),
          h('div', { class: 'word-progress', 'aria-label': `${words} of ${w.puzzle.slots.length} words woven` }, w.puzzle.slots.map((_, i) => h('i', { class: completedWords(w).some(word => word.index === i) ? 'done' : '' }))),
          h('div', { class: 'weave-stage' }, [grid(), h('p', { class: `score-burst ${burst.value ? 'show' : ''}`, role: 'status' }, burst.value || `${stage.slack} spare stitches · word value ×${stage.wordMultiplier}`)]),
          panel(),
        ],
      ];
    }
    function book() {
      return [
        title(
          'YOUR PUZZLE BOOK',
          b('Back', () => change('menu'), 'quiet', { 'data-testid': 'back' }),
        ),
        h('section', { class: 'book-intro' }, [
          h('p', { class: 'eyebrow' }, 'SIX WAYS TO WEAVE'),
          h('h1', FAMILIES[chapter.value].name),
          h('p', FAMILIES[chapter.value].rule),
        ]),
        h(
          'div',
          { class: 'book-tabs' },
          FAMILIES.map((f, i) =>
            b(f.mark, () => (chapter.value = i), '', {
              'aria-pressed': chapter.value === i,
              'aria-label': f.name,
            }),
          ),
        ),
        h(
          'div',
          { class: 'book-grid' },
          Array.from({ length: 20 }, (_, j) => {
            const i = chapter.value * 20 + j;
            return b(
              [
                h('b', String(i + 1)),
                h(
                  'small',
                  save.seals[i]
                    ? '✦'.repeat(save.seals[i])
                    : i > save.unlocked
                      ? 'Locked'
                      : 'Ready',
                ),
              ],
              () => start('campaign', i),
              'page-tab',
              { disabled: i > save.unlocked, 'data-puzzle': i },
            );
          }),
        ),
        h(
          'p',
          { class: 'help' },
          'Finish a weave to open the next. Return to any completed puzzle for a cleaner seal. Daily and remix puzzles are always open.',
        ),
      ];
    }
    function settings() {
      return [
        title(
          'MAKE YOURSELF COMFORTABLE',
          b('Back', () => change(back.value as typeof screen.value), 'quiet', {
            'data-testid': 'back',
          }),
        ),
        h('section', { class: 'settings' }, [
          h('h1', 'Settle in.'),
          ...(['music', 'sfx', 'reducedMotion'] as const).map((k) =>
            h('label', [
              h(
                'span',
                {
                  music: 'Music in the studio',
                  sfx: 'Little stitch sounds',
                  reducedMotion: 'Reduce movement',
                }[k],
              ),
              h('input', {
                type: 'checkbox',
                checked: save.settings[k],
                'data-testid': k === 'reducedMotion' ? 'motion' : k,
                onChange: (e: Event) => {
                  save.settings[k] = (e.target as HTMLInputElement).checked;
                  sound.settings = save.settings;
                  persist();
                },
              }),
            ]),
          ),
          h(
            'p',
            'Your puzzle book is saved on this device. Offline play includes the full dictionary and all 120 puzzles. No subscription or purchases.',
          ),
          b('See the first thread again', () => {
            save.tutorial = false; start('campaign', 0);
          }),
        ]),
      ];
    }
    function stats() {
      return [
        title(
          'YOUR STITCHES',
          b('Back', () => change('menu'), 'quiet', { 'data-testid': 'back' }),
        ),
        h('section', { class: 'stats' }, [
          h(
            'h1',
            'A lovely<br>collection.'.split('<br>').map((t) => h('span', t)),
          ),
          h('div', { class: 'stats-numbers' }, [
            h('p', [h('b', String(save.stats.solved)), 'Weaves finished']),
            h('p', [h('b', String(save.stats.letters)), 'Letters placed']),
            h('p', [h('b', String(save.seals.filter((n) => n === 3).length)), 'Perfect seals']),
          ]),
          h('h2', 'Six books of progress'),
          ...FAMILIES.map((f, i) =>
            h('div', { class: 'book-progress' }, [
              h('b', f.name),
              h('span', `${save.seals.slice(i * 20, i * 20 + 20).filter((n) => n > 0).length}/20`),
              h('progress', {
                max: 60,
                value: save.seals.slice(i * 20, i * 20 + 20).reduce((a, b) => a + b, 0),
              }),
            ]),
          ),
          h('h2', 'Daily pages'),
          ...Object.entries(save.daily)
            .slice(-14)
            .reverse()
            .map(([day, r]) => h('p', `${day} · ${'✦'.repeat(r.seal)} · ${time(r.seconds)}`)),
          Object.keys(save.daily).length === 0 ? h('p', 'Your first daily page is waiting.') : null,
        ]),
      ];
    }
    return () =>
      h(
        'main',
        { class: `screen-${screen.value} ${save.settings.reducedMotion ? 'reduced-motion' : ''}` },
        screen.value === 'menu'
          ? menu()
          : screen.value === 'play'
            ? play()
            : screen.value === 'book'
                ? book()
                : screen.value === 'settings'
                  ? settings()
                  : screen.value === 'stats'
                    ? stats()
                    : screen.value === 'pause'
                      ? [
                          title('THREAD HELD SAFELY'),
                          h('section', { class: 'pause' }, [
                            h('div', { class: 'giant-spool', innerHTML: spoolArt('#c85a32') }),
                            h('h1', 'Take a breath.'),
                            h(
                              'p',
                              stageRule(current.value.puzzle).description + ' Pencil marks are free; checks and corrections spend a stitch and reset your chain.',
                            ),
                            b('Keep weaving', () => change('play'), 'primary', {
                              'data-testid': 'resume',
                            }),
                            b(
                              'Restart this weave',
                              retry,
                              'secondary',
                              { 'data-testid': 'restart' },
                            ),
                            b(
                              'Settings',
                              () => {
                                back.value = 'pause';
                                change('settings');
                              },
                              '',
                              { 'data-testid': 'settings' },
                            ),
                            b('Back to the cover', () => change('menu')),
                          ]),
                        ]
                      : [
                          title(
                            'A FEW THANK-YOUS',
                            b('Back', () => change('menu'), 'quiet', { 'data-testid': 'back' }),
                          ),
                          h('section', { class: 'credits' }, [
                            h('h1', 'Made of words.'),
                            h('div', { innerHTML: titleArt }),
                            h(
                              'p',
                              'Wordweft by Small Worlds. Original puzzle layouts, textile drawings, interface and synthesized music. Visual and genre benchmark: Knotwords.',
                            ),
                            h(
                              'p',
                              `The 120 campaign weaves use an authored everyday vocabulary. Valid answers are checked against ${DICTIONARY.size.toLocaleString()} two-to-five-letter words from ENABLE, the public-domain lexicon compiled by Alan Beale and Mendel Cooper.`,
                            ),
                            h(
                              'p',
                              'A valid alternative solution always counts. No obscure-word-only route is required: every campaign has a common-word solution.',
                            ),
                            h(
                              'a',
                              { href: './ENABLE-NOTICE.txt', target: '_blank', rel: 'noopener' },
                              'Read the original ENABLE release notice',
                            ),
                            h(
                              'p',
                              'Built independently with Vue. All content stays available offline.',
                            ),
                          ]),
                        ],
      );
  },
}).mount('#app');
registerPWA();
