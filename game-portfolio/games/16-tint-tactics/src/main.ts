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
  previewSlide,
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

const PALETTE = {
  bg: '#ffffff',
  surface: '#f0f0f2',
  ink: '#111113',
  accent: '#00a896',
  alert: '#ff3b6b',
} as const;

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

let screen = 'menu';
let back = 'menu';
let hint = '';
let combo = 0;
let bestCombo = 0;
let hasTouched = false;
let hintWorker: Worker | undefined;
let startPoint: { x: number; y: number } | null = null;
let dragDir: Direction | null = null;

const button = (text: string, action: string, more = '') =>
  `<button data-action="${action}" ${more}>${text}</button>`;
const persist = () => writeStored('tint-tactics-save', data);
const day = () => Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));

function tileSwatch(number: number): { fill: string; ink: string; bar: string | null } {
  if (number === 1) return { fill: PALETTE.accent, ink: PALETTE.bg, bar: null };
  if (number === 2) return { fill: PALETTE.alert, ink: PALETTE.bg, bar: null };
  if (number === 3) return { fill: PALETTE.ink, ink: PALETTE.bg, bar: PALETTE.accent };
  if (number === 6) return { fill: PALETTE.surface, ink: PALETTE.ink, bar: PALETTE.accent };
  if (number === 12) return { fill: PALETTE.surface, ink: PALETTE.ink, bar: PALETTE.alert };
  if (number === 24) return { fill: PALETTE.ink, ink: PALETTE.bg, bar: PALETTE.alert };
  if (number === 48) return { fill: PALETTE.accent, ink: PALETTE.bg, bar: PALETTE.ink };
  if (number >= 96) return { fill: PALETTE.alert, ink: PALETTE.bg, bar: PALETTE.ink };
  return { fill: PALETTE.surface, ink: PALETTE.ink, bar: PALETTE.accent };
}

function face(n: number, x: number, y: number, size: number, kind = '', idx = -1) {
  const pad = 4;
  const w = size - pad * 2;
  const rx = Math.round(size * 0.22); // ~18px soft squircle proportion
  const number = value(n);

  // Blocked cell
  if (n === -1) {
    return `<g data-cell="${idx}">
      <rect x="${x + pad}" y="${y + pad}" width="${w}" height="${w}" rx="${rx}" fill="${PALETTE.ink}"/>
      <path d="M${x + 22} ${y + 22}L${x + size - 22} ${y + size - 22}M${x + size - 22} ${y + 22}L${x + 22} ${y + size - 22}" stroke="${PALETTE.surface}" stroke-opacity="0.28" stroke-width="4" stroke-linecap="round"/>
    </g>`;
  }

  // Glass catalyst cell
  if (n === -2) {
    return `<g data-cell="${idx}">
      <rect x="${x + pad}" y="${y + pad}" width="${w}" height="${w}" rx="${rx}" fill="${PALETTE.surface}"/>
      <rect x="${x + pad}" y="${y + pad}" width="${w}" height="${w}" rx="${rx}" fill="${PALETTE.accent}" fill-opacity="0.16"/>
      <path d="M${x + 18} ${y + 26}L${x + size - 22} ${y + size - 18}M${x + size - 24} ${y + 18}L${x + 22} ${y + size - 26}" stroke="${PALETTE.accent}" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="${x + size * 0.5}" cy="${y + size * 0.5}" r="4" fill="${PALETTE.accent}"/>
    </g>`;
  }

  // Empty cell
  if (n === 0) {
    return `<g data-cell="${idx}">
      <rect x="${x + pad}" y="${y + pad}" width="${w}" height="${w}" rx="${rx}" fill="${PALETTE.surface}"/>
      <circle cx="${x + size / 2}" cy="${y + size / 2}" r="2.5" fill="${PALETTE.ink}" fill-opacity="0.1"/>
    </g>`;
  }

  // Wild tile
  if (n === WILD) {
    return `<g class="tile-group ${kind ? 'tile ' + kind : ''}" data-tile="${idx}">
      <rect x="${x + pad}" y="${y + pad}" width="${w}" height="${w}" rx="${rx}" fill="${PALETTE.ink}"/>
      <circle cx="${x + size * 0.36}" cy="${y + size * 0.36}" r="${size * 0.14}" fill="${PALETTE.accent}"/>
      <circle cx="${x + size * 0.64}" cy="${y + size * 0.64}" r="${size * 0.14}" fill="${PALETTE.alert}"/>
      <text x="${x + size / 2}" y="${y + size * 0.61}" text-anchor="middle" fill="${PALETTE.bg}" font-family="system-ui, sans-serif" font-size="${Math.round(size * 0.42)}" font-weight="800">✦</text>
    </g>`;
  }

  const { fill, ink, bar } = tileSwatch(number);
  const fontSize =
    number >= 1000
      ? Math.round(size * 0.27)
      : number >= 100
        ? Math.round(size * 0.34)
        : Math.round(size * 0.44);

  return `<g class="tile-group ${kind ? 'tile ' + kind : ''}" data-tile="${idx}">
    <rect x="${x + pad}" y="${y + pad}" width="${w}" height="${w}" rx="${rx}" fill="${fill}"/>
    ${bar ? `<rect x="${x + pad + 10}" y="${y + size - pad - 10}" width="${w - 20}" height="5" rx="2.5" fill="${bar}"/>` : ''}
    <text x="${x + size / 2}" y="${y + size * 0.59}" text-anchor="middle" fill="${ink}" font-family="system-ui, sans-serif" font-size="${fontSize}" font-weight="850" letter-spacing="-0.03em">${number}</text>
    <circle cx="${x + size - pad - 11}" cy="${y + pad + 11}" r="2.5" fill="${ink}" fill-opacity="0.28"/>
    ${n > ANCHOR ? `<circle cx="${x + size / 2}" cy="${y + pad + 12}" r="5" fill="${PALETTE.alert}"/><circle cx="${x + size / 2}" cy="${y + pad + 12}" r="2" fill="${PALETTE.bg}"/>` : ''}
  </g>`;
}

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

function board(s: State) {
  const cell = 80;
  const W = s.puzzle.w * cell;
  const H = s.puzzle.h * cell;
  const cue = findOnboardingCue(s);

  const cellsSvg = s.board
    .map((n, i) => {
      const x = (i % s.puzzle.w) * cell;
      const y = Math.floor(i / s.puzzle.w) * cell;
      const hit = s.last.find((a) => a.to === i);
      const kind = hit ? (hit.merged ? 'merged' : 'moved') : '';
      // Always render empty slot underneath moving tiles so drag preview looks physical
      const under = n > 0 ? face(0, x, y, cell, '', i) : '';
      return under + face(n, x, y, cell, kind, i);
    })
    .join('');

  // Rush hour locked lane indicator (borderless riso stripe)
  const lockedRow = s.puzzle.family === 4 ? s.phase % s.puzzle.h : -1;
  const lockOverlay =
    lockedRow >= 0
      ? `<rect x="2" y="${lockedRow * cell + 2}" width="${W - 4}" height="${cell - 4}" rx="16" fill="none" stroke="${PALETTE.alert}" stroke-width="3" stroke-dasharray="8 6" opacity="0.75"/>`
      : '';

  // Diegetic zero-text frame-1 onboarding overlay
  let onboardSvg = '';
  if (cue) {
    const fx = (cue.from % s.puzzle.w) * cell + cell / 2;
    const fy = Math.floor(cue.from / s.puzzle.w) * cell + cell / 2;
    const tx = (cue.to % s.puzzle.w) * cell + cell / 2;
    const ty = Math.floor(cue.to / s.puzzle.w) * cell + cell / 2;
    const gx = cue.dir === 'right' ? 30 : cue.dir === 'left' ? -30 : 0;
    const gy = cue.dir === 'down' ? 30 : cue.dir === 'up' ? -30 : 0;

    onboardSvg = `
      <g class="onboard-layer" data-testid="onboarding-cue" pointer-events="none">
        <rect class="onboard-pulse" x="${(cue.from % s.puzzle.w) * cell + 4}" y="${Math.floor(cue.from / s.puzzle.w) * cell + 4}" width="${cell - 8}" height="${cell - 8}" rx="18" fill="none" stroke="${PALETTE.ink}" stroke-width="3.5"/>
        <rect class="onboard-pulse" x="${(cue.to % s.puzzle.w) * cell + 4}" y="${Math.floor(cue.to / s.puzzle.w) * cell + 4}" width="${cell - 8}" height="${cell - 8}" rx="18" fill="none" stroke="${PALETTE.accent}" stroke-width="3.5"/>
        <line x1="${fx}" y1="${fy}" x2="${tx}" y2="${ty}" stroke="${PALETTE.ink}" stroke-width="3" stroke-dasharray="4 4" stroke-linecap="round"/>
        <g transform="translate(${fx - 14} ${fy - 14})">
          <g class="onboard-hand" style="--gx:${gx}px;--gy:${gy}px">
            <circle cx="14" cy="14" r="16" fill="${PALETTE.bg}" fill-opacity="0.94"/>
            <circle cx="14" cy="14" r="7" fill="${PALETTE.alert}"/>
            <path d="M14 2V-4M14 26V32M2 14H-4M26 14H32" stroke="${PALETTE.ink}" stroke-width="2" stroke-linecap="round" opacity="0.4"/>
          </g>
        </g>
      </g>`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" aria-label="${s.puzzle.w} by ${s.puzzle.h} sliding puzzle" role="img">
    ${cellsSvg}
    ${lockOverlay}
    <g class="drag-preview-layer" pointer-events="none"></g>
    ${onboardSvg}
  </svg>`;
}

function cover() {
  return `<svg viewBox="0 0 320 210" aria-hidden="true">
    <g transform="translate(18 28) rotate(-8 55 55)">${face(1, 0, 0, 110)}</g>
    <g transform="translate(192 32) rotate(8 55 55)">${face(2, 0, 0, 110)}</g>
    <g transform="translate(102 88)">${face(3, 0, 0, 116)}</g>
    <circle cx="160" cy="36" r="14" fill="${PALETTE.surface}"/>
    <path d="M153 36H167M160 29V43" stroke="${PALETTE.ink}" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`;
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
  combo = 0;
  bestCombo = 0;
  hasTouched = false;
  persist();
  go('game');
}

function move(d: Direction) {
  const r = data.run;
  if (screen !== 'game' || !r) return;
  hasTouched = true;
  if (!data.tutorial) {
    data.tutorial = true;
  }
  if (slide(r, d)) {
    sound.unlock();
    const mergesInMove = r.last.filter((t) => t.merged).length;
    if (mergesInMove > 0) {
      combo += mergesInMove;
      bestCombo = Math.max(bestCombo, combo);
      // Pitch-escalating WebAudio (+1 semitone per combo step)
      const freq = 261.63 * Math.pow(2, Math.min(combo, 12) / 12);
      sound.tone(freq, 0.12, 0.08);
      if (mergesInMove >= 2) {
        setTimeout(() => sound.tone(freq * 1.25, 0.14, 0.07), 55);
      }
    } else {
      combo = 0;
      sound.tone(220, 0.08, 0.05);
    }
    hint = '';
    settle();
    if (r.status === 'won') {
      setTimeout(() => sound.tone(523.25, 0.16, 0.08), 80);
      setTimeout(() => sound.tone(659.25, 0.22, 0.08), 180);
    } else if (r.status === 'lost') {
      setTimeout(() => sound.tone(196, 0.18, 0.07), 80);
    }
    persist();
    render();
  } else {
    sound.tone(150, 0.06, 0.04);
    hint = 'Edge locked — try another direction.';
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

const objectiveBadges = (s: State) => {
  if (s.mode === 'endless') return `Next <strong>${s.next}</strong>`;
  const parts = [`Target <strong>${s.puzzle.target}</strong>`];
  if (s.puzzle.need.anchors) parts.push(`⚓ ${s.anchors}/${s.puzzle.need.anchors}`);
  if (s.puzzle.need.glass) parts.push(`◇ ${s.glass}/${s.puzzle.need.glass}`);
  if (s.puzzle.need.wild) parts.push(`✦ ${s.wild}/${s.puzzle.need.wild}`);
  return parts.join(' · ');
};

function render() {
  root.innerHTML = `<main class="${audio.reducedMotion ? 'quiet' : ''}">${
    screen === 'menu'
      ? `<section class="title">
          <div class="title-head">
            <span class="studio-mark"><i class="studio-dot teal"></i><i class="studio-dot pink"></i><i class="studio-dot ink"></i><span class="eyebrow">PANTONE RISOGRAPH STUDIO</span></span>
            <h1>TINT<span>TACTICS</span></h1>
          </div>
          <div class="cover">${cover()}</div>
          <p class="tagline">1 + 2 → 3. Equal tiles double. Slide the board within par.</p>
          <div class="menu">
            ${data.run ? button('Continue puzzle <b>↗</b>', 'continue', 'data-testid="continue" class="btn-accent"') : ''}
            ${button('Play <b>→</b>', 'new', 'data-testid="new-game" class="btn-alert"')}
            <div class="duo">
              ${button('Daily mix', 'daily')}
              ${button('Endless', 'endless')}
            </div>
            ${button(`48 tables <b class="mono">${data.stars.filter(Boolean).length}/48</b>`, 'book')}
            <div class="duo">
              ${button('Settings', 'settings', 'data-testid="settings"')}
              ${button('Credits', 'credits', 'data-testid="credits"')}
            </div>
          </div>
          <p class="fine">48 SOLVED BOARDS · 144 STARS · OFFLINE READY</p>
        </section>`
      : screen === 'game' && data.run
        ? game()
        : screen === 'pause'
          ? `<section class="sheet">
              <span class="eyebrow">PAUSED</span>
              <h2>Hold that<br>thought.</h2>
              <div class="mini-face"><svg viewBox="0 0 100 100">${face(3, 0, 0, 100)}</svg></div>
              ${button('Resume', 'resume', 'data-testid="resume" class="btn-accent"')}
              ${button('Instant retry', 'restart', 'data-testid="restart"')}
              ${button('Settings', 'settings', 'data-testid="settings"')}
              ${button('Home', 'home')}
            </section>`
          : screen === 'settings'
            ? `<section class="sheet">
                <span class="eyebrow">STUDIO PREFERENCES</span>
                <h2>Audio &amp;<br>motion.</h2>
                ${(['music', 'sfx', 'reducedMotion'] as const)
                  .map(
                    (k) =>
                      `<label class="toggle">${{ music: 'Ambient pulse', sfx: 'Tactile taps', reducedMotion: 'Reduced motion' }[k]}<input type="checkbox" data-setting="${k}" data-testid="${k}" ${audio[k] ? 'checked' : ''}></label>`,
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
                  <span class="eyebrow">PANTONE RISOGRAPH EDITION</span>
                  <h2>Tint Tactics</h2>
                  <p>48 independently verified sliding puzzles across six mechanical families, three difficulty budgets, daily seeded tables, and endless play.</p>
                  <p>Zero ads, zero accounts. All progress is stored locally on your device and works offline.</p>
                  ${button('Back', 'home', 'data-testid="back" class="btn-accent"')}
                </section>`
  }</main>`;
  wire();
}

function game() {
  const s = data.run!;
  const isEndless = s.mode === 'endless';
  const stageLabel =
    s.mode === 'campaign'
      ? `TABLE ${String(s.puzzle.id + 1).padStart(2, '0')} / 48`
      : s.mode === 'daily'
        ? 'DAILY MIX'
        : 'ENDLESS';
  const titleLabel = isEndless ? `${s.score} PTS` : FAMILIES[s.puzzle.family];

  const budget = Math.max(1, s.puzzle.budget);
  const pct = isEndless ? Math.min(100, (s.score % 1000) / 10) : Math.min(100, (s.moves / budget) * 100);
  const parPct = isEndless ? 0 : Math.min(100, (s.puzzle.par / budget) * 100);
  const nearLimit = !isEndless && (s.moves > s.puzzle.par || budget - s.moves <= 2);

  const cue = findOnboardingCue(s);
  const leftover = Math.max(0, s.puzzle.budget - s.moves);
  const earnedStars = s.status === 'won' ? (data.hints ? 1 : data.undos || s.moves > s.puzzle.par ? 2 : 3) : 0;
  const maxVal = Math.max(...s.board.map(value));

  return `<div class="game-shell">
    <header class="hud-pill">
      <div class="hud-meta">
        <div class="hud-top-row">
          <span class="hud-stage">${stageLabel}</span>
          <span class="par-numbers">${isEndless ? `BEST ${data.best}` : `${s.moves}/${s.puzzle.budget} · PAR ${s.puzzle.par}`}</span>
        </div>
        <h2 class="hud-title">${titleLabel}</h2>
        ${
          !isEndless
            ? `<div class="par-row">
                <div class="par-track" aria-hidden="true">
                  <div class="par-fill ${nearLimit ? 'warn' : ''}" style="width:${pct}%"></div>
                  <div class="par-tick" style="left:${parPct}%"></div>
                </div>
              </div>`
            : ''
        }
      </div>
      ${button('Ⅱ', 'pause', 'data-testid="pause" class="pause-btn" aria-label="Pause"')}
    </header>

    <div class="status-strip">
      <div class="objective-pill">${objectiveBadges(s)}</div>
      ${combo >= 2 ? `<span class="combo-badge" data-testid="combo-badge">${combo}× CHAIN</span>` : ''}
      ${
        s.puzzle.family === 4
          ? `<span class="mechanic-pill">LANE ${(s.phase % s.puzzle.h) + 1} LOCKED</span>`
          : s.puzzle.family === 5
            ? `<span class="mechanic-pill">↻ ${(s.phase % 4) * 90}°</span>`
            : ''
      }
    </div>

    <div class="board-stage">
      <div class="board-wrap" data-testid="game-board" tabindex="0" aria-label="Swipe the table in any direction">
        ${board(s)}
      </div>
    </div>

    ${
      s.status === 'active'
        ? `<div class="controls-dock">
            <div class="direction-pad">
              ${DIRECTIONS.map((d, i) =>
                button(
                  ['↑', '→', '↓', '←'][i],
                  `move:${d}`,
                  `data-dir="${d}" class="${cue?.dir === d ? 'suggested' : ''}" aria-label="Slide ${d}"`,
                ),
              ).join('')}
            </div>
            <div class="bottom-trio">
              ${button('↶', 'undo', `class="trio-btn" aria-label="Undo" ${s.history.length ? '' : 'disabled'}`)}
              ${button('✦', 'hint', `class="trio-btn ${hint ? 'active-hint' : ''}" aria-label="Hint"`)}
              ${button('↻', 'restart', 'class="trio-btn" data-testid="quick-retry" aria-label="Restart"')}
            </div>
            <p class="hint-line" role="status">${hint || (cue ? 'Swipe or tap the highlighted direction' : 'Swipe board or tap arrows')}</p>
          </div>`
        : `<section class="result" data-testid="result">
            <span class="eyebrow">${s.status === 'won' ? 'TABLE CLEARED' : 'OUT OF MOVES'}</span>
            <h2>${s.status === 'won' ? 'Clean fusion.' : 'So close.'}</h2>
            ${
              s.status === 'won' && !isEndless
                ? `<div class="stars-row" aria-label="${earnedStars} of 3 stars">
                    ${[1, 2, 3].map((n) => `<span class="${n <= earnedStars ? 'star-on' : 'star-off'}">★</span>`).join('')}
                  </div>
                  ${leftover > 0 ? `<span class="bonus-chip">+${leftover * 100} LEFTOVER BONUS (${leftover} MOVES)</span>` : `<span class="bonus-chip">EXACT PAR · ${s.moves} MOVES</span>`}`
                : ''
            }
            ${
              s.status === 'lost' && !isEndless
                ? `<span class="near-miss-chip">${maxVal < s.puzzle.target ? `MAX ${maxVal} / TARGET ${s.puzzle.target}` : '1 OBJECTIVE REMAINING'}</span>`
                : ''
            }
            <p>${
              s.status === 'won'
                ? `${s.moves} moves · best chain ${Math.max(1, bestCombo)}×.`
                : isEndless
                  ? `${s.score} points · max tile ${maxVal}.`
                  : 'Undo one step back or instant-retry.'
            }</p>
            ${s.status === 'won' && s.mode === 'campaign' && s.puzzle.id < 47 ? button('Next table →', 'next', 'class="btn-accent"') : ''}
            ${s.status === 'lost' ? button('Undo last move', 'undo', 'class="btn-accent"') : ''}
            ${button('Instant retry ↻', 'restart', 'data-testid="restart" class="btn-alert"')}
            ${button('Table index', 'book')}
          </section>`
    }
  </div>`;
}

function updateDragPreview(boardEl: HTMLElement, s: State, dir: Direction | null) {
  const groups = boardEl.querySelectorAll<SVGGElement>('[data-tile]');
  const previewLayer = boardEl.querySelector<SVGGElement>('.drag-preview-layer');
  if (!dir) {
    groups.forEach((g) => (g.style.transform = ''));
    if (previewLayer) previewLayer.innerHTML = '';
    return;
  }
  const preview = previewSlide(s, dir);
  if (!preview.changed) {
    groups.forEach((g) => (g.style.transform = ''));
    if (previewLayer) previewLayer.innerHTML = '';
    return;
  }
  const moveMap = new Map(preview.moves.map((m) => [m.from, m]));
  const dx = dir === 'right' ? 10 : dir === 'left' ? -10 : 0;
  const dy = dir === 'down' ? 10 : dir === 'up' ? -10 : 0;
  groups.forEach((g) => {
    const idx = Number(g.dataset.tile);
    g.style.transform = moveMap.has(idx) ? `translate(${dx}px, ${dy}px)` : '';
  });
  if (previewLayer) {
    const cell = 80;
    previewLayer.innerHTML = preview.moves
      .filter((m) => m.merged)
      .map((m) => {
        const x = (m.to % s.puzzle.w) * cell + 4;
        const y = Math.floor(m.to / s.puzzle.w) * cell + 4;
        return `<rect x="${x}" y="${y}" width="${cell - 8}" height="${cell - 8}" rx="18" fill="none" stroke="${PALETTE.accent}" stroke-width="3.5"/>`;
      })
      .join('');
  }
}

function wire() {
  root
    .querySelectorAll<HTMLButtonElement>('[data-action]')
    .forEach((el) => {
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

  const boardEl = root.querySelector<HTMLElement>('.board-wrap');
  if (boardEl && data.run) {
    boardEl.onpointerdown = (e) => {
      startPoint = { x: e.clientX, y: e.clientY };
      dragDir = null;
      boardEl.classList.add('dragging');
      boardEl.setPointerCapture(e.pointerId);
    };
    boardEl.onpointermove = (e) => {
      if (!startPoint || !data.run) return;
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
        Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      if (nextDir !== dragDir) {
        dragDir = nextDir;
        updateDragPreview(boardEl, data.run, dragDir);
      }
    };
    boardEl.onpointercancel = () => {
      startPoint = null;
      dragDir = null;
      boardEl.classList.remove('dragging');
      if (data.run) updateDragPreview(boardEl, data.run, null);
    };
    boardEl.onpointerup = (e) => {
      boardEl.classList.remove('dragging');
      if (!startPoint) return;
      const dx = e.clientX - startPoint.x;
      const dy = e.clientY - startPoint.y;
      startPoint = null;
      dragDir = null;
      if (data.run) updateDragPreview(boardEl, data.run, null);
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 32) return;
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
  else if (action === 'undo' && data.run) {
    if (undo(data.run)) {
      data.undos++;
      data.recorded = false;
      combo = 0;
      persist();
      render();
    }
  } else if (action === 'hint' && data.run) {
    if (data.run.mode === 'endless') {
      hint = 'Keep high tiles cornered and leave space for spawns.';
      render();
      return;
    }
    hint = 'Solving…';
    render();
    hintWorker?.terminate();
    hintWorker = new Worker(new URL('./hints.ts', import.meta.url), { type: 'module' });
    hintWorker.onmessage = (e) => {
      hint = e.data
        ? `Try ${String(e.data).toUpperCase()} — on optimal route.`
        : 'No route within search budget. Undo a step.';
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
