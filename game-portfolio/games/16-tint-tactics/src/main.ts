import './style.css';
import workbench from './workbench.svg?url';
import {
  symbols,
  face,
  board,
  plate,
  icon,
  use,
  type Transition,
} from './plates';
import { StudioSound } from './sound';
import puzzles from './puzzles.json';
import {
  DIRECTIONS,
  FAMILIES,
  WILD,
  ANCHOR,
  previewSlide,
  value,
  type State,
  type Direction,
} from './rules';
import {
  defaultProgress,
  validProgress,
  restoreTintHost,
  saveTintProgress,
  type Progress,
  type SavedProgress,
  type TintAction,
} from './sim/kernel';
import {
  defaultAudio,
  readStored,
  writeStored,
  registerPWA,
  type AudioSettings,
} from './platform';

const stored = readStored<SavedProgress>(
  'tint-tactics-save',
  defaultProgress,
  validProgress,
);
const host = restoreTintHost(stored);
let data: Readonly<Progress> = host.getState().entities;
const dispatch = (action: TintAction) => {
  const result = host.dispatch(action);
  data = result.snapshot.entities;
  return result.events;
};

const audio = readStored<AudioSettings>(
  'tint-tactics-audio',
  defaultAudio,
  (v): v is AudioSettings =>
    !!v &&
    typeof v === 'object' &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof (v as Record<string, unknown>)[k] === 'boolean',
    ),
);

const sound = new StudioSound(audio);
const root = document.getElementById('app')!;
root.insertAdjacentHTML('beforebegin', symbols);

let screen = 'menu';
let back = 'menu';
let hint = '';
let returnFocus: string | null = null;
let combo = 0;
let bestCombo = 0;
let hasTouched = false;
let hintWorker: Worker | undefined;
let hintDir: Direction | null = null;
let startPoint: { id: number; x: number; y: number } | null = null;
let dragDir: Direction | null = null;

const button = (text: string, action: string, more = '') =>
  `<button data-action="${action}" ${more}>${text}</button>`;
const persist = () => writeStored('tint-tactics-save', saveTintProgress(host));
const day = () =>
  Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));

function findOnboardingCue(s: State): {
  dir: Direction;
  from: number;
  to: number;
} | null {
  if (s.moves > 0 || hasTouched || s.status !== 'active') return null;
  for (const d of DIRECTIONS) {
    const p = previewSlide(s, d);
    const firstMerge = p.moves.find((m) => m.merged);
    if (firstMerge) {
      return { dir: d, from: firstMerge.from, to: firstMerge.to };
    }
  }
  for (const d of DIRECTIONS) {
    const p = previewSlide(s, d);
    if (p.changed && p.moves.length > 0) {
      return { dir: d, from: p.moves[0].from, to: p.moves[0].to };
    }
  }
  return null;
}

function go(to: string) {
  const previous = screen;
  if (to === 'pause' || to === 'guide')
    returnFocus = to === 'guide' ? 'guide' : 'pause';
  screen = to;
  hint = '';
  hintWorker?.terminate();
  hintWorker = undefined;
  startPoint = null;
  dragDir = null;
  hintDir = null;
  if (to === 'game' && data.run) sound.room(data.run.puzzle.family);
  else sound.pause();
  render();
  if (previous === 'pause' || previous === 'guide') {
    const target =
      to === 'game' && returnFocus
        ? root.querySelector<HTMLButtonElement>(
            `[data-action="${returnFocus}"]`,
          )
        : null;
    if (target && target.offsetParent) target.focus({ preventScroll: true });
  }
  window.scrollTo(0, 0);
}

function start(id = 0, mode: State['mode'] = 'campaign') {
  sound.unlock();
  const seed =
    mode === 'daily' ? day() : crypto.getRandomValues(new Uint32Array(1))[0];
  dispatch({ type: 'START', payload: { id, mode, seed } });
  combo = 0;
  bestCombo = 0;
  hasTouched = false;
  persist();
  go('game');
}

function clearHint() {
  hintWorker?.terminate();
  hintWorker = undefined;
  hintDir = null;
  hint = '';
}

function move(d: Direction) {
  if (screen !== 'game' || !data.run || data.run.status !== 'active') return;
  const before = data.run;
  hasTouched = true;
  clearHint();
  const events = dispatch({ type: 'SLIDE', payload: { direction: d } });
  const after = data.run!;
  if (!events.some((event) => event.type === 'SLID')) {
    sound.cue('blocked', 2);
    hint = 'No tile can slide ' + d + '. Try another direction.';
    render(undefined, d);
    return;
  }
  sound.unlock();
  const merges = after.last.filter((t) => t.merged);
  combo = merges.length ? combo + merges.length : 0;
  bestCombo = Math.max(bestCombo, combo);
  if (after.glass > before.glass) sound.cue('glass', 2);
  if (merges.length)
    sound.cue(merges.some((m) => m.value > 3) ? 'double' : 'mix', 2);
  else sound.cue('brush', 3);
  if (after.puzzle.family >= 4)
    sound.cue(after.puzzle.family === 4 ? 'gate' : 'turn');
  if (after.status !== 'active')
    sound.cue(after.status === 'won' ? 'star' : 'dry');
  persist();
  render({ before, after, reverse: false });
}

const notes = [
  'Slide one cell. Mix 1 and 2 to make 3, then double matching values.',
  'A brass pin holds its tile. Slide a matching pigment into it to release the pin.',
  'Glass stays in place. Merge beside a pane to fracture and clear it.',
  'A marbled wild doubles a tile worth 3 or more. Two wilds make 6.',
  'The striped row blocks horizontal travel. Each move lowers the gate one row.',
  'Input turns clockwise after each move. Read the direction plate before sliding.',
];
const brand =
  '<span class="brand"><i aria-hidden="true"></i>Tint Tactics</span>';
function example(f: number) {
  const tile = (n: number) =>
    `<svg aria-label="${n === WILD ? 'Wild' : n === -2 ? 'Glass' : n > ANCHOR ? 'Pinned ' + value(n) : n}" viewBox="0 0 48 48">${face(n)}</svg>`;
  if (f === 4) return icon('gate') + plate('down') + icon('gate');
  if (f === 5) return plate('up', true) + icon('turn') + plate('right');
  if (f === 2) return tile(3) + tile(3) + tile(-2) + '<span>→</span>' + tile(6);
  const a = [1, 3, 3, WILD][f],
    b = [2, ANCHOR + 3, 3, 6][f];
  return (
    tile(a) +
    '<span>+</span>' +
    tile(b) +
    '<span>→</span>' +
    tile([3, 6, 6, 12][f])
  );
}

function render(tween?: Transition, blocked?: Direction) {
  // Redrawing removes the captured board, including when a key interrupts a drag.
  startPoint = null;
  dragDir = null;
  const active = document.activeElement as HTMLElement | null;
  const focus = active?.dataset.action;
  const boardFocused = active?.classList.contains('board-wrap');
  const family =
    data.run && ['game', 'pause', 'guide'].includes(screen)
      ? data.run.puzzle.family
      : 0;
  root.style.backgroundImage = `url("./studio/book-${family}.webp")`;
  root.innerHTML = `<main data-screen="${screen}" class="${audio.reducedMotion ? 'quiet' : ''}">${
    screen === 'menu'
      ? `<section class="title">
          <div class="cover"><img src="${workbench}" alt="Paint tubes and a sable brush on a glass mixing palette"></div>
          <div class="title-copy"><p class="eyebrow">A pigment puzzle</p><h1>Tint <span>Tactics</span></h1>
          <p class="tagline">Mix 1 and 2 into 3. Double matching pigments to reach the target.</p>
          <div class="menu">
            ${data.run ? button('Continue puzzle <b>→</b>', 'continue', 'data-testid="continue" class="btn-accent"') : ''}
            ${button('Play <b>→</b>', 'new', `data-testid="new-game" class="${data.run ? '' : 'btn-accent'}"`)}
            <div class="duo">${button('Daily mix', 'daily')}${button('Endless', 'endless')}</div>
            ${button(`Table index <small>${data.stars.filter(Boolean).length} / 48</small>`, 'book')}
          </div><div class="menu-links">${button('Settings', 'settings', 'data-testid="settings"')}${button('Credits', 'credits', 'data-testid="credits"')}</div>
          </div></section>`
      : screen === 'game' && data.run
        ? game(tween, blocked)
        : screen === 'pause'
          ? `<section class="sheet">
              <span class="eyebrow">PAUSED</span>
              <h2>Studio break.</h2>
              <div class="mini-face"><svg viewBox="0 0 48 48">${face(3)}</svg></div>
              ${button('Resume', 'resume', 'data-testid="resume" class="btn-accent"')}
              ${button('Instant retry', 'restart', 'data-testid="restart"')}
              ${button('Studio handbook', 'guide')}
              ${button('Settings', 'settings', 'data-testid="settings"')}
              ${button('Home', 'home')}
            </section>`
          : screen === 'guide' && data.run
            ? `<section class="sheet guide"><span class="eyebrow">Studio handbook</span><h2>Reading the slab</h2>
               <p>Stops (×) stay fixed. Move one cell at a time using a swipe, an arrow button or an arrow key.</p>
               ${FAMILIES.map((name, i) => `<article><div class="sample">${example(i)}</div><h3>${name}</h3><p>${notes[i]}</p></article>`).join('')}
               ${button('Return to table', 'resume', 'class="btn-accent"')}</section>`
            : screen === 'settings'
              ? `<section class="sheet">
                <span class="eyebrow">STUDIO PREFERENCES</span>
                <h2>Audio &amp;<br>motion.</h2>
                ${(['music', 'sfx', 'reducedMotion'] as const)
                  .map(
                    (k) =>
                      `<label class="toggle">${{ music: 'Music &amp; paper ambience', sfx: 'Studio sounds', reducedMotion: 'Reduced motion' }[k]}<input type="checkbox" data-setting="${k}" data-testid="${k}" ${audio[k] ? 'checked' : ''}></label>`,
                  )
                  .join('')}
                <label class="difficulty">Contract budget
                  <select data-difficulty>
                    <option value="0" ${data.difficulty === 0 ? 'selected' : ''}>Standard · room to think</option>
                    <option value="1" ${data.difficulty === 1 ? 'selected' : ''}>Tight · two fewer moves</option>
                    <option value="2" ${data.difficulty === 2 ? 'selected' : ''}>Exact · par moves only</option>
                  </select>
                </label>
                <p>Applies to the next table. Exact difficulty also adds an obstacle in Endless.</p>
                ${button('Back', 'back', 'data-testid="back" class="btn-accent"')}
              </section>`
              : screen === 'book'
                ? `<section class="sheet">
                  <span class="eyebrow">48 CONTRACTS · 6 FAMILIES</span>
                  <h2>Table index.</h2>
                  <p class="mono">${data.stars.reduce((a, b) => a + b, 0)}/144 ★ · ${data.played} played · best endless ${data.best}</p>
                  ${FAMILIES.map(
                    (name, f) =>
                      `<h3>${f + 1}. ${name}</h3><div class="contract-grid">${puzzles
                        .filter((p) => p.family === f)
                        .map((p) =>
                          button(
                            `${p.id + 1}<small>${'★'.repeat(data.stars[p.id]) || '○'}</small>`,
                            `contract:${p.id}`,
                            `aria-label="Contract ${p.id + 1}" class="${data.stars[p.id] ? 'cleared' : ''}"`,
                          ),
                        )
                        .join('')}</div>`,
                  ).join('')}
                  <h3>Daily record</h3>
                  <p>${Object.keys(data.daily).length} shared tables finished.</p>
                  ${button('Home', 'home', 'data-testid="back" class="btn-ink"')}
                </section>`
                : `<section class="sheet">
                  <span class="eyebrow">THE PIGMENT STUDIO</span>
                  <h2>Tint Tactics</h2>
                  <p>48 independently verified sliding puzzles across six mechanical families, three difficulty budgets, daily seeded tables, and endless play.</p>
                  <p>Zero ads, zero accounts. All progress is stored locally on your device and works offline.</p>
                  ${button('Back', 'home', 'data-testid="back" class="btn-accent"')}
                </section>`
  }</main>`;
  wire();
  if (boardFocused)
    root
      .querySelector<HTMLElement>('.board-wrap')
      ?.focus({ preventScroll: true });
  if (focus)
    root
      .querySelector<HTMLButtonElement>(
        `[data-action="${CSS.escape(focus)}"]:not(:disabled)`,
      )
      ?.focus({ preventScroll: true });
}

function game(tween?: Transition, blocked?: Direction) {
  const s = data.run!,
    endless = s.mode === 'endless',
    f = s.puzzle.family,
    cue = findOnboardingCue(s);
  const label =
    s.mode === 'campaign'
      ? `Table ${String(s.puzzle.id + 1).padStart(2, '0')} / 48`
      : s.mode === 'daily'
        ? 'Daily mix'
        : 'Endless';
  const stats = (name: string, n: string | number) =>
    `<div><dt>${name}</dt><dd>${n}</dd></div>`;
  const ruleLabel =
    f === 4
      ? `Row ${(s.phase % s.puzzle.h) + 1} shut`
      : f === 5
        ? `Input +${(s.phase % 4) * 90}°`
        : '';
  const objective = (['anchors', 'glass', 'wild'] as const)
    .filter((k) => s.puzzle.need[k])
    .map(
      (k) =>
        `<span>${{ anchors: 'Pins', glass: 'Glass', wild: 'Wilds' }[k]} <b>${s[k]}/${s.puzzle.need[k]}</b></span>`,
    )
    .join('');
  const stars = data.hints ? 1 : data.undos || s.moves > s.puzzle.par ? 2 : 3;
  const won = s.status === 'won',
    near = !endless && s.puzzle.budget - s.moves <= 2;
  const stage = `<section class="board-stage"><div class="board-wrap" data-testid="game-board" tabindex="0" aria-label="Swipe the table in any direction">
    ${board(s, cue, hintDir, tween, blocked)}</div></section>`;
  return `<div class="game-shell">
    <header class="mast">${brand}${button(icon('pause'), 'pause', 'data-testid="pause" class="pause-btn" aria-label="Pause"')}</header>
    <div class="work-area">
      <div class="heading"><span class="eyebrow">${label}</span><h2>${endless ? 'The long table' : FAMILIES[f]}</h2></div>
      <dl class="stats ${near ? 'near' : ''}">${stats(endless ? 'Next tile' : 'Target', endless ? s.next : s.puzzle.target)}${stats(endless ? 'Score' : 'Par', endless ? s.score : s.puzzle.par)}${stats('Moves', endless ? s.moves : `${s.moves}<small> / ${s.puzzle.budget}</small>`)}</dl>
      ${stage}
      <div class="annotation" aria-live="polite">${ruleLabel ? `<span>${icon(f === 4 ? 'gate' : 'turn')}${ruleLabel}</span>` : ''}${objective}
      ${combo >= 2 ? `<span class="chain" data-testid="combo-badge">${combo}× chain</span>` : ''}</div>
      ${
        s.status === 'active'
          ? `<div class="controls-dock">
        <div class="direction-pad">${DIRECTIONS.map((d) =>
          button(
            plate(d, cue?.dir === d && !hintDir) +
              (f === 5 && s.phase % 4
                ? `<small class="mapped">${plate(DIRECTIONS[(DIRECTIONS.indexOf(d) + s.phase) % 4])}</small>`
                : ''),
            `move:${d}`,
            `data-dir="${d}" class="${d === hintDir ? 'hinted' : cue?.dir === d ? 'suggested' : ''}" aria-label="Slide ${d}"`,
          ),
        ).join('')}</div>
        <div class="bottom-trio">${button(icon('undo') + 'Undo', 'undo', `aria-label="Undo" ${s.history.length ? '' : 'disabled'}`)}
        ${button(icon('hint') + 'Hint', 'hint', 'aria-label="Hint"')}${button(icon('turn') + 'Retry', 'restart', 'data-testid="quick-retry" aria-label="Restart"')}</div>
        <p class="hint-line" role="status">${hint || (cue ? `Try ${cue.dir} to slide the pigments.` : 'Swipe the slab or tap an arrow.')}</p>
      </div>`
          : `<section class="result" data-testid="result"><p class="eyebrow">${won ? 'Table cleared' : s.moves >= s.puzzle.budget ? 'Move limit reached' : 'No legal slide'}</p>
      <h2>${won ? 'Clean fusion.' : 'Pigments set.'}</h2>${won ? `<div class="stars-row" aria-label="${stars} of 3 stars">${[1, 2, 3].map((n) => `<i class="${n <= stars ? 'earned' : ''}">${icon('star')}</i>`).join('')}</div>` : ''}
      <p>${endless ? `${s.score} points · best ${data.best}` : won ? `${s.moves} moves · par ${s.puzzle.par} · best chain ${Math.max(1, bestCombo)}×` : `Highest pigment ${Math.max(...s.board.map(value))} · target ${s.puzzle.target}`}</p>
      ${won && s.mode === 'campaign' && s.puzzle.id < 47 ? button('Next table →', 'next', 'class="btn-accent"') : ''}
      ${!won ? button('Undo last move', 'undo', 'class="btn-accent"') : ''}${button('Instant retry', 'restart', 'data-testid="restart"')}${button('Table index', 'book')}</section>`
      }
      <div class="lesson"><div class="sample">${example(f)}</div><p>${notes[f]}</p>${button(icon('book') + 'Studio handbook', 'guide')}</div>
    </div></div>`;
}

function updateDragPreview(
  boardEl: HTMLElement,
  s: State,
  dir: Direction | null,
) {
  const groups = boardEl.querySelectorAll<SVGGElement>('.settled [data-tile]');
  const previewLayer = boardEl.querySelector<SVGGElement>(
    '.drag-preview-layer',
  );
  if (!dir) {
    groups.forEach((g) => (g.style.transform = ''));
    if (previewLayer) previewLayer.innerHTML = '';
    return;
  }
  const preview = previewSlide(s, dir);
  if (!preview.changed) {
    groups.forEach((g) => (g.style.transform = ''));
    if (previewLayer)
      previewLayer.innerHTML = `<g aria-label="Blocked ${dir}"><rect x="4" y="4" width="72" height="28" rx="4" fill="#783d31"/><text x="40" y="23" text-anchor="middle" fill="#fff1d2" font-size="16" font-weight="900">Blocked</text></g>`;
    return;
  }
  const moveMap = new Map(preview.moves.map((m) => [m.from, m]));

  groups.forEach((g) => {
    const idx = Number(g.dataset.tile);
    const m = moveMap.get(idx),
      w = s.puzzle.w;
    g.style.transform = m
      ? `translate(${((m.to % w) - (idx % w)) * 11}px, ${(Math.floor(m.to / w) - Math.floor(idx / w)) * 11}px)`
      : '';
  });
  if (previewLayer) {
    const cell = 80;
    const first = preview.moves[0];
    const physical =
      DIRECTIONS[
        (DIRECTIONS.indexOf(dir) + (s.puzzle.family === 5 ? s.phase : 0)) % 4
      ];
    const arrow = first
      ? `<g transform="translate(${(first.from % s.puzzle.w) * 80 + 52} ${Math.floor(first.from / s.puzzle.w) * 80 + 4})"><rect width="25" height="25" rx="4" fill="#fff1d2"/><g transform="rotate(${DIRECTIONS.indexOf(physical) * 90} 12.5 12.5)">${use('outline', 25)}</g></g>`
      : '';
    previewLayer.innerHTML =
      arrow +
      preview.moves
        .filter((m) => m.merged)
        .map((m) => {
          const x = (m.to % s.puzzle.w) * cell + 4;
          const y = Math.floor(m.to / s.puzzle.w) * cell + 4;
          return `<rect x="${x}" y="${y}" width="${cell - 8}" height="${cell - 8}" rx="6" fill="none" stroke="#fff4cc" stroke-dasharray="6 3" stroke-width="4"/>`;
        })
        .join('');
  }
}

function wire() {
  root.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((el) => {
    el.onpointerdown = () => el.classList.add('pressing');
    el.onpointerup = () => el.classList.remove('pressing');
    el.onpointercancel = () => el.classList.remove('pressing');
    el.onpointerleave = () => el.classList.remove('pressing');
    el.onclick = () => act(el.dataset.action!);
  });

  root.querySelectorAll<HTMLInputElement>('[data-setting]').forEach(
    (el) =>
      (el.onchange = () => {
        audio[el.dataset.setting as keyof AudioSettings] = el.checked;

        writeStored('tint-tactics-audio', audio);
        sound.unlock();
        sound.cue('select');
      }),
  );

  root
    .querySelector<HTMLSelectElement>('[data-difficulty]')
    ?.addEventListener('change', (e) => {
      dispatch({
        type: 'SET_DIFFICULTY',
        payload: {
          difficulty: Number((e.target as HTMLSelectElement).value) as
            | 0
            | 1
            | 2,
        },
      });
      persist();
    });

  const boardEl = root.querySelector<HTMLElement>('.board-wrap');
  if (boardEl && data.run) {
    boardEl.onpointerdown = (e) => {
      if (startPoint || data.run?.status !== 'active' || e.button !== 0) return;
      // A new physical gesture owns the already-committed board immediately.
      boardEl.querySelector('.slab')?.classList.remove('transition');
      boardEl
        .querySelectorAll('.previous, .bloom')
        .forEach((layer) => layer.remove());
      startPoint = { id: e.pointerId, x: e.clientX, y: e.clientY };
      dragDir = null;
      boardEl.classList.add('dragging');
      boardEl.setPointerCapture(e.pointerId);
    };
    boardEl.onpointermove = (e) => {
      if (!startPoint || e.pointerId !== startPoint.id || !data.run) return;
      const dx = e.clientX - startPoint.x;
      const dy = e.clientY - startPoint.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) {
        if (dragDir) {
          dragDir = null;
          updateDragPreview(boardEl, data.run, null);
        }
        return;
      }
      const nextDir: Direction =
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? 'right'
            : 'left'
          : dy > 0
            ? 'down'
            : 'up';
      if (nextDir !== dragDir) {
        dragDir = nextDir;
        updateDragPreview(boardEl, data.run, dragDir);
      }
    };
    boardEl.onpointercancel = boardEl.onlostpointercapture = (e) => {
      if (e.pointerId !== startPoint?.id) return;
      startPoint = null;
      dragDir = null;
      boardEl.classList.remove('dragging');
      if (data.run) updateDragPreview(boardEl, data.run, null);
    };
    boardEl.onpointerup = (e) => {
      if (!startPoint || e.pointerId !== startPoint.id) return;
      boardEl.classList.remove('dragging');
      const dx = e.clientX - startPoint.x;
      const dy = e.clientY - startPoint.y;
      startPoint = null;
      dragDir = null;
      if (data.run) updateDragPreview(boardEl, data.run, null);
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 32) return;
      move(
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? 'right'
            : 'left'
          : dy > 0
            ? 'down'
            : 'up',
      );
    };
  }
}

function act(action: string) {
  sound.unlock();
  if (action.startsWith('move:')) return move(action.slice(5) as Direction);
  if (action.startsWith('contract:')) return start(Number(action.slice(9)));
  if (action === 'new') start();
  else if (action === 'daily') start(0, 'daily');
  else if (action === 'endless') start(0, 'endless');
  else if (action === 'continue' || action === 'resume') go('game');
  else if (action === 'pause') go('pause');
  else if (action === 'restart')
    start(data.run?.puzzle.id ?? 0, data.run?.mode ?? 'campaign');
  else if (action === 'next') start(data.run!.puzzle.id + 1);
  else if (action === 'undo' && data.run) {
    clearHint();
    const after = data.run;
    if (
      dispatch({ type: 'UNDO', payload: null }).some(
        (event) => event.type === 'UNDONE',
      )
    ) {
      combo = 0;
      sound.cue('undo');
      persist();
      render({ before: data.run!, after, reverse: true });
    }
  } else if (action === 'hint' && data.run) {
    if (data.run.mode === 'endless') {
      hint = 'Keep high tiles cornered and leave space for spawns.';
      render();
      return;
    }
    hintDir = null;
    hint = 'Solving…';
    render();
    hintWorker?.terminate();
    hintWorker = new Worker(new URL('./hints.ts', import.meta.url), {
      type: 'module',
    });
    hintWorker.onmessage = (e) => {
      hint = e.data
        ? `Try ${String(e.data).toUpperCase()} — on optimal route.`
        : 'No route within search budget. Undo a step.';
      if (e.data) {
        hintDir = e.data;
        sound.cue('hint');
        dispatch({ type: 'HINT_USED', payload: null });
      }
      persist();
      render();
      hintWorker?.terminate();
      hintWorker = undefined;
    };
    hintWorker.postMessage(data.run);
  } else if (action === 'settings') {
    back = screen;
    go('settings');
  } else if (action === 'back') go(back);
  else if (action === 'home') go('menu');
  else go(action);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'game') {
    persist();
    go('pause');
  }
});

document.addEventListener('keydown', (e) => {
  const d: Record<string, Direction> = {
    ArrowUp: 'up',
    ArrowRight: 'right',
    ArrowDown: 'down',
    ArrowLeft: 'left',
  };
  if (d[e.key] && screen === 'game') {
    e.preventDefault();
    move(d[e.key]);
  }
});

render();
registerPWA();
