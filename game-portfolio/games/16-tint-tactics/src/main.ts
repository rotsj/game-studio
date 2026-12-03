import './style.css';
import puzzles from './puzzles.json';
import {
  DIRECTIONS,
  FAMILIES,
  WILD,
  ANCHOR,
  newGame,
  endlessGame,
  slide,
  undo,
  validState,
  value,
  hash,
  type State,
  type Puzzle,
  type Direction,
} from './rules';
import {
  Sound,
  defaultAudio,
  readStored,
  writeStored,
  registerPWA,
  type AudioSettings,
} from './platform';
type Progress = {
  version: 1;
  run: State | null;
  stars: number[];
  best: number;
  played: number;
  hints: number;
  undos: number;
  tutorial: boolean;
  difficulty: 0 | 1 | 2;
  daily: Record<string, number>;
  recorded: boolean;
};
const valid = (v: unknown): v is Progress => {
  const s = v as Progress;
  return (
    !!s &&
    s.version === 1 &&
    (s.run === null || validState(s.run)) &&
    Array.isArray(s.stars) &&
    s.stars.length === 48 &&
    s.stars.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
    ['best', 'played', 'hints', 'undos'].every(
      (k) => Number.isInteger(s[k as keyof Progress]) && Number(s[k as keyof Progress]) >= 0,
    ) &&
    typeof s.tutorial === 'boolean' &&
    typeof s.recorded === 'boolean' &&
    [0, 1, 2].includes(s.difficulty) &&
    !!s.daily &&
    Object.values(s.daily).every(Number.isFinite)
  );
};
const data = readStored<Progress>(
  'tint-tactics-save',
  () => ({
    version: 1,
    run: null,
    stars: Array(48).fill(0),
    best: 0,
    played: 0,
    hints: 0,
    undos: 0,
    tutorial: false,
    difficulty: 0,
    daily: {},
    recorded: false,
  }),
  valid,
);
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
const sound = new Sound(audio, [261.63, 329.63, 392, 329.63, 293.66, 349.23], 'sine');
const root = document.getElementById('app')!;
let screen = 'menu',
  back = 'menu',
  lesson = false,
  hint = '',
  hintWorker: Worker | undefined,
  startPoint: { x: number; y: number } | null = null;
const button = (text: string, action: string, more = '') =>
  `<button data-action="${action}" ${more}>${text}</button>`;
const persist = () => writeStored('tint-tactics-save', data);
const day = () => Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));
function face(n: number, x: number, y: number, size: number, kind = '') {
  const number = value(n),
    color =
      n === WILD ? '#ffd54f' : number === 1 ? '#26c2df' : number === 2 ? '#ff7169' : '#fffaf0',
    ink = number <= 2 && n !== WILD ? '#fff' : '#283b49';
  if (n === -1)
    return `<rect x="${x + 4}" y="${y + 4}" width="${size - 8}" height="${size - 8}" rx="9" fill="#81939b"/><path d="M${x + 18} ${y + 18}L${x + size - 18} ${y + size - 18}M${x + size - 18} ${y + 18}L${x + 18} ${y + size - 18}" stroke="#b9c7cb" stroke-width="5"/>`;
  if (n === -2)
    return `<rect x="${x + 4}" y="${y + 4}" width="${size - 8}" height="${size - 8}" rx="9" fill="#bce9ee" stroke="#3f9caf" stroke-width="3"/><path d="M${x + 14} ${y + 22}L${x + size - 20} ${y + size - 17}M${x + size - 22} ${y + 15}L${x + 18} ${y + size - 24}" stroke="#fff" stroke-width="4"/>`;
  if (n === 0)
    return `<rect x="${x + 5}" y="${y + 5}" width="${size - 10}" height="${size - 10}" rx="9" fill="#b3c3c8"/>`;
  return `<g class="tile ${kind}"><rect x="${x + 4}" y="${y + 8}" width="${size - 8}" height="${size - 10}" rx="10" fill="#718c98"/><rect x="${x + 4}" y="${y + 3}" width="${size - 8}" height="${size - 10}" rx="10" fill="${color}"/><text x="${x + size / 2}" y="${y + size * 0.52}" text-anchor="middle" fill="${ink}" font-family="system-ui" font-size="${number >= 1000 ? 22 : number >= 100 ? 28 : 36}" font-weight="850">${n === WILD ? '✦' : number}</text><circle cx="${x + size * 0.35}" cy="${y + size * 0.7}" r="2.5" fill="${ink}"/><circle cx="${x + size * 0.65}" cy="${y + size * 0.7}" r="2.5" fill="${ink}"/><path d="M${x + size * 0.44} ${y + size * 0.77}Q${x + size * 0.5} ${y + size * 0.83} ${x + size * 0.56} ${y + size * 0.77}" fill="none" stroke="${ink}" stroke-width="2.5"/>${n > ANCHOR ? `<path d="M${x + size * 0.5} ${y + 7}V${y + 19}M${x + size * 0.39} ${y + 14}Q${x + size * 0.5} ${y + 26} ${x + size * 0.61} ${y + 14}" fill="none" stroke="#d36b2d" stroke-width="3"/>` : ''}</g>`;
}
function board(s: State) {
  const cell = 80;
  return `<svg viewBox="0 0 ${s.puzzle.w * cell} ${s.puzzle.h * cell}" aria-label="${s.puzzle.w} by ${s.puzzle.h} sliding puzzle" role="img">${s.board.map((n, i) => face(n, (i % s.puzzle.w) * cell, Math.floor(i / s.puzzle.w) * cell, cell, s.last.some((a) => a.to === i) ? 'moved' : '')).join('')}${s.puzzle.family === 4 ? `<rect x="1" y="${(s.phase % s.puzzle.h) * cell + 1}" width="${s.puzzle.w * cell - 2}" height="${cell - 2}" rx="8" fill="none" stroke="#f2c440" stroke-width="4" stroke-dasharray="6 5"/>` : ''}</svg>`;
}
function cover() {
  return `<svg viewBox="0 0 360 260" aria-hidden="true"><g transform="translate(15 40) rotate(-12 60 60)">${face(1, 0, 0, 130)}</g><g transform="translate(205 45) rotate(12 60 60)">${face(2, 0, 0, 130)}</g><g transform="translate(113 115)">${face(3, 0, 0, 135)}</g><path d="M165 32H195M180 17V47" stroke="#ff7169" stroke-width="10" stroke-linecap="round"/></svg>`;
}
function go(to: string) {
  screen = to;
  hint = '';
  hintWorker?.terminate();
  hintWorker = undefined;
  if (to === 'game') sound.resume();
  else sound.stop();
  render();
  window.scrollTo(0, 0);
}
function start(id = 0, mode: State['mode'] = 'campaign') {
  sound.unlock();
  const seed = mode === 'daily' ? day() : Math.floor(Math.random() * 1e8);
  const p = structuredClone(puzzles[mode === 'daily' ? hash(seed) % 48 : id]) as Puzzle;
  if (data.difficulty === 1) p.budget = Math.max(p.par, p.budget - 2);
  if (data.difficulty === 2) p.budget = p.par;
  data.run =
    mode === 'endless'
      ? endlessGame(seed, data.difficulty)
      : newGame(p, mode, seed, data.difficulty);
  data.hints = 0;
  data.undos = 0;
  data.recorded = false;
  persist();
  go(data.tutorial ? 'game' : 'tutorial');
}
function move(d: Direction) {
  const r = data.run;
  if (screen !== 'game' || !r) return;
  if (slide(r, d)) {
    sound.unlock();
    sound.tone(r.last.some((t) => t.value >= 3) ? 392 : 261.63, 0.1);
    hint = '';
    settle();
    persist();
    render();
  } else {
    hint = 'That edge holds. Try another direction.';
    render();
  }
}
function settle() {
  const r = data.run!;
  data.best = Math.max(data.best, r.score);
  if (r.status === 'active' || data.recorded) return;
  data.recorded = true;
  data.played++;
  if (r.status === 'won') {
    const stars = data.hints ? 1 : data.undos || r.moves > r.puzzle.par ? 2 : 3;
    if (r.mode === 'campaign') data.stars[r.puzzle.id] = Math.max(data.stars[r.puzzle.id], stars);
    if (r.mode === 'daily')
      data.daily[String(r.seed)] = Math.max(data.daily[String(r.seed)] ?? 0, stars);
  }
}
const objectives = (s: State) =>
  `${s.mode === 'endless' ? 'Keep the table alive' : `Make ${s.puzzle.target}`}${s.puzzle.need.anchors ? ' · free an anchor' : ''}${s.puzzle.need.glass ? ` · break ${s.puzzle.need.glass} glass` : ''}${s.puzzle.need.wild ? ' · merge a wild' : ''}`;
function render() {
  root.innerHTML = `<main class="${audio.reducedMotion ? 'quiet' : ''}">${
    screen === 'menu'
      ? `<section class="title"><span class="eyebrow">SMALL NUMBERS. BIG PERSONALITIES.</span><h1>TINT<span>TACTICS</span><i>!</i></h1><div class="cover">${cover()}</div><p class="tagline">Slide tiles to combine their numbers and meet the board’s target. Plan around tiles that cannot move.</p><div class="menu">${data.run ? button('Continue puzzle <b>↗</b>', 'continue', 'data-testid="continue" class="cyan"') : ''}${button('Start a tile puzzle <b>→</b>', 'new', 'data-testid="new-game" class="coral"')}<div class="duo">${button('Daily mix', 'daily')}${button('Endless table', 'endless')}</div>${button(`48 little challenges <b>${data.stars.filter(Boolean).length}/48</b>`, 'book')}<div class="duo">${button('Settings', 'settings', 'data-testid="settings"')}${button('Credits', 'credits', 'data-testid="credits"')}</div></div><p class="fine">1 + 2 → 3 · Equal friends double.</p></section>`
      : screen === 'tutorial'
        ? `<section class="sheet"><span class="eyebrow">MEET YOUR NEW FRIENDS</span><h2>One needs two.</h2><div class="lesson">${cover()}</div><p>Swipe the whole table one step. Blue 1 joins coral 2 to make 3. From 3 onward, equal numbers double.</p>${button(lesson ? '3! Nice introduction.' : 'Practice: slide 1 into 2', 'lesson', 'data-action="lesson" class="cyan"')}<p>Anchors stay put until a friend merges into them. Merge beside glass to crack it. Yellow wilds double a 3 or larger tile.</p><p>Contracts have no random spawns. Your move budget is visible. Undo is free; finishing at par without help earns the third star.</p>${button('Take a seat', 'tutorial', 'data-testid="tutorial-start" class="coral" ' + (lesson ? '' : 'disabled'))}</section>`
        : screen === 'game' && data.run
          ? game()
          : screen === 'pause'
            ? `<section class="sheet"><span class="eyebrow">HOLD THAT THOUGHT</span><h2>Everybody<br>stay put.</h2><div class="mini-face"><svg viewBox="0 0 100 100">${face(3, 0, 0, 100)}</svg></div>${button('Back to the table', 'resume', 'data-testid="resume" class="cyan"')}${button('Fresh start', 'restart', 'data-testid="restart"')}${button('Settings', 'settings', 'data-testid="settings"')}${button('Home', 'home')}</section>`
            : screen === 'settings'
              ? `<section class="sheet"><span class="eyebrow">A TABLE FOR YOU</span><h2>Make yourself<br>comfortable.</h2>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label class="toggle">${{ music: 'Little tune', sfx: 'Happy taps', reducedMotion: 'Reduced motion' }[k]}<input type="checkbox" data-setting="${k}" data-testid="${k}" ${audio[k] ? 'checked' : ''}></label>`).join('')}<label class="difficulty">Contract difficulty<select data-difficulty><option value="0" ${data.difficulty === 0 ? 'selected' : ''}>Room to think · standard moves</option><option value="1" ${data.difficulty === 1 ? 'selected' : ''}>Tight squeeze · two fewer moves</option><option value="2" ${data.difficulty === 2 ? 'selected' : ''}>Perfection · exact par</option></select></label><p>Applies to the next table. Endless difficulty changes incoming tiles; Perfection also adds an obstacle.</p>${button('Back', 'back', 'data-testid="back" class="cyan"')}</section>`
              : screen === 'book'
                ? `<section class="sheet"><span class="eyebrow">THE LITTLE BOOK OF BIG IDEAS</span><h2>48 tables.<br>Six ways to think.</h2><p>${data.stars.reduce((a, b) => a + b, 0)}/144 stars · ${data.played} tables played · best endless score ${data.best}</p>${FAMILIES.map(
                    (name, f) =>
                      `<h3>${f + 1}. ${name}</h3><div class="contract-grid">${puzzles
                        .filter((p) => p.family === f)
                        .map((p) =>
                          button(
                            `${p.id + 1}<small>${'★'.repeat(data.stars[p.id]) || '○'}</small>`,
                            `contract:${p.id}`,
                            `aria-label="Contract ${p.id + 1}"`,
                          ),
                        )
                        .join('')}</div>`,
                  ).join(
                    '',
                  )}<h3>Daily record</h3><p>${Object.keys(data.daily).length} shared tables finished.</p>${button('Home', 'home', 'data-testid="back"')}</section>`
                : `<section class="sheet"><span class="eyebrow">MADE WITH A LITTLE CHARACTER</span><h2>Tint Tactics</h2><p>Original sliding puzzles, SVG characters and synthesized tunes. Visual reference: Threes’ warm white, cyan, coral and playful tile faces. No original game art or level data is used.</p><p>48 independently solved contracts across six mechanic families, three difficulties, daily tables and endless play. No purchases, ads or accounts. Progress stays on this device.</p>${button('Back', 'home', 'data-testid="back" class="cyan"')}</section>`
  }</main>`;
  wire();
}
function game() {
  const s = data.run!;
  return `<header><div><span class="eyebrow">${s.mode === 'campaign' ? `TABLE ${s.puzzle.id + 1} / 48` : s.mode === 'daily' ? 'TODAY’S MIX' : 'THE ENDLESS TABLE'}</span><h2>${s.mode === 'endless' ? s.score + ' points' : FAMILIES[s.puzzle.family]}</h2></div>${button('Ⅱ', 'pause', 'data-testid="pause" aria-label="Pause"')}</header><p class="objective">${objectives(s)}</p><div class="meters"><span>${s.mode === 'endless' ? `Next <b>${s.next}</b>` : `Moves <b>${s.moves}/${s.puzzle.budget}</b>`}</span><span>${s.mode === 'endless' ? `Best <b>${data.best}</b>` : `Par <b>${s.puzzle.par}</b>`}</span></div><div class="board-wrap" data-testid="game-board" tabindex="0" aria-label="Swipe the table in any direction">${board(s)}</div>${s.puzzle.family === 4 ? `<p class="mechanic">Yellow lane ${(s.phase % s.puzzle.h) + 1} cannot slide sideways this turn.</p>` : s.puzzle.family === 5 ? `<p class="mechanic">Turntable: your arrows turn ${(s.phase % 4) * 90}° clockwise.</p>` : ''}${s.status === 'active' ? `<div class="direction-pad">${DIRECTIONS.map((d, i) => button(['↑', '→', '↓', '←'][i], `move:${d}`, `data-dir="${d}" aria-label="Slide ${d}"`)).join('')}</div><div class="duo tools">${button('↶ Undo', 'undo', s.history.length ? '' : 'disabled')}${button('A little hint', 'hint')}</div><p class="hint" role="status">${hint || 'Swipe the table, or tap an arrow.'}</p>` : `<section class="result" data-testid="result"><span class="eyebrow">${s.status === 'won' ? 'A BEAUTIFUL COMBINATION' : 'A LITTLE TOO CROWDED'}</span><h2>${s.status === 'won' ? 'Everybody fits.' : 'Let’s untangle it.'}</h2><p>${s.status === 'won' ? `${s.moves} moves. ${data.hints ? 'A hint helped this time.' : data.undos ? 'A little revision paid off.' : 'All your own work.'}` : s.mode === 'endless' ? `${s.score} points. Biggest friend: ${Math.max(...s.board.map(value))}.` : 'Try the order of your merges. Undo returns to the last decision.'}</p>${s.status === 'won' && s.mode === 'campaign' && s.puzzle.id < 47 ? button('Meet the next table →', 'next', 'class="coral"') : ''}${s.status === 'lost' ? button('Undo the last nudge', 'undo', 'class="cyan"') : ''}${button('Try this table again', 'restart', 'data-testid="restart"')}${button('The little book', 'book')}</section>`}`;
}
function wire() {
  root
    .querySelectorAll<HTMLButtonElement>('[data-action]')
    .forEach((el) => (el.onclick = () => act(el.dataset.action!)));
  root.querySelectorAll<HTMLInputElement>('[data-setting]').forEach(
    (el) =>
      (el.onchange = () => {
        audio[el.dataset.setting as keyof AudioSettings] = el.checked;
        sound.settings = audio;
        writeStored('tint-tactics-audio', audio);
        sound.unlock();
        sound.tone(330);
      }),
  );
  root.querySelector<HTMLSelectElement>('[data-difficulty]')?.addEventListener('change', (e) => {
    data.difficulty = Number((e.target as HTMLSelectElement).value) as 0 | 1 | 2;
    persist();
  });
  const board = root.querySelector<HTMLElement>('.board-wrap');
  if (board) {
    board.onpointerdown = (e) => {
      startPoint = { x: e.clientX, y: e.clientY };
      board.setPointerCapture(e.pointerId);
    };
    board.onpointercancel = () => (startPoint = null);
    board.onpointerup = (e) => {
      if (!startPoint) return;
      const dx = e.clientX - startPoint.x,
        dy = e.clientY - startPoint.y;
      startPoint = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 35) return;
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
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
  else if (action === 'restart') start(data.run?.puzzle.id ?? 0, data.run?.mode ?? 'campaign');
  else if (action === 'next') start(data.run!.puzzle.id + 1);
  else if (action === 'lesson') {
    lesson = true;
    render();
    sound.tone(392);
  } else if (action === 'tutorial') {
    data.tutorial = true;
    persist();
    go('game');
  } else if (action === 'undo' && data.run) {
    if (undo(data.run)) {
      data.undos++;
      data.recorded = false;
      persist();
      render();
    }
  } else if (action === 'hint' && data.run) {
    if (data.run.mode === 'endless') {
      hint = 'Keep larger friends together and leave room for the next little tile.';
      render();
      return;
    }
    hint = 'Thinking about the whole table…';
    render();
    hintWorker?.terminate();
    hintWorker = new Worker(new URL('./hints.ts', import.meta.url), { type: 'module' });
    hintWorker.onmessage = (e) => {
      hint = e.data
        ? `Try ${e.data}. This is one step on a complete route.`
        : 'This position has no route within the search budget. Undo a few moves.';
      if (e.data) data.hints++;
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
