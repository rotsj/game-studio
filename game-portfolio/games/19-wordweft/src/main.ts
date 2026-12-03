import './style.css';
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
const save = reactive(readStored('wordweft-save', blank, valid));
const sound = new Sound(
  save.settings,
  [261.63, 329.63, 392, 523.25, 440, 392, 329.63, 293.66],
  'sine',
);
const persist = () => writeStored('wordweft-save', save);
const colors = ['#fbfffc', '#b8eaf0', '#ffcbdc', '#fff29b', '#d5efad', '#c6dbfb', '#f7ddbc'];
const titleArt = `<svg class="weave-art" viewBox="0 0 420 300" aria-hidden="true"><path d="M9 46Q58 9 94 35T174 42Q236 6 283 28T410 22V270Q347 295 297 263T188 276Q118 294 66 267T9 280Z" fill="#fffef2" stroke="#142629" stroke-width="4"/><path d="M14 69L401 49M14 96L402 76M15 123L401 103M15 150L402 130M15 177L400 157M15 204L399 184M15 231L399 211M45 37L63 277M83 35L101 276M121 38L139 278M159 37L177 278M197 36L215 278M235 32L253 271M273 30L291 269M311 29L329 271M349 31L367 268M387 31L403 267" stroke="#94dadd" stroke-width="2"/><g transform="translate(79 59) rotate(-6)"><rect width="68" height="68" rx="6" fill="#ff83b4" stroke="#152426" stroke-width="4"/><text x="34" y="48" text-anchor="middle" fill="#152426" font-family="Georgia" font-weight="bold" font-size="47">W</text><rect x="74" width="68" height="68" rx="6" fill="#fff5b5" stroke="#152426" stroke-width="4"/><text x="108" y="48" text-anchor="middle" fill="#152426" font-family="Georgia" font-weight="bold" font-size="47">E</text><rect x="148" width="68" height="68" rx="6" fill="#def6ee" stroke="#152426" stroke-width="4"/><text x="182" y="48" text-anchor="middle" fill="#152426" font-family="Georgia" font-weight="bold" font-size="47">F</text><rect x="222" width="68" height="68" rx="6" fill="#fffef4" stroke="#152426" stroke-width="4"/><text x="256" y="48" text-anchor="middle" fill="#152426" font-family="Georgia" font-weight="bold" font-size="47">T</text><rect x="74" y="74" width="68" height="68" rx="6" fill="#fffef4" stroke="#152426" stroke-width="4"/><text x="108" y="123" text-anchor="middle" fill="#152426" font-family="Georgia" font-weight="bold" font-size="47">A</text><rect x="74" y="148" width="68" height="68" rx="6" fill="#fffef4" stroke="#152426" stroke-width="4"/><text x="108" y="196" text-anchor="middle" fill="#152426" font-family="Georgia" font-weight="bold" font-size="47">R</text></g><path d="M37 103Q-4 172 57 214Q110 241 137 191" fill="none" stroke="#e74184" stroke-width="8"/><path d="M130 201L158 166" stroke="#17272a" stroke-width="7" stroke-linecap="round"/><path d="M159 166L145 193" stroke="#fff9dc" stroke-width="2"/><g transform="translate(326 228) rotate(15)"><circle r="31" fill="#ff86b6" stroke="#17272a" stroke-width="4"/><circle cx="-8" cy="-8" r="4" fill="#17272a"/><circle cx="8" cy="-8" r="4" fill="#17272a"/><circle cx="-8" cy="8" r="4" fill="#17272a"/><circle cx="8" cy="8" r="4" fill="#17272a"/><path d="M-8-8L8 8M8-8L-8 8" stroke="#fff5ce" stroke-width="3"/></g></svg>`;
createApp({
  setup() {
    const screen = ref<
        'menu' | 'play' | 'tutorial' | 'pause' | 'settings' | 'book' | 'credits' | 'stats'
      >('menu'),
      back = ref('menu'),
      chapter = ref(0),
      practice = ref(false),
      help = ref(false),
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
      help.value = false;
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
      if (!save.tutorial) {
        practice.value = false;
        change('tutorial');
      } else change('play');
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
      const before = current.value.moves;
      if (put(current.value, c)) {
        if (current.value.moves > before) save.stats.letters++;
        sound.tone(261.63 + 26 * (c.charCodeAt(0) % 9), 0.08);
        win();
        persist();
      }
    }
    function act(fn: (w: Weave) => unknown) {
      fn(current.value);
      win();
      persist();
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
          'CROSSWORDS, WITH A TWIST.',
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
          h('p', { class: 'eyebrow' }, 'A little logic. A lot of letters.'),
          h('h1', ['word', h('span', 'weft')]),
          h('div', { innerHTML: titleArt }),
          h('p', { class: 'cover-caption' }, [
            h('b', '120'),
            ' word puzzles. Fill the grid with the supplied letters so every word fits across and down.',
          ]),
        ]),
        h('nav', { class: 'menu-actions' }, [
          b(
            ['Start a word puzzle', h('small', `Campaign · weave ${save.unlocked + 1}`)],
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
    function grid() {
      const w = current.value,
        p = w.puzzle;
      return h(
        'div',
        {
          class: 'puzzle-grid',
          style: { gridTemplateColumns: `repeat(${p.width},1fr)` },
          'data-testid': 'game-board',
          'aria-label': 'Crossing word puzzle',
        },
        w.board.map((c, i) => {
          if (c === '#') return h('div', { key: i, class: 'blocked', 'aria-hidden': 'true' });
          const ri = regionOf(p, i),
            mirror = p.mirrors.findIndex((pair) => pair.includes(i)),
            selected = w.selected === i,
            active = ri === activeRegion.value;
          return b(
            [
              h('span', { class: 'region-id' }, String.fromCharCode(65 + ri)),
              p.anchors[i] ? h('span', { class: 'rivet', 'aria-hidden': 'true' }, '●') : null,
              mirror >= 0
                ? h('span', { class: 'mirror', 'aria-hidden': 'true' }, String(mirror + 1))
                : null,
              h('span', { class: 'cell-letter' }, c),
              !c && w.notes[i]?.length
                ? h('span', { class: 'pencil-notes' }, w.notes[i].join(' '))
                : null,
              p.restrictions[i]
                ? h(
                    'span',
                    { class: 'restriction', 'aria-hidden': 'true' },
                    p.restrictions[i] === 'vowel' ? '•••' : '///',
                  )
                : null,
            ],
            () => {
              select(w, i);
              persist();
            },
            `letter-cell ${selected ? 'selected' : ''} ${active ? 'active-region' : ''} ${p.anchors[i] ? 'anchored' : ''} ${w.mistakes.includes(i) ? 'mistake' : ''}`,
            {
              key: i,
              style: { '--region': colors[ri % colors.length] },
              'data-cell': i,
              'aria-label': `Row ${Math.floor(i / p.width) + 1}, column ${(i % p.width) + 1}, spool ${String.fromCharCode(65 + ri)}, ${c || 'empty'}${p.anchors[i] ? ', fixed letter' : ''}${mirror >= 0 ? ', mirror ' + (mirror + 1) : ''}${p.restrictions[i] ? ', ' + p.restrictions[i] : ''}`,
              'aria-pressed': selected,
              disabled: w.status === 'won',
            },
          );
        }),
      );
    }
    function panel() {
      const w = current.value,
        p = w.puzzle,
        r = p.regions[activeRegion.value],
        letters = bank(w),
        unique = [...new Set(r?.letters ?? [])];
      return h('section', { class: 'spool-panel' }, [
        h('div', { class: 'spool-heading' }, [
          h(
            'span',
            {
              class: 'spool-letter',
              style: { background: colors[activeRegion.value % colors.length] },
            },
            String.fromCharCode(65 + activeRegion.value),
          ),
          h('div', [
            h('h2', 'Your letter spool'),
            h(
              'p',
              w.pencil
                ? 'Pencil mode · tap possible letters'
                : 'Select a cell, then weave a letter.',
            ),
          ]),
          b(
            'Rules',
            () => {
              help.value = !help.value;
            },
            'quiet',
            { 'aria-expanded': help.value },
          ),
        ]),
        h(
          'div',
          { class: 'letter-tray', 'aria-label': 'Available letters' },
          unique.map((c) => {
            const count = letters.filter((x) => x === c).length;
            return b([h('b', c), h('small', String(count))], () => letter(c), 'thread-letter', {
              'data-letter': c,
              disabled: count === 0 || !!p.anchors[w.selected],
              'aria-label': `${c}, ${count} available`,
            });
          }),
        ),
        h('div', { class: 'tools' }, [
          b('Erase', () => act(erase), '', { 'data-testid': 'erase' }),
          b('Undo', () => act(undo), '', { disabled: !w.history.length, 'data-testid': 'undo' }),
          b(
            w.pencil ? 'Pen' : 'Pencil',
            () => {
              w.pencil = !w.pencil;
              persist();
            },
            '',
            { 'aria-pressed': w.pencil, 'data-testid': 'pencil' },
          ),
          b('Check', () => act(check), '', { 'data-testid': 'check' }),
        ]),
        h('p', { class: 'message', role: 'status' }, w.message),
        h('div', { class: 'hint-row' }, [
          b(
            busy.value ? 'Finding a thread…' : 'A little hint',
            () => {
              busy.value = true;
              setTimeout(() => {
                act(hint);
                busy.value = false;
              }, 20);
            },
            'hint',
            { disabled: busy.value, 'data-testid': 'hint' },
          ),
          h('span', `${w.moves} stitches · ${w.hints} hints`),
        ]),
        help.value
          ? h('aside', { class: 'rules-panel' }, [
              h('h3', FAMILIES[p.family].name),
              h('p', FAMILIES[p.family].rule),
              h(
                'p',
                'Letters never disappear: erasing returns a letter to its spool. A filled crossing can be a different valid dictionary word from the original puzzle. Fixed rivets cannot move.',
              ),
              h(
                'p',
                'Seal III: no hints or checks. Seal II: checks allowed, no hints. Seal I: finish with any help you need.',
              ),
            ])
          : null,
      ]);
    }
    function play() {
      const w = current.value;
      return [
        title(
          w.puzzle.mode === 'campaign'
            ? `WEAVE ${w.puzzle.id + 1} / 120`
            : w.puzzle.mode.toUpperCase(),
          b(
            'Pause',
            () => {
              persist();
              change('pause');
            },
            'quiet',
            { 'data-testid': 'pause' },
          ),
        ),
        h('div', { class: 'play-heading' }, [
          h('div', [
            h('p', { class: 'eyebrow' }, `BOOK ${FAMILIES[w.puzzle.family].mark}`),
            h('h1', FAMILIES[w.puzzle.family].name),
          ]),
          h('span', { class: 'time', title: 'Active puzzle time' }, time(w.seconds)),
        ]),
        h(
          'p',
          { class: 'objective' },
          'Make every across and down run a word. Use each spool’s exact letters.',
        ),
        grid(),
        w.status === 'won'
          ? h('section', { class: 'victory', 'data-testid': 'result', 'data-outcome': 'won' }, [
              h('p', { class: 'eyebrow' }, 'ALL THE THREADS FIT'),
              h('h2', 'Beautifully woven.'),
              h('p', { class: 'seal' }, '✦'.repeat(seal(w))),
              h('p', `${w.moves} stitches · ${time(w.seconds)} · ${w.hints} hints`),
              b(
                w.puzzle.mode === 'campaign' && w.puzzle.id < 119
                  ? 'The next weave'
                  : w.puzzle.mode === 'campaign'
                    ? 'Open your finished book'
                    : 'Weave another',
                () => {
                  if (w.puzzle.mode === 'campaign' && w.puzzle.id === 119) change('book');
                  else start(w.puzzle.mode, w.puzzle.id + 1);
                },
                'primary',
                { 'data-testid': 'next-stage' },
              ),
              b('Back to the cover', () => change('menu')),
            ])
          : panel(),
        h(
          'p',
          { class: 'crossings' },
          w.puzzle.slots
            .filter((slot) => slot.includes(w.selected))
            .map((slot) => slot.map((i) => w.board[i] || '·').join(''))
            .join('  /  '),
        ),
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
    function tutorial() {
      return [
        title('ONE LITTLE PRACTICE'),
        h('section', { class: 'tutorial' }, [
          h('p', { class: 'eyebrow' }, 'A WORD IN TWO DIRECTIONS'),
          h('h1', 'Pull a thread.'),
          h(
            'p',
            'The pink spool holds A and T. This crossing needs CAT. Tap T below to finish it.',
          ),
          h(
            'div',
            { class: 'lesson-grid' },
            ['C', 'A', practice.value ? 'T' : ''].map((c) => h('span', c)),
          ),
          h('div', { class: 'lesson-tray' }, [
            b(
              'A',
              () => {
                sound.tone(130, 0.1);
              },
              '',
              { 'aria-label': 'Practice A' },
            ),
            b(
              'T',
              () => {
                practice.value = true;
                sound.tone(392, 0.2);
              },
              'pink',
              { 'data-action': 'lesson', 'data-try': 'letter', 'aria-label': 'Practice T' },
            ),
          ]),
          h(
            'p',
            practice.value
              ? 'Exactly. Every crossing must read as a word, and every region must use its supplied letters.'
              : 'Tap a letter to place it in the selected cell.',
          ),
          b(
            'Start the word puzzle',
            () => {
              save.tutorial = true;
              persist();
              change('play');
            },
            'primary',
            { disabled: !practice.value, 'data-testid': 'tutorial-start' },
          ),
        ]),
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
          b('Practice again', () => {
            practice.value = false;
            if (!save.weave) save.weave = createWeave();
            change('tutorial');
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
            : screen.value === 'tutorial'
              ? tutorial()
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
                            h('div', { class: 'giant-spool' }, 'w'),
                            h('h1', 'Take a breath.'),
                            h(
                              'p',
                              'The timer is paused. Your letters are right where you left them.',
                            ),
                            b('Keep weaving', () => change('play'), 'primary', {
                              'data-testid': 'resume',
                            }),
                            b(
                              'Restart this weave',
                              () => {
                                const p = current.value.puzzle;
                                save.weave = createWeave(p);
                                recorded.value = false;
                                persist();
                                change('play');
                              },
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
