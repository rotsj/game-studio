import './style.css';
import {
  songs,
  createBellwetherHost,
  restoreBellwetherHost,
  songFor,
  sequence,
  beatDuration,
  medal,
  multiplier,
  nearMissSummary,
  validRun,
  type Run,
} from './game';
import {
  Sound,
  defaultAudio,
  readStored,
  writeStored,
  registerPWA,
  type AudioSettings,
} from './platform';

type Save = {
  version: 4;
  unlocked: number;
  medals: number[];
  best: number[];
  run: Readonly<Run> | null;
  engine?: string;
  settings: AudioSettings;
  offset: number;
  tutorial: boolean;
  performances: number;
};

type Ripple = { pad: number; age: number; color: string; strong: boolean };
type Particle = { x: number; y: number; vx: number; vy: number; age: number; color: string; size: number };
type Stamp = { x: number; y: number; text: string; color: string; age: number };

const PAD_COLORS = ['#d83a1e', '#c87d14', '#1d4e68'] as const;
const PAD_NAMES = ['LOW', 'MID', 'HIGH'] as const;
const PAD_ROMAN = ['Ⅰ', 'Ⅱ', 'Ⅲ'] as const;
const FREQUENCIES = [293.66, 369.99, 440];

const blank = (): Save => ({
  version: 4,
  unlocked: 0,
  medals: Array(songs.length).fill(0),
  best: Array(songs.length).fill(0),
  run: null,
  settings: defaultAudio(),
  offset: 0,
  tutorial: false,
  performances: 0,
});

function valid(v: unknown): v is Save {
  if (!v || typeof v !== 'object') return false;
  const s = v as Save;
  return (
    s.version === 4 &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= 0 &&
    s.unlocked < songs.length &&
    [s.medals, s.best].every(
      (a) =>
        Array.isArray(a) &&
        a.length === songs.length &&
        a.every((n) => Number.isFinite(n) && n >= 0),
    ) &&
    (s.run === null || validRun(s.run)) &&
    typeof s.tutorial === 'boolean' &&
    Number.isFinite(s.performances) &&
    Number.isFinite(s.offset) &&
    Math.abs(s.offset) <= 0.15 &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    )
  );
}

const save = readStored('bellwether-save', blank, valid, (v) => {
  if (!v || typeof v !== 'object') return v;
  const old = v as Omit<Partial<Save>, 'version'>;
  const oldVersion = (v as { version?: number }).version;
  if (oldVersion === 3) {
    return {
      ...blank(),
      unlocked: Math.min(songs.length - 1, Number(old.unlocked) || 0),
      medals:
        Array.isArray(old.medals) && old.medals.length === songs.length
          ? old.medals
          : blank().medals,
      best: Array.isArray(old.best) && old.best.length === songs.length ? old.best : blank().best,
      settings: old.settings ?? defaultAudio(),
      offset: Number(old.offset) || 0,
      tutorial: Boolean(old.tutorial),
      performances: Number(old.performances) || 0,
    };
  }
  return v;
});

let simulation = save.run ? restoreBellwetherHost(save.run, save.engine) : createBellwetherHost();
if (save.run) save.run = simulation.getState().entities;

const sound = new Sound(save.settings, [146.83, 196, 220, 293.66], 'sine');
const app = document.querySelector<HTMLDivElement>('#app')!;
type Screen = 'menu' | 'play' | 'pause' | 'settings' | 'credits';

let screen: Screen = 'menu';
let back: Screen = 'menu';
let selected = save.unlocked;
let practice = false;
let frame = 0;
let last = 0;
let lastCue = -1;
let lastPhase = '';
let lastRound = -1;
let grade = '';
let canvas: HTMLCanvasElement | null = null;
let width = 390;
let height = 380;
let glow = [0, 0, 0];
let activePads = new Set<number>();
let ripples: Ripple[] = [];
let particles: Particle[] = [];
let stamps: Stamp[] = [];
let hintPad: number | null = null;
const pointers = new Map<number, number>();
const persist = () => {
  save.engine = save.run ? simulation.save() : undefined;
  writeStored('bellwether-save', save);
};

const FOUNDRY_MARK_SVG = `<svg class="foundry-mark" viewBox="0 0 36 36" aria-hidden="true">
  <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" stroke-width="1.5"/>
  <path d="M18 6v24M11 24c0-5 2.5-10 7-10s7 5 7 10Z" fill="none" stroke="currentColor" stroke-width="1.5"/>
  <circle cx="18" cy="26" r="2" fill="#d83a1e"/>
</svg>`;

const HERO_BELLS_SVG = `<svg class="hero-bells" viewBox="0 0 220 130" aria-hidden="true">
  <line x1="12" y1="16" x2="208" y2="16" stroke="#171614" stroke-width="2"/>
  <line x1="12" y1="22" x2="208" y2="22" stroke="#171614" stroke-width="0.75" stroke-dasharray="3 3"/>
  <g transform="translate(46,16)">
    <line x1="0" y1="0" x2="0" y2="22" stroke="#171614" stroke-width="1.5"/>
    <path d="M-20 64 C-16 42,-14 26,0 22 C14 26,16 42,20 64 Z" fill="#d83a1e" stroke="#171614" stroke-width="2"/>
    <ellipse cx="0" cy="64" rx="20" ry="5" fill="#b42a12" stroke="#171614" stroke-width="1.8"/>
    <circle cx="0" cy="70" r="4" fill="#171614"/>
  </g>
  <g transform="translate(110,16)">
    <line x1="0" y1="0" x2="0" y2="14" stroke="#171614" stroke-width="1.5"/>
    <path d="M-24 76 C-19 50,-17 20,0 14 C17 20,19 50,24 76 Z" fill="#c87d14" stroke="#171614" stroke-width="2"/>
    <ellipse cx="0" cy="76" rx="24" ry="5.5" fill="#9f610d" stroke="#171614" stroke-width="1.8"/>
    <circle cx="0" cy="83" r="4.5" fill="#171614"/>
    <circle cx="0" cy="48" r="34" fill="none" stroke="#c87d14" stroke-width="1" stroke-dasharray="4 4" opacity="0.55"/>
  </g>
  <g transform="translate(174,16)">
    <line x1="0" y1="0" x2="0" y2="26" stroke="#171614" stroke-width="1.5"/>
    <path d="M-18 60 C-14 42,-12 30,0 26 C12 30,14 42,18 60 Z" fill="#1d4e68" stroke="#171614" stroke-width="2"/>
    <ellipse cx="0" cy="60" rx="18" ry="4.5" fill="#13384c" stroke="#171614" stroke-width="1.8"/>
    <circle cx="0" cy="66" r="3.5" fill="#171614"/>
  </g>
</svg>`;

const GHOST_HAND_SVG = `<svg class="ghost-hand-svg" viewBox="0 0 48 48" aria-hidden="true">
  <circle cx="20" cy="14" r="10" fill="none" stroke="#d83a1e" stroke-width="2" opacity="0.6"/>
  <path d="M20 12v14m0-14c0-2.5 3.5-2.5 3.5 0v9m0-4c0-2 3.5-2 3.5 0v7m0-3c0-2 3.5-2 3.5 0v7c0 6-4.5 11-10.5 11-5 0-8.5-3.5-10-8l-2.5-6.5c-.8-2 1.8-3.4 3.3-1.8L16 27V12c0-2.5 4-2.5 4 0Z" fill="#fffdf8" stroke="#171614" stroke-width="2" stroke-linejoin="round"/>
</svg>`;

function headerBar(label: string, control = '') {
  return `<header class="topbar">
    <div class="brand-lockup">${FOUNDRY_MARK_SVG}<span class="caption">${label}</span></div>
    ${control}
  </header>`;
}

function integrityPips(mistakes: number, practiceMode: boolean) {
  if (practiceMode) return `<span class="practice-pill">PRACTICE</span>`;
  return `<div class="pips" aria-label="${6 - mistakes} of 6 resonance intact">${Array.from(
    { length: 6 },
    (_, idx) => `<i class="${idx < 6 - mistakes ? 'alive' : 'lost'}"></i>`,
  ).join('')}</div>`;
}

function roundDots(round: number) {
  return `<div class="round-dots" aria-label="Round ${Math.min(3, round + 1)} of 3">${[0, 1, 2]
    .map((idx) => `<i class="${idx < round ? 'done' : idx === round ? 'now' : ''}"></i>`)
    .join('')}</div>`;
}

function render() {
  cancelAnimationFrame(frame);
  app.className = save.settings.reducedMotion ? 'reduced' : '';
  if (screen === 'menu') {
    sound.stop();
    const totalMedals = save.medals.reduce((a, b) => a + b, 0);
    const chosen = songs[selected];
    const familyHint =
      chosen.family === 'chord'
        ? 'Twin-bell chords'
        : chosen.family === 'hold'
          ? 'Sustained ribbons'
          : chosen.family === 'call-response'
            ? 'Call & reply'
            : chosen.family === 'mutation'
              ? 'Round 3 shifts accent'
              : chosen.family === 'offbeat'
                ? 'Syncopated pulse'
                : 'Steady pulse';
    app.innerHTML = `<main class="shell menu">
      ${headerBar('BELL FOUNDRY // 06', '<button data-testid="settings" aria-label="Settings" class="icon-btn">⚙</button>')}
      <section class="hero">
        <div class="hero-copy">
          <p class="eyebrow">ACOUSTIC MEMORY &amp; RHYTHM</p>
          <h1>Bell<i>wether</i></h1>
          <p class="tagline">Echo the three bells.</p>
        </div>
        ${HERO_BELLS_SVG}
      </section>
      <section class="stage-card">
        <div class="stage-meta">
          <span class="caption">PHRASE ${String(selected + 1).padStart(2, '0')} · ${chosen.family.toUpperCase()}</span>
          <span class="badge">${familyHint}</span>
        </div>
        <div class="stage-title-row">
          <h2>${chosen.name}</h2>
          <span class="tempo-tag">${chosen.tempo} BPM</span>
        </div>
        <div class="song-list">${songs
          .map(
            (_, i) =>
              `<button data-song="${i}" class="song-tile ${selected === i ? 'chosen' : ''}" ${
                i > save.unlocked ? 'disabled' : ''
              } aria-label="Phrase ${i + 1}"><span>${String(i + 1).padStart(
                2,
                '0',
              )}</span><small>${'●'.repeat(save.medals[i]) || '·'}</small></button>`,
          )
          .join('')}</div>
        <div class="cta-stack">
          <button data-testid="new-game" class="primary">Play Phrase ${String(selected + 1).padStart(2, '0')}</button>
          ${
            save.run && !['won', 'lost'].includes(save.run.phase)
              ? '<button data-testid="continue" class="secondary">Resume Active Run</button>'
              : ''
          }
        </div>
        <div class="links">
          <button data-action="daily">Daily Signal</button>
          <button data-action="practice" class="${practice ? 'active-toggle' : ''}">Practice: ${
            practice ? 'On' : 'Off'
          }</button>
          <button data-testid="credits">Credits</button>
        </div>
        <p class="caption record">${save.performances} runs · ${totalMedals} / ${songs.length * 3} seals</p>
      </section>
    </main>`;
  } else if (screen === 'settings') {
    app.innerHTML = `<main class="shell settings">
      ${headerBar('LISTENING ROOM')}
      <h1>Tune the<br><i>foundry.</i></h1>
      <div class="settings-list">
        <label><span>Ambient drone</span><input data-testid="music" type="checkbox" ${save.settings.music ? 'checked' : ''}></label>
        <label><span>Bell chimes</span><input data-testid="sfx" type="checkbox" ${save.settings.sfx ? 'checked' : ''}></label>
        <label><span>Reduced motion</span><input data-setting="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}></label>
        <label class="latency">
          <div class="latency-head"><span>Timing offset</span><output>${Math.round(save.offset * 1000)} ms</output></div>
          <input aria-label="Timing adjustment" type="range" min="-150" max="150" step="10" value="${save.offset * 1000}">
        </label>
      </div>
      <p class="note-copy">Positive values judge taps later. Every acoustic cue has a matching visual strike ring.</p>
      <button data-testid="back" class="primary">Return</button>
    </main>`;
  } else if (screen === 'credits') {
    app.innerHTML = `<main class="shell settings">
      ${headerBar('FOUNDRY NOTES')}
      <h1>Cast in<br><i>bronze.</i></h1>
      <p class="note-copy">Bellwether is an original memory-rhythm instrument: 30 authored phrases across six rhythm families, three transposing rounds each, and a seeded daily signal.</p>
      <p class="note-copy">All bell geometry, stave choreography, and WebAudio harmonic synthesis are generated locally with zero external assets.</p>
      <button data-testid="back" class="primary">Return</button>
    </main>`;
  } else {
    const r = save.run!;
    const song = songFor(r);
    const mult = multiplier(r.combo);
    app.innerHTML = `<main class="shell play">
      <header class="play-hud">
        <div class="hud-left">
          <span class="caption">${r.seed ? 'DAILY' : `PHRASE ${String(r.level + 1).padStart(2, '0')}`}</span>
          <strong class="song-name">${song.name}</strong>
        </div>
        <div class="hud-center">
          ${roundDots(r.round)}
          <span id="round" class="sr-only">${Math.min(3, r.round + 1)} / 3</span>
          ${integrityPips(r.mistakes, r.practice)}
        </div>
        <button data-testid="pause" aria-label="Pause" class="icon-btn">Ⅱ</button>
      </header>
      <div class="telemetry">
        <div class="stat"><span class="caption">SCORE</span><b id="score">${r.score}</b></div>
        <div class="phase-pill"><span id="phase">${
          r.phase === 'listen'
            ? 'Listen to the bells'
            : r.phase === 'answer'
              ? 'Return the phrase'
              : 'Take a breath'
        }</span></div>
        <div class="stat right">
          <span class="caption">STREAK</span>
          <div class="streak-wrap"><b id="combo">${r.combo}</b><span id="mult" class="mult ${mult > 1 ? 'hot' : ''}">×${mult}</span></div>
        </div>
      </div>
      <div class="stage-wrap">
        <canvas data-testid="game-board" aria-label="Bell foundry stage and falling timing cues"></canvas>
      </div>
      <p id="grade" class="grade-line" role="status">${grade || ' '}</p>
      <div class="pads">${PAD_NAMES.map(
        (s, i) => `<button class="pad pad${i}" data-pad="${i}" aria-label="${s} bell">
          <span class="pad-emblem">${PAD_ROMAN[i]}</span>
          <small>${s}</small>
          <span class="ghost-slot" aria-hidden="true">${GHOST_HAND_SVG}</span>
        </button>`,
      ).join('')}</div>
    </main>`;
    canvas = app.querySelector('canvas');
    sizeCanvas();
    draw();
    if (screen === 'pause') {
      overlay(
        `<p class="caption">HELD BREATH</p>
        <h2>Paused.</h2>
        <button data-testid="resume" class="primary">Resume</button>
        <button data-testid="restart" class="secondary">Instant Retry</button>
        <button data-testid="settings" class="secondary">Listening Settings</button>
        <button data-action="menu" class="text">Back to Foundry</button>`,
      );
    }
    if (screen === 'play' && (r.phase === 'won' || r.phase === 'lost')) {
      const m = medal(r);
      const nearMiss = r.phase === 'lost' ? nearMissSummary(r) : '';
      overlay(
        `<p class="caption">${r.phase === 'won' ? 'PHRASE COMPLETE' : 'SIGNAL LOST'}</p>
        <h2>${r.phase === 'won' ? 'Resonant.' : 'One step<br>closer.'}</h2>
        <div class="result-mark">${
          r.phase === 'won'
            ? [0, 1, 2].map((idx) => `<span class="seal ${idx < m ? 'earned' : ''}">●</span>`).join('')
            : `<span class="near-miss">${nearMiss}</span>`
        }</div>
        <div class="result-stats">
          <div><span>SCORE</span><b>${r.score}</b></div>
          <div><span>BEST CHAIN</span><b>${r.bestCombo}</b></div>
          <div><span>NOTES</span><b>${r.hits}</b></div>
        </div>
        ${
          r.phase === 'won' && r.level < songs.length - 1 && !r.seed
            ? '<button data-action="next" class="primary">Next Phrase</button>'
            : '<button data-testid="restart" class="primary">Instant Retry</button>'
        }
        ${
          r.phase === 'won' && r.level < songs.length - 1 && !r.seed
            ? '<button data-testid="restart" class="secondary">Replay Phrase</button>'
            : ''
        }
        <button data-action="menu" class="text">Back to Foundry</button>`,
      );
    }
    if (screen === 'play' && !['won', 'lost'].includes(r.phase)) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  bind();
}

function overlay(html: string) {
  app.insertAdjacentHTML(
    'beforeend',
    `<div class="veil"><section class="dialog" role="dialog" aria-modal="true">${html}</section></div>`,
  );
}

function start(level = selected, seed = 0) {
  pointers.clear();
  activePads.clear();
  ripples = [];
  particles = [];
  stamps = [];
  hintPad = null;
  simulation = createBellwetherHost(seed);
  save.run = simulation.dispatch({
    type: 'START', payload: { level, practice, daily: seed !== 0 },
  }).snapshot.entities;
  save.performances++;
  grade = '';
  lastCue = -1;
  lastPhase = '';
  lastRound = 0;
  screen = 'play';
  sound.resume();
  persist();
  render();
}

function sizeCanvas() {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  width = rect.width || 360;
  height = rect.height || 360;
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function spawnHitEffects(pad: number, strong: boolean, label: string) {
  const x = (width * (pad + 0.5)) / 3;
  const line = height - 38;
  const color = PAD_COLORS[pad];
  ripples.push({ pad, age: 0, color, strong });
  stamps.push({ x, y: line - 24, text: label, color: strong ? color : '#171614', age: 0 });
  if (!save.settings.reducedMotion) {
    const count = strong ? 10 : 5;
    for (let k = 0; k < count; k++) {
      const angle = (Math.PI * 2 * k) / count + Math.random() * 0.4;
      const speed = strong ? 75 + Math.random() * 65 : 40 + Math.random() * 40;
      particles.push({
        x,
        y: line,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        age: 0,
        color,
        size: strong ? 3.5 : 2.5,
      });
    }
  }
}

function updatePadHints() {
  if (!save.run || save.tutorial || save.run.phase !== 'answer') {
    if (hintPad !== null) {
      hintPad = null;
      app.querySelectorAll('.pad').forEach((el) => el.classList.remove('hint'));
    }
    return;
  }
  const r = save.run;
  const beat = beatDuration(r);
  const notes = sequence(r);
  const nextNote = notes.find(
    (n, i) => !r.judged.includes(i) && (n.beat + 1) * beat - r.time <= 1.25,
  );
  const target = nextNote ? nextNote.pad : null;
  if (target !== hintPad) {
    hintPad = target;
    app.querySelectorAll<HTMLElement>('.pad').forEach((el) => {
      const p = Number(el.dataset.pad);
      el.classList.toggle('hint', p === hintPad);
    });
  }
}

function draw(dt = 0) {
  if (!canvas || !save.run) return;
  const ctx = canvas.getContext('2d')!;
  const r = save.run;
  const beat = beatDuration(r);
  ctx.clearRect(0, 0, width, height);

  // Warm parchment acoustic stage
  ctx.fillStyle = '#efe8da';
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal beat-measure lines
  ctx.strokeStyle = 'rgba(23, 22, 20, 0.06)';
  ctx.lineWidth = 1;
  for (let y = 130; y < height - 45; y += 36) {
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(width - 14, y);
    ctx.stroke();
  }

  const line = height - 38;

  // Draw 3 acoustic channels & suspended bells
  for (let i = 0; i < 3; i++) {
    const x = (width * (i + 0.5)) / 3;
    const color = PAD_COLORS[i];
    const isPressed = activePads.has(i);

    // Channel stave
    ctx.strokeStyle = isPressed ? color : 'rgba(23, 22, 20, 0.16)';
    ctx.lineWidth = isPressed ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, 86);
    ctx.lineTo(x, line);
    ctx.stroke();

    // Bell silhouette at top
    const swing =
      save.settings.reducedMotion || glow[i] <= 0
        ? 0
        : Math.sin(r.time * 22 + i) * 0.09 * glow[i];
    ctx.save();
    ctx.translate(x, 16);
    ctx.rotate(swing);
    ctx.fillStyle = glow[i] > 0.25 || isPressed ? color : '#e3dac8';
    ctx.strokeStyle = '#171614';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-21, 56);
    ctx.quadraticCurveTo(-15, 36, -13, 22);
    ctx.quadraticCurveTo(0, 6, 13, 22);
    ctx.quadraticCurveTo(15, 36, 21, 56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 56, 21, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#171614';
    ctx.beginPath();
    ctx.arc(0, 61, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bell Roman numeral
    ctx.fillStyle = '#171614';
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(PAD_ROMAN[i], x, 94);

    // Strike horizon target ring
    ctx.strokeStyle = isPressed || glow[i] > 0 ? color : '#171614';
    ctx.lineWidth = isPressed ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(x, line, isPressed ? 20 : 17, 0, Math.PI * 2);
    ctx.stroke();

    // Live landing preview reticle when finger is down
    if (isPressed) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(x, line, 23, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Diegetic pulsing ring for first-touch onboarding
    if (!save.tutorial && hintPad === i && r.phase === 'answer') {
      const pulse = (Math.sin(performance.now() * 0.008) + 1) * 0.5;
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.35 + pulse * 0.5;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, line, 22 + pulse * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (glow[i] > 0) glow[i] = Math.max(0, glow[i] - Math.max(0.02, dt * 2.5));
  }

  // Strike horizon bar
  ctx.strokeStyle = '#171614';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, line);
  ctx.lineTo(width - 16, line);
  ctx.stroke();

  // Notes & chord bridges
  if (r.phase === 'listen' || r.phase === 'answer') {
    const notes = sequence(r);
    // Draw horizontal harmonic bridges for chords first
    const chordBeats = new Set(notes.filter((n) => n.chord).map((n) => n.beat));
    for (const cb of chordBeats) {
      const until = (cb + 1) * beat - r.time;
      if (until < -0.25 || until > 3 * beat) continue;
      const y = line - (until / (3 * beat)) * (line - 115);
      const members = notes.filter((n) => n.chord && n.beat === cb);
      if (members.length === 2) {
        const x1 = (width * (members[0].pad + 0.5)) / 3;
        const x2 = (width * (members[1].pad + 0.5)) / 3;
        ctx.strokeStyle = '#171614';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(x1, y);
        ctx.lineTo(x2, y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    for (const [i, n] of notes.entries()) {
      const until = (n.beat + 1) * beat - r.time;
      if (until < -0.25 || until > 3 * beat) continue;
      const y = line - (until / (3 * beat)) * (line - 115);
      const x = (width * (n.pad + 0.5)) / 3;
      const isJudged = r.judged.includes(i);
      const isPending = r.pending.some((p) => p.note === i);
      const color = PAD_COLORS[n.pad];

      ctx.globalAlpha = isJudged ? 0.22 : 1;
      if (n.hold) {
        const tailLen = Math.max(24, n.hold * 34);
        ctx.fillStyle = isPending ? '#171614' : color;
        ctx.beginPath();
        ctx.roundRect(x - 6, y - tailLen, 12, tailLen, 6);
        ctx.fill();
        ctx.strokeStyle = '#171614';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Head cap
        ctx.fillStyle = '#fffdf8';
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (n.chord) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = color;
        ctx.strokeStyle = '#171614';
        ctx.lineWidth = 2;
        ctx.fillRect(-10, -10, 20, 20);
        ctx.strokeRect(-10, -10, 20, 20);
        ctx.restore();
      } else {
        ctx.fillStyle = color;
        ctx.strokeStyle = '#171614';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fffdf8';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // Acoustic ripples
  ripples = ripples.filter((rp) => {
    rp.age += dt || 0.016;
    if (rp.age > 0.45) return false;
    const x = (width * (rp.pad + 0.5)) / 3;
    const t = rp.age / 0.45;
    ctx.strokeStyle = rp.color;
    ctx.globalAlpha = (1 - t) * (rp.strong ? 0.85 : 0.45);
    ctx.lineWidth = rp.strong ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(x, line, 18 + t * (rp.strong ? 44 : 26), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    return true;
  });

  // Burst particles
  particles = particles.filter((p) => {
    p.age += dt || 0.016;
    if (p.age > 0.4) return false;
    p.x += p.vx * (dt || 0.016);
    p.y += p.vy * (dt || 0.016);
    p.vy += 220 * (dt || 0.016);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = 1 - p.age / 0.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    return true;
  });

  // Floating grade stamps
  stamps = stamps.filter((st) => {
    st.age += dt || 0.016;
    if (st.age > 0.55) return false;
    const t = st.age / 0.55;
    ctx.fillStyle = st.color;
    ctx.globalAlpha = 1 - t;
    ctx.font = '700 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(st.text, st.x, st.y - t * 22);
    ctx.globalAlpha = 1;
    return true;
  });

  // Count-in numeral
  if (r.phase === 'count') {
    const countNum = Math.max(1, 2 - Math.floor(r.time / beat));
    ctx.fillStyle = '#171614';
    ctx.font = 'italic 64px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(countNum), width / 2, height * 0.58);
  }
}

function syncHudNumbers(r: Run) {
  const scoreEl = document.getElementById('score');
  const comboEl = document.getElementById('combo');
  const multEl = document.getElementById('mult');
  if (scoreEl) scoreEl.textContent = String(r.score);
  if (comboEl) comboEl.textContent = String(r.combo);
  if (multEl) {
    const mult = multiplier(r.combo);
    multEl.textContent = `×${mult}`;
    multEl.className = `mult ${mult > 1 ? 'hot' : ''}`;
  }
}

function syncIntegrityPips(r: Run) {
  const pips = app.querySelectorAll<HTMLElement>('.pips i');
  pips.forEach((el, idx) => {
    const alive = idx < 6 - r.mistakes;
    el.className = alive ? 'alive' : 'lost';
  });
}

function tick(now: number) {
  if (screen !== 'play' || !save.run) return;
  const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
  const before = save.run;
  save.run = simulation.dispatch({ type: 'ADVANCE', payload: { dt } }).snapshot.entities;
  last = now;
  const r = save.run;

  if (r.round !== lastRound) {
    lastRound = r.round;
    if (r.bonus > 0 && r.phase !== 'won') {
      stamps.push({
        x: width / 2,
        y: height * 0.45,
        text: `CLEAN ROUND +${r.bonus}`,
        color: '#c87d14',
        age: 0,
      });
      syncIntegrityPips(r);
      syncHudNumbers(r);
    }
    const dots = app.querySelectorAll<HTMLElement>('.round-dots i');
    dots.forEach((d, idx) => {
      d.className = idx < r.round ? 'done' : idx === r.round ? 'now' : '';
    });
  }

  if (r.phase !== lastPhase) {
    lastCue = -1;
    lastPhase = r.phase;
    const phaseEl = document.getElementById('phase');
    if (phaseEl) {
      phaseEl.textContent =
        r.phase === 'listen'
          ? 'Listen to the bells'
          : r.phase === 'answer'
            ? 'Return the phrase'
            : 'Take a breath';
    }
    const roundEl = document.getElementById('round');
    if (roundEl) roundEl.textContent = `${Math.min(3, r.round + 1)} / 3`;
    persist();
  }

  if (r.phase === 'listen') {
    sequence(r).forEach((n, i) => {
      if (i > lastCue && r.time >= (n.beat + 1) * beatDuration(r)) {
        sound.bell(FREQUENCIES[n.pad], 0.42, 0, true);
        glow[n.pad] = 1;
        ripples.push({ pad: n.pad, age: 0, color: PAD_COLORS[n.pad], strong: false });
        lastCue = i;
      }
    });
  }

  if (r.phase === 'won' || r.phase === 'lost') {
    if (r.phase === 'won' && !r.practice && !r.seed) {
      save.medals[r.level] = Math.max(save.medals[r.level], medal(r));
      save.best[r.level] = Math.max(save.best[r.level], r.score);
      save.unlocked = Math.max(save.unlocked, Math.min(songs.length - 1, r.level + 1));
    }
    sound.fanfare(r.phase === 'won');
    sound.stop();
    persist();
    render();
    return;
  }

  if (before.mistakes !== r.mistakes) {
    sound.missTone();
    const gradeEl = document.getElementById('grade');
    if (gradeEl) gradeEl.textContent = `Missed · ${6 - r.mistakes} left`;
    syncHudNumbers(r);
    syncIntegrityPips(r);
  }

  updatePadHints();
  draw(dt);
  frame = requestAnimationFrame(tick);
}

function judge(type: 'PRESS' | 'RELEASE', pad: number) {
  const result = simulation.dispatch({ type, payload: { pad, offset: save.offset } });
  const event = result.events.find((event) => event.type === 'JUDGEMENT');
  return { run: result.snapshot.entities, grade: (event?.data as { grade: string }).grade };
}

function updateResult(result: ReturnType<typeof judge>, pad: number) {
  if (!save.run) return;
  const prevHits = save.run.hits;
  const prevMistakes = save.run.mistakes;
  save.run = result.run;
  grade = result.grade;
  const gradeEl = document.getElementById('grade');
  if (gradeEl) gradeEl.textContent = grade;
  syncHudNumbers(save.run);
  if (save.run.mistakes !== prevMistakes) {
    sound.missTone();
    syncIntegrityPips(save.run);
    spawnHitEffects(pad, false, result.grade.toUpperCase());
  } else if (save.run.hits > prevHits) {
    const isResonant = result.grade === 'Resonant';
    const mult = multiplier(save.run.combo);
    spawnHitEffects(pad, isResonant, mult > 1 ? `${result.grade.toUpperCase()} ×${mult}` : result.grade.toUpperCase());
  }
  if (save.run.phase === 'lost') {
    sound.fanfare(false);
    persist();
    render();
  }
}

function padDown(i: number) {
  if (screen !== 'play' || !save.run) return;
  if (!save.tutorial) {
    save.tutorial = true;
    hintPad = null;
    app.querySelectorAll('.pad').forEach((el) => el.classList.remove('hint'));
    persist();
  }
  activePads.add(i);
  app.querySelector(`[data-pad="${i}"]`)?.classList.add('pressed');
  sound.unlock();
  const res = judge('PRESS', i);
  const hitSuccess = res.run.hits > save.run.hits || res.run.pending.length > save.run.pending.length;
  sound.bell(FREQUENCIES[i], 0.42, hitSuccess ? res.run.combo : 0, res.grade === 'Resonant');
  glow[i] = 1;
  updateResult(res, i);
}

function padUp(i: number) {
  activePads.delete(i);
  app.querySelector(`[data-pad="${i}"]`)?.classList.remove('pressed');
  if (screen !== 'play' || !save.run) return;
  if (!save.run.pending.some((p) => p.pad === i)) return;
  updateResult(judge('RELEASE', i), i);
}

function releaseAll() {
  const pads = [...pointers.values()];
  pointers.clear();
  for (const i of pads) padUp(i);
  activePads.clear();
  app.querySelectorAll('.pad').forEach((el) => el.classList.remove('pressed'));
}

function bind() {
  app.querySelectorAll<HTMLButtonElement>('[data-song]').forEach(
    (b) =>
      (b.onclick = () => {
        selected = Number(b.dataset.song);
        render();
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-pad]').forEach((b) => {
    b.onpointerdown = (e) => {
      e.preventDefault();
      const i = Number(b.dataset.pad);
      pointers.set(e.pointerId, i);
      try {
        b.setPointerCapture?.(e.pointerId);
      } catch {
        /* synthetic pointer events have no capturable device */
      }
      padDown(i);
    };
    const end = (e: PointerEvent) => {
      const i = pointers.get(e.pointerId);
      if (i === undefined) return;
      pointers.delete(e.pointerId);
      padUp(i);
    };
    b.onpointerup = end;
    b.onpointercancel = end;
    b.onlostpointercapture = end;
  });
  app.querySelectorAll<HTMLButtonElement>('button[data-testid],button[data-action]').forEach(
    (b) =>
      (b.onclick = () => {
        sound.unlock();
        const a = b.dataset.testid ?? b.dataset.action;
        if (a === 'new-game') start();
        else if (a === 'continue') {
          screen = 'pause';
          render();
        } else if (a === 'daily') {
          start(4, Number(new Date().toISOString().slice(0, 10).replaceAll('-', '')));
        } else if (a === 'practice') {
          practice = !practice;
          render();
        } else if (a === 'settings') {
          back = screen === 'pause' ? 'pause' : 'menu';
          screen = 'settings';
          sound.stop();
          render();
        } else if (a === 'credits') {
          screen = 'credits';
          render();
        } else if (a === 'back') {
          screen = back;
          render();
        } else if (a === 'pause') {
          releaseAll();
          screen = 'pause';
          sound.stop();
          persist();
          render();
        } else if (a === 'resume') {
          screen = 'play';
          sound.resume();
          render();
        } else if (a === 'restart') {
          start(save.run!.level, save.run!.seed);
        } else if (a === 'menu') {
          screen = 'menu';
          persist();
          render();
        } else if (a === 'next') {
          selected = Math.min(songs.length - 1, save.run!.level + 1);
          start(selected);
        }
      }),
  );
  app.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach(
    (el) =>
      (el.onchange = () => {
        save.settings[(el.dataset.testid ?? el.dataset.setting) as keyof AudioSettings] =
          el.checked;
        sound.settings = save.settings;
        sound.unlock();
        persist();
      }),
  );
  const slider = app.querySelector<HTMLInputElement>('input[type=range]');
  if (slider) {
    slider.oninput = () => {
      save.offset = Number(slider.value) / 1000;
      app.querySelector('output')!.textContent = slider.value + ' ms';
      persist();
    };
  }
}

window.addEventListener('resize', () => {
  sizeCanvas();
  draw();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    releaseAll();
    if (screen === 'play') screen = 'pause';
    sound.stop();
    persist();
    render();
  }
});
window.addEventListener('pagehide', () => {
  sound.stop();
  persist();
});
window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(frame);
  sound.dispose();
});

registerPWA();
render();
