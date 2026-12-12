import './style.css';
import { ghostHand } from './art';
import {
  icon,
  bobbin,
  selvedge,
  threads,
  token,
  burstArt,
  type Icon,
} from './textile';
import { StudioSound, type Cue } from './studio-sound';
import './studio.css';
import {
  createApp,
  h,
  reactive,
  ref,
  computed,
  nextTick,
  type VNodeChild,
} from 'vue';
import {
  FAMILIES,
  DICTIONARY,
  bank,
  makePuzzle,
  regionOf,
  seal,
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
  writeStored,
  type AudioSettings,
} from './platform';
import {
  defaultProgress,
  restoreWordweftHost,
  upgradeProgress,
  validProgress,
  type SavedProgress,
  type WordweftAction,
} from './sim/kernel';
type Save = SavedProgress & { settings: AudioSettings };
const blank = (): Save => ({ ...defaultProgress(), settings: defaultAudio() });
function valid(v: unknown): v is Save {
  if (!validProgress(v)) return false;
  const s = v as Save;
  return (
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    )
  );
}
const stored = readStored('wordweft-save', blank, valid, (value) => {
  const progress = upgradeProgress(value);
  return progress ? { ...(value as Save), ...progress } : value;
});
// Entropy and wall-clock readings stay at the browser boundary. The host owns
// all subsequent random draws, transitions, and serializable game progress.
const host = restoreWordweftHost(
  stored,
  crypto.getRandomValues(new Uint32Array(1))[0],
);
const save = reactive<Save>({
  ...stored,
  ...structuredClone(host.getState().entities),
});
const sound = new StudioSound(save.settings);
const persist = () => {
  save.kernel = host.save();
  return writeStored('wordweft-save', save);
};
function dispatch(action: WordweftAction) {
  const result = host.dispatch(action);
  const progress = result.snapshot.entities;
  if (action.type === 'STEP' && save.weave && progress.weave) {
    // The host advances the original clock. Updating just its displayed value
    // keeps a quiet non-Sprint loom out of Vue's per-second redraw path.
    save.weave.seconds = progress.weave.seconds;
  } else {
    Object.assign(save, structuredClone(progress));
  }
  return result.events;
}
const glyph = (name: Icon) =>
  h('span', { class: 'glyph', innerHTML: icon(name), 'aria-hidden': 'true' });
const sampler = (book: number, cls = '') =>
  h('img', {
    class: 'sampler ' + cls,
    src: './studio/book-' + (book + 1) + '.webp',
    width: 512,
    height: 512,
    alt: '',
  });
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
      busy = ref(false),
      feedback = ref({ cell: -1, type: '', reason: '', seq: 0 });
    let burstTimer: ReturnType<typeof setTimeout>;
    let hintTimer: ReturnType<typeof setTimeout>;
    let timer: ReturnType<typeof setInterval> | undefined,
      lastTick = 0;
    const current = computed<Readonly<Weave>>(() => save.weave!),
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
        h('span', {
          class: 'brand-mark',
          'aria-hidden': 'true',
          innerHTML: icon('weave'),
        }),
        h('span', label),
        control,
      ]);
    function stop() {
      if (timer) clearInterval(timer);
      timer = undefined;
      sound.stop();
    }
    function change(next: typeof screen.value) {
      if (timer) clearInterval(timer);
      timer = undefined;
      if (next !== 'play') sound.stop();
      clearTimeout(hintTimer);
      busy.value = false;
      clearTimeout(burstTimer);
      burst.value = '';
      feedback.value = { cell: -1, type: '', reason: '', seq: 0 };
      screen.value = next;
      preview.value = '';
      handVisible.value = next === 'play' && guidance.value;
      void nextTick(() => {
        window.scrollTo(0, 0);
        const focus =
          next === 'pause'
            ? '[data-testid=resume]'
            : next === 'play'
              ? '.letter-cell.selected, [data-testid=retry], [data-testid=next-stage]'
              : 'main header button';
        document
          .querySelector<HTMLElement>(focus)
          ?.focus({ preventScroll: true });
      });
      if (next === 'play') {
        if (current.value.status === 'playing') {
          sound.enter(current.value.puzzle.family);
          sound.cue('page');
        }
        lastTick = Date.now();
        timer = setInterval(() => {
          if (current.value.status === 'playing') {
            const now = Date.now();
            dispatch({
              type: 'STEP',
              payload: { seconds: (now - lastTick) / 1000 },
            });
            lastTick = now;
            if (
              current.value.puzzle.mode === 'sprint' &&
              Math.floor(current.value.seconds) % 10 === 0
            )
              sound.cue('sprint');
            if (Math.floor(current.value.seconds) % 5 === 0) persist();
          }
        }, 1000);
      }
    }
    function start(mode: Puzzle['mode'] = 'campaign', id = save.unlocked) {
      const day = Number(
        new Date().toISOString().slice(0, 10).replaceAll('-', ''),
      );
      dispatch({
        type: 'START',
        payload: {
          mode,
          id: Math.min(119, id),
          seed: mode === 'daily' ? day : undefined,
        },
      });
      persist();
      guidance.value = !save.tutorial;
      change('play');
    }
    function finishFeedback(cue: Cue, effect: string, reason: string) {
      const w = current.value;
      feedback.value = {
        cell: w.selected,
        type: effect,
        reason,
        seq: feedback.value.seq + 1,
      };
      if (w.status === 'playing') {
        sound.cue(cue);
        if (remaining(w) === 3 && effect !== 'note') sound.cue('low');
      } else {
        sound.settle();
        sound.cue(w.status);
        void nextTick(() =>
          document
            .querySelector<HTMLElement>('.result-page .primary')
            ?.focus({ preventScroll: true }),
        );
      }
    }
    function letter(c: string) {
      preview.value = '';
      const w = current.value,
        oldScore = w.score;
      const events = dispatch({ type: 'PUT', payload: { letter: c } });
      const next = current.value;
      if (events.some((event) => event.type === 'LETTER_PLACED')) {
        if (!next.pencil) guidance.value = false;
        if (next.score > oldScore) {
          burst.value = `+${next.score - oldScore} · ${next.combo > 1 ? 'CROSSING CHAIN' : 'WORD WOVEN'}`;
          clearTimeout(burstTimer);
          burstTimer = setTimeout(() => (burst.value = ''), 1800);
        }
        finishFeedback(
          next.pencil
            ? 'pencil'
            : next.score > oldScore
              ? 'cross'
              : w.board[w.selected]
                ? 'correct'
                : 'place',
          next.pencil ? 'note' : next.score > oldScore ? 'cross' : 'place',
          next.pencil ? 'Pencil mark · no stitch spent' : next.message,
        );
      } else {
        const rule = next.puzzle.restrictions[next.selected];
        finishFeedback(
          'knot',
          'knot',
          next.puzzle.anchors[next.selected]
            ? 'This rivet holds a fixed letter.'
            : !bank(next).includes(c)
              ? 'That letter is unavailable on this spool.'
              : rule
                ? next.message
                : 'Choose a different available letter for this cell.',
        );
      }
      persist();
    }
    function act(type: 'ERASE' | 'UNDO' | 'CHECK' | 'HINT' | 'PENCIL') {
      const before = current.value.moves;
      dispatch({ type, payload: null });
      preview.value = '';
      const w = current.value;
      if (type === 'PENCIL') {
        guidance.value = false;
        finishFeedback(
          w.pencil ? 'pencil' : 'pen',
          'tool',
          w.pencil
            ? 'Pencil marks are free.'
            : 'Pen places a letter for one stitch.',
        );
      } else {
        const snag =
          (type === 'HINT' && w.moves === before) ||
          (type === 'CHECK' && w.mistakes.length > 0);
        const cue = (
          {
            ERASE: 'erase',
            UNDO: 'undo',
            CHECK: 'check',
            HINT: 'hint',
          } as const
        )[type];
        finishFeedback(
          snag ? 'knot' : cue,
          snag ? 'knot' : cue,
          type === 'ERASE' ? 'Thread cleared.' : w.message,
        );
      }
      persist();
    }
    function retry() {
      dispatch({ type: 'RETRY', payload: null });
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
    window.addEventListener('keydown', (event) => {
      if (
        screen.value !== 'play' ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.repeat
      )
        return;
      if (event.key === 'Escape') {
        event.preventDefault();
        pause();
        return;
      }
      const w = current.value;
      if (w.status !== 'playing') return;
      const button = document.activeElement;
      if (
        button instanceof HTMLElement &&
        !button.closest('.letter-cell,.thread-letter') &&
        button !== document.body
      )
        return;
      if (/^[a-z]$/i.test(event.key)) {
        event.preventDefault();
        sound.unlock();
        letter(event.key.toUpperCase());
      } else if (event.key.startsWith('Arrow')) {
        const step = (
          {
            ArrowUp: -w.puzzle.width,
            ArrowDown: w.puzzle.width,
            ArrowLeft: -1,
            ArrowRight: 1,
          } as Record<string, number>
        )[event.key];
        if (!step) return;
        event.preventDefault();
        let cell = w.selected;
        do {
          if (
            (step === 1 && cell % w.puzzle.width === w.puzzle.width - 1) ||
            (step === -1 && cell % w.puzzle.width === 0)
          )
            return;
          cell += step;
        } while (w.board[cell] === '#');
        if (cell < 0 || cell >= w.board.length) return;
        document
          .querySelector<HTMLButtonElement>('[data-cell="' + cell + '"]')
          ?.click();
        document
          .querySelector<HTMLElement>('[data-cell="' + cell + '"]')
          ?.focus({ preventScroll: true });
      }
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
          sampler(Math.floor(save.unlocked / 20), 'cover-art'),
          h('div', { class: 'cover-type' }, [
            h('p', { class: 'eyebrow' }, 'A CROSSING-WORD PUZZLE'),
            h('h1', ['Word', h('em', 'weft')]),
            h(
              'p',
              { class: 'cover-caption' },
              'Weave letters into words, across and down.',
            ),
          ]),
        ]),
        h('nav', { class: 'menu-actions' }, [
          b(
            [
              h('span', 'Begin weaving'),
              h(
                'small',
                `WEAVE ${String(save.unlocked + 1).padStart(2, '0')} / 120`,
              ),
            ],
            () => start(),
            'primary',
            { 'data-testid': 'new-game' },
          ),
          save.weave
            ? b(
                ['Continue your weave', h('small', save.weave.puzzle.title)],
                () => {
                  change('play');
                },
                'secondary',
                { 'data-testid': 'continue' },
              )
            : null,
          h('div', { class: 'modes' }, [
            b(['Daily', h('small', 'Today’s shared tangle')], () =>
              start('daily'),
            ),
            b(['Remix', h('small', 'Fresh spool arrangements')], () =>
              start('remix'),
            ),
            b(['Sprint', h('small', 'Race your own clock')], () =>
              start('sprint'),
            ),
          ]),
          h('div', { class: 'menu-links' }, [
            b('Puzzle book', () => {
              chapter.value = Math.floor(save.unlocked / 20);
              change('book');
            }),
            b('Your stitches', () => change('stats')),
            b('Credits', () => change('credits'), ' ', {
              'data-testid': 'credits',
            }),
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
      return h(
        'nav',
        { class: 'spool-ribbon', 'aria-label': 'Letter spools' },
        w.puzzle.regions.map((r, ri) => {
          const left = r.cells.filter((i) => !w.board[i]).length;
          return b(
            [
              h('span', { class: 'spool-art', innerHTML: bobbin(ri) }),
              h('span', { class: 'spool-name' }, String.fromCharCode(65 + ri)),
              h('small', left ? String(left).padStart(2, '0') : '✓'),
            ],
            () => {
              dispatch({
                type: 'SELECT',
                payload: {
                  cell:
                    r.cells.find((i) => !w.board[i]) ??
                    r.cells.find((i) => !w.puzzle.anchors[i]) ??
                    r.cells[0],
                },
              });
              sound.cue('select');
              guidance.value = false;
              feedback.value.reason = '';
              persist();
            },
            `spool ${activeRegion.value === ri ? 'current' : ''}`,
            {
              'aria-label': `Spool ${String.fromCharCode(65 + ri)}, ${left} letters left`,
              'aria-pressed': activeRegion.value === ri,
              'data-spool': ri,
            },
          );
        }),
      );
    }
    // Held input only changes these two readouts. Keeping their reactive
    // renders local avoids rebuilding every spool, cell and ledger row.
    const SelectedFace = (props: { letter: string; ghost: string }) =>
      h(
        'span',
        {
          class: [
            'cell-letter',
            {
              'preview-letter': !!preview.value,
              'ghost-letter': !!props.ghost && !preview.value,
            },
          ],
        },
        preview.value || props.letter || props.ghost,
      );
    const CrossingPreview = () => {
      const w = current.value;
      const runs = w.puzzle.slots
        .filter((slot) => slot.includes(w.selected))
        .map((slot) =>
          slot
            .map((i) =>
              i === w.selected && preview.value
                ? preview.value
                : w.board[i] || '·',
            )
            .join(''),
        );
      return h(
        'span',
        { class: 'crossings', 'aria-label': 'Crossing preview' },
        runs.join(' / '),
      );
    };
    function grid() {
      const w = current.value,
        p = w.puzzle,
        finished = new Set(completedWords(w).flatMap((word) => word.slot));
      return h('div', { class: 'loom', 'data-width': p.width }, [
        h(
          'div',
          { class: 'loom-top', 'aria-hidden': 'true' },
          Array.from({ length: 17 }, () => h('i')),
        ),
        h(
          'div',
          {
            class: 'puzzle-grid',
            style: { gridTemplateColumns: `repeat(${p.width},1fr)` },
            'data-testid': 'game-board',
            'aria-label': 'Crossing word puzzle',
          },
          w.board.map((c, i) => {
            if (c === '#')
              return h('div', {
                key: i,
                class: 'blocked',
                'aria-hidden': 'true',
              });
            const ri = regionOf(p, i),
              mirror = p.mirrors.findIndex((pair) => pair.includes(i)),
              selected = w.selected === i,
              active = ri === activeRegion.value,
              ghost = selected && !c && guidance.value ? p.answer[i] : '',
              woven = finished.has(i);
            return b(
              [
                h('span', {
                  class: 'cell-binding',
                  innerHTML: selvedge(ri),
                  'aria-hidden': 'true',
                }),
                h('span', { class: 'region-id' }, String.fromCharCode(65 + ri)),
                p.anchors[i]
                  ? h(
                      'span',
                      { class: 'rivet', 'aria-hidden': 'true' },
                      glyph('rivet'),
                    )
                  : null,
                mirror >= 0
                  ? h(
                      'span',
                      { class: 'mirror', 'aria-hidden': 'true' },
                      String(mirror + 1),
                    )
                  : null,
                feedback.value.cell === i && feedback.value.type === 'cross'
                  ? h('span', {
                      key: 'burst' + feedback.value.seq,
                      innerHTML: burstArt,
                      class: 'cell-flourish',
                    })
                  : null,
                selected
                  ? h(SelectedFace, {
                      key: feedback.value.seq,
                      letter: c,
                      ghost,
                    })
                  : h('span', { class: 'cell-letter' }, c),
                !c && w.notes[i]?.length
                  ? h('span', { class: 'pencil-notes' }, [
                      glyph('pencil'),
                      w.notes[i].join(' '),
                    ])
                  : null,
                p.restrictions[i]
                  ? h(
                      'span',
                      { class: 'restriction', 'aria-hidden': 'true' },
                      glyph(
                        p.restrictions[i] === 'vowel' ? 'vowel' : 'consonant',
                      ),
                    )
                  : null,
              ],
              () => {
                dispatch({ type: 'SELECT', payload: { cell: i } });
                preview.value = '';
                sound.cue('select');
                feedback.value.reason = '';
                persist();
              },
              `letter-cell ${c ? 'inked' : 'warp'} ${feedback.value.cell === i ? 'effect-' + feedback.value.type : ''} ${selected ? 'selected' : ''} ${active ? 'active-region' : ''} ${p.anchors[i] ? 'anchored' : ''} ${w.mistakes.includes(i) ? 'mistake' : ''} ${woven ? 'woven' : ''} ${ghost ? 'first-target' : ''}`,
              {
                key: i,
                'data-cell': i,
                style: { '--thread': threads[ri % 6] },
                'aria-label': `Row ${Math.floor(i / p.width) + 1}, column ${(i % p.width) + 1}, spool ${String.fromCharCode(65 + ri)}, ${c || 'empty'}${p.anchors[i] ? ', fixed letter' : ''}${mirror >= 0 ? ', mirror ' + (mirror + 1) : ''}${p.restrictions[i] ? ', ' + p.restrictions[i] : ''}${!c && w.notes[i]?.length ? ', pencil notes ' + w.notes[i].join(', ') : ''}`,
                'aria-pressed': selected,
                disabled: w.status !== 'playing',
              },
            );
          }),
        ),
        h(
          'div',
          { class: 'loom-fringe', 'aria-hidden': 'true' },
          Array.from({ length: 21 }, () => h('i')),
        ),
      ]);
    }
    function panel() {
      const w = current.value,
        p = w.puzzle,
        r = p.regions[activeRegion.value],
        letters = bank(w),
        unique = [...new Set(r?.letters ?? [])];
      return h('section', { class: 'spool-panel' }, [
        h('div', { class: 'tray-caption' }, [
          h('span', { class: 'spool-title' }, [
            h('span', {
              class: 'tiny-bobbin',
              innerHTML: bobbin(activeRegion.value),
            }),
            'Spool ' + String.fromCharCode(65 + activeRegion.value),
          ]),
          h(CrossingPreview),
          b('Erase', () => act('ERASE'), 'erase', {
            'data-testid': 'erase',
            disabled:
              (w.pencil
                ? !w.notes[w.selected]?.length
                : !w.board[w.selected]) || !!p.anchors[w.selected],
          }),
        ]),
        h(
          'div',
          { class: 'letter-tray', 'aria-label': 'Available letters' },
          unique.map((c) => {
            const count = letters.filter((x) => x === c).length,
              guided =
                guidance.value &&
                c === p.answer[w.selected] &&
                !w.board[w.selected];
            return b(
              [
                h('span', { innerHTML: token, class: 'token-art' }),
                h('b', c),
                h('small', String(count)),
                guided && handVisible.value
                  ? h('span', {
                      class: 'ghost-hand',
                      innerHTML: ghostHand,
                      'aria-hidden': 'true',
                    })
                  : null,
              ],
              () => letter(c),
              `thread-letter ${guided ? 'first-letter' : ''}`,
              {
                key: c,
                style: { '--thread': threads[activeRegion.value % 6] },
                'data-letter': c,
                'data-guided': guided ? 'true' : undefined,
                disabled: count === 0 || !!p.anchors[w.selected],
                'aria-label': `${c}, ${count} available`,
                onPointerdown: () => {
                  sound.unlock();
                  handVisible.value = false;
                  sound.cue('select');
                  preview.value = c;
                },
                onPointerup: () => {
                  preview.value = '';
                },
                onPointercancel: () => {
                  preview.value = '';
                },
                onPointerleave: () => {
                  preview.value = '';
                },
                onBlur: () => {
                  preview.value = '';
                },
              },
            );
          }),
        ),
        h('div', { class: 'tools' }, [
          b(
            [glyph(w.pencil ? 'pen' : 'pencil'), w.pencil ? 'Pen' : 'Pencil'],
            () => act('PENCIL'),
            '',
            { 'aria-pressed': w.pencil, 'data-testid': 'pencil' },
          ),
          b(
            [glyph('check'), 'Check', h('small', '−1')],
            () => act('CHECK'),
            'check',
            {
              'data-testid': 'check',
              'aria-label': 'Check crossing, costs one stitch',
            },
          ),
          b([glyph('undo'), 'Undo'], () => act('UNDO'), '', {
            disabled: !w.history.length,
            'data-testid': 'undo',
          }),
        ]),
        h('div', { class: 'hint-row' }, [
          h(
            'span',
            { class: 'stitch-rule' },
            w.pencil ? 'Pencil · free notes' : 'Pen · 1 stitch per letter',
          ),
          b(
            [glyph('hint'), busy.value ? 'Finding…' : 'Reveal a thread'],
            () => {
              busy.value = true;
              hintTimer = setTimeout(() => {
                act('HINT');
                guidance.value = false;
                busy.value = false;
              }, 20);
            },
            'hint',
            { disabled: busy.value, 'data-testid': 'hint' },
          ),
        ]),
      ]);
    }
    function result() {
      const w = current.value,
        won = w.status === 'won',
        unfilled = w.board.filter((c) => !c).length,
        short =
          unfilled ||
          Math.max(1, w.puzzle.slots.length - completedWords(w).length);
      return h(
        'section',
        {
          class: `result-page ${won ? 'victory' : 'unravelled'}`,
          'data-testid': 'result',
          'data-outcome': w.status,
        },
        [
          h('div', { class: 'result-art' }, [
            sampler(w.puzzle.family),
            won
              ? h(
                  'div',
                  { class: 'word-trace' },
                  completedWords(w).map((word, i) =>
                    h('span', { style: { '--trace': i } }, word.word),
                  ),
                )
              : null,
          ]),
          h(
            'p',
            { class: 'eyebrow' },
            won ? 'THE LAST THREAD FALLS INTO PLACE' : 'THE THREAD RAN OUT',
          ),
          h('h1', won ? 'Beautifully woven.' : 'So nearly woven.'),
          h(
            'p',
            { class: 'result-deck' },
            won
              ? `${stageRule(w.puzzle).name} · weave ${w.puzzle.id + 1} complete`
              : `${short} ${unfilled ? (short === 1 ? 'letter' : 'letters') : short === 1 ? 'crossing' : 'crossings'} from a finished weave.`,
          ),
          h('div', { class: 'result-stats' }, [
            h('p', [h('b', String(w.score)), h('span', 'POINTS')]),
            h('p', [
              h('b', `×${Math.max(1, w.bestCombo)}`),
              h('span', 'BEST CHAIN'),
            ]),
            h('p', [
              h(
                'b',
                won
                  ? `+${w.bonus}`
                  : `${completedWords(w).length}/${w.puzzle.slots.length}`,
              ),
              h('span', won ? 'THREAD BONUS' : 'WORDS WOVEN'),
            ]),
          ]),
          won
            ? h(
                'p',
                { class: 'seal', 'aria-label': `${seal(w)} seals` },
                '✦'.repeat(seal(w)),
              )
            : h(
                'p',
                { class: 'retry-note' },
                'A fresh spool. The same beautiful possibility.',
              ),
          b(
            won
              ? w.puzzle.mode === 'campaign' && w.puzzle.id === 119
                ? 'Open your finished book'
                : 'The next weave'
              : 'Try this weave again',
            () => {
              if (!won) retry();
              else if (w.puzzle.mode === 'campaign' && w.puzzle.id === 119)
                change('book');
              else start(w.puzzle.mode, w.puzzle.id + 1);
            },
            'primary',
            { 'data-testid': won ? 'next-stage' : 'retry' },
          ),
          won
            ? h(
                'p',
                { class: 'next-preview' },
                `NEXT · ${stageRule(makePuzzle(Math.min(119, w.puzzle.id + 1))).name}`,
              )
            : null,
          b('Back to the cover', () => change('menu'), 'text-button'),
        ],
      );
    }
    function play() {
      const w = current.value,
        p = w.puzzle,
        stage = stageRule(p),
        words = completedWords(w);
      const done = new Set(words.map((word) => word.index));
      const row = Math.floor(w.selected / p.width) + 1,
        col = (w.selected % p.width) + 1;
      const mirror = p.mirrors.findIndex((pair) => pair.includes(w.selected));
      const constraint = [
        p.anchors[w.selected] ? 'Fixed rivet' : '',
        p.restrictions[w.selected] || '',
        mirror < 0 ? '' : 'Mirror ' + (mirror + 1),
      ]
        .filter(Boolean)
        .join(' · ');
      const cap = title(
        `${p.mode === 'campaign' ? 'WEAVE' : p.mode.toUpperCase()} ${String(p.id + 1).padStart(2, '0')} / 120`,
        b(glyph('pause'), pause, 'quiet pause-icon', {
          'data-testid': 'pause',
          'aria-label': 'Pause',
        }),
      );
      if (w.status !== 'playing') return [cap, result()];
      return [
        cap,
        h('section', { class: 'play-heading' }, [
          sampler(p.family, 'chapter-tab'),
          h('div', [
            h(
              'p',
              { class: 'eyebrow' },
              `BOOK ${FAMILIES[p.family].mark} · ${stage.name}`,
            ),
            h('h1', FAMILIES[p.family].name),
          ]),
          h('div', { class: 'hud-metrics' }, [
            p.mode === 'sprint'
              ? h('span', { class: 'sprint-clock' }, [
                  glyph('clock'),
                  time(w.seconds),
                ])
              : null,
            h(
              'span',
              {
                class: 'combo',
                'data-testid': 'combo',
                'aria-label': 'Crossing chain times ' + Math.max(1, w.combo),
              },
              [glyph('chain'), `×${Math.max(1, w.combo)}`],
            ),
            h(
              'div',
              {
                key: 'budget' + w.moves,
                class: `thread-budget ${remaining(w) <= 3 ? 'low' : ''} ${w.moves ? 'spent' : ''}`,
              },
              [
                glyph('stitch'),
                h('strong', String(remaining(w)).padStart(2, '0')),
                h('span', 'Stitches'),
              ],
            ),
          ]),
        ]),
        h('div', { class: 'desk' }, [
          h('section', { class: 'workpiece' }, [
            h('div', { class: 'woven-label' }, [
              h('span', 'Letter spools'),
              h('span', `${words.length} / ${p.slots.length} words`),
            ]),
            ribbon(),
            h('div', { class: 'weave-stage' }, [grid()]),
            h('p', { class: 'position-chip' }, [
              glyph(
                p.anchors[w.selected]
                  ? 'rivet'
                  : p.restrictions[w.selected] ||
                      (mirror >= 0 ? 'mirror' : 'weave'),
              ),
              `Row ${row} · Col ${col} · Spool ${String.fromCharCode(65 + activeRegion.value)}` +
                (constraint ? ' · ' + constraint : ''),
              w.score
                ? h('b', { class: 'mobile-score' }, w.score + ' pts')
                : null,
            ]),
          ]),
          h('div', { class: 'work-notes' }, [
            panel(),
            h('div', { class: 'readout' }, [
              h('div', { class: 'book-note' }, [
                sampler(p.family),
                h('div', [
                  h(
                    'p',
                    { class: 'eyebrow' },
                    'Book ' + FAMILIES[p.family].mark,
                  ),
                  h('p', FAMILIES[p.family].rule),
                ]),
              ]),
              h('div', { class: 'ledger-title' }, [
                h('h2', 'Crossing ledger'),
                h('b', { 'data-testid': 'score' }, `${w.score} pts`),
              ]),
              h(
                'div',
                { class: 'word-list' },
                p.slots.map((slot, i) =>
                  h('span', { class: done.has(i) ? 'done' : '' }, [
                    slot[1] === slot[0] + 1 ? '→ ' : '↓ ',
                    slot.map((cell) => w.board[cell] || '·').join(''),
                  ]),
                ),
              ),
              h(
                'div',
                {
                  class: 'word-progress',
                  'aria-label': `${words.length} of ${p.slots.length} words woven`,
                },
                p.slots.map((_, i) =>
                  h('i', { class: done.has(i) ? 'done' : '' }),
                ),
              ),
              h(
                'p',
                { class: 'stage-terms' },
                `${stage.slack} spare stitches · word value ×${stage.wordMultiplier}`,
              ),
            ]),
          ]),
          h(
            'p',
            {
              key: 'feedback' + feedback.value.seq,
              class: 'feedback ' + feedback.value.type,
              role: 'status',
            },
            burst.value || feedback.value.reason || w.message,
          ),
        ]),
      ];
    }
    function book() {
      return [
        title(
          'YOUR PUZZLE BOOK',
          b('Back', () => change('menu'), 'quiet', { 'data-testid': 'back' }),
        ),
        h('section', { class: 'book-intro' }, [
          sampler(chapter.value),
          h(
            'p',
            { class: 'eyebrow' },
            'BOOK ' + FAMILIES[chapter.value].mark + ' / VI',
          ),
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
                i > save.unlocked ? glyph('locked') : null,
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
            dispatch({ type: 'RESET_TUTORIAL', payload: null });
            start('campaign', 0);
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
            h('p', [
              h('b', String(save.seals.filter((n) => n === 3).length)),
              'Perfect seals',
            ]),
          ]),
          h('h2', 'Six books of progress'),
          ...FAMILIES.map((f, i) =>
            h('div', { class: 'book-progress' }, [
              h('b', f.name),
              h(
                'span',
                `${save.seals.slice(i * 20, i * 20 + 20).filter((n) => n > 0).length}/20`,
              ),
              h('progress', {
                max: 60,
                value: save.seals
                  .slice(i * 20, i * 20 + 20)
                  .reduce((a, b) => a + b, 0),
              }),
            ]),
          ),
          h('h2', 'Daily pages'),
          ...Object.entries(save.daily)
            .slice(-14)
            .reverse()
            .map(([day, r]) =>
              h('p', `${day} · ${'✦'.repeat(r.seal)} · ${time(r.seconds)}`),
            ),
          Object.keys(save.daily).length === 0
            ? h('p', 'Your first daily page is waiting.')
            : null,
        ]),
      ];
    }
    return () =>
      h(
        'main',
        {
          class: `screen-${screen.value} ${save.settings.reducedMotion ? 'reduced-motion' : ''}`,
          style: {
            '--table':
              'url("' +
              new URL(
                './studio/table-' +
                  ((screen.value === 'book'
                    ? chapter.value
                    : (save.weave?.puzzle.family ?? 0)) +
                    1) +
                  '.webp',
                document.baseURI,
              ).href +
              '")',
          },
        },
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
                          sampler(current.value.puzzle.family, 'pause-art'),
                          h('h1', 'Take a breath.'),
                          h(
                            'p',
                            stageRule(current.value.puzzle).description +
                              ' Pencil marks are free; checks and corrections spend a stitch and reset your chain.',
                          ),
                          b('Keep weaving', () => change('play'), 'primary', {
                            'data-testid': 'resume',
                          }),
                          b('Restart this weave', retry, 'secondary', {
                            'data-testid': 'restart',
                          }),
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
                          b('Back', () => change('menu'), 'quiet', {
                            'data-testid': 'back',
                          }),
                        ),
                        h('section', { class: 'credits' }, [
                          h('h1', 'Made of words.'),
                          sampler(0),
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
                            {
                              href: './ENABLE-NOTICE.txt',
                              target: '_blank',
                              rel: 'noopener',
                            },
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
