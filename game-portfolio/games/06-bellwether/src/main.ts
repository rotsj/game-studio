import './style.css';
import { Instrument } from './instrument';
import { Score } from './score';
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
import { defaultAudio, readStored, writeStored, registerPWA, type AudioSettings } from './platform';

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

const PAD_NAMES = ['Low', 'Mid', 'High'] as const;
const PAD_KEYS = ['A', 'S', 'D'] as const;

function glyph(name: string) {
  return `<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><use href="./instrument/glyphs.svg#${name}"/></svg>`;
}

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

const sound = new Instrument(save.settings);
let instrumentReady = false;
void sound.prepare().then(() => {
  instrumentReady = true;
  app.querySelectorAll<HTMLButtonElement>('[data-audio-loading]').forEach((button) => {
    button.disabled = false;
    button.removeAttribute('data-audio-loading');
    button.removeAttribute('aria-busy');
  });
});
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
let score: Score | undefined;
const activePads = new Set<number>();
const keys = new Map<string, number>();
let hintPad: number | null = null;
let unlockedThisRun = false;
let startRequest = 0;
let gradeIcon = 'ready';
const padLights = [0, 0, 0];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => save.settings.reducedMotion || reduce.matches;
const pointers = new Map<number, number>();
const persist = () => {
  save.engine = save.run ? simulation.save() : undefined;
  writeStored('bellwether-save', save);
};

function controlIcon(kind: 'pause' | 'settings') {
  const shape =
    kind === 'pause'
      ? '<path d="M8 5v14m8 -14v14" stroke-width="3"/>'
      : '<path d="M9 3h6l.6 2.4 2 .9 2.2 -.8 2 4 -1.7 1.6v2.2l1.7 1.6 -2 4 -2.2 -.8 -2 .9 -.6 2.3H9l-.6 -2.3 -2 -.9 -2.2 .8 -2 -4 1.7 -1.6v-2.2L2.2 9.5l2 -4 2.2 .8 2 -.9Z"/><circle cx="12" cy="12" r="3.1"/>';
  return `<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${shape}</svg>`;
}

function headerBar(label: string, control = '') {
  return `<header class="topbar"><div class="brand-lockup"><span class="brand-symbol">♢</span><span>${label}</span></div>${control}</header>`;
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
  score = undefined;
  app.className = reduced() ? 'reduced' : '';
  if (screen === 'menu') {
    sound.stop();
    const chosen = songs[selected];
    const patterns: Record<string, string> = {
      pulse: 'Return the steady pulse.',
      offbeat: 'Follow the syncopated strikes.',
      chord: 'Strike linked bells together.',
      hold: 'Hold each ribbon until its tail.',
      'call-response': 'Listen to the call and echo the reply.',
      mutation: 'Listen for the changing accents.',
    };
    app.innerHTML = `<main class="shell menu">
      ${headerBar('Bellwether', '<button data-testid="settings" aria-label="Settings" class="icon-btn gear">' + controlIcon('settings') + '</button>')}
      <div class="menu-body"><section class="cover cover-art">
        <div class="hero-art" role="img" aria-label="Three engraved bells suspended before a moonlit mountain window"></div>
        <div class="cover-type"><p class="caption">Rhythm &amp; memory</p><h1>Bellwether</h1>
          <p>Listen to the bells. Echo their phrase.</p></div>
      </section>
      <section class="stage-card">
        <div class="stage-meta"><span class="caption">Movement ${String(selected + 1).padStart(2, '0')} / 30</span><span class="tempo-tag">${chosen.tempo} BPM</span></div>
        <h2>${chosen.name}</h2><p class="family">${glyph(chosen.family)}${patterns[chosen.family]}</p>
        <div class="song-list" aria-label="Movement selection">${songs
          .map(
            (song, i) =>
              `<button data-song="${i}" class="song-tile ${selected === i ? 'chosen' : ''}" ${i > save.unlocked ? 'disabled' : ''} aria-label="Phrase ${i + 1}, ${song.name}" aria-pressed="${selected === i}"><span>${String(i + 1).padStart(2, '0')}</span><small>${i > save.unlocked ? glyph('lock') : '◆'.repeat(save.medals[i]) || '·'}</small></button>`,
          )
          .join('')}</div>
        <div class="cta-stack"><button data-testid="new-game" class="primary">Play Phrase ${String(selected + 1).padStart(2, '0')} <span aria-hidden="true">→</span></button>
        ${save.run && !['won', 'lost'].includes(save.run.phase) ? '<button data-testid="continue" class="secondary">Resume Active Run</button>' : ''}</div>
        <div class="modes"><button data-action="daily">${glyph('mutation')} Daily Signal</button>
        <button data-action="practice" aria-pressed="${practice}">${glyph('release')} Practice: ${practice ? 'On' : 'Off'}</button></div>
        <footer><span>${save.performances} runs · ${save.medals.reduce((a, b) => a + b, 0)} / 90 seals</span><button data-testid="credits">Credits</button></footer>
      </section></div></main>`;
    const rail = app.querySelector<HTMLElement>('.song-list')!;
    const tile = rail.querySelector<HTMLElement>('.chosen')!;
    rail.scrollLeft = tile.offsetLeft - 8;
  } else if (screen === 'settings') {
    app.innerHTML = `<main class="shell settings">
      ${headerBar('LISTENING ROOM')}
      <h1>Listening room</h1>
      <div class="settings-list">
        <label><span>Room ambience</span><input data-testid="music" type="checkbox" ${save.settings.music ? 'checked' : ''}></label>
        <label><span>Bell chimes</span><input data-testid="sfx" type="checkbox" ${save.settings.sfx ? 'checked' : ''}></label>
        <label><span>Reduced motion</span><input data-setting="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}></label>
        <label class="latency"><div class="cal-mark">${glyph('in-time')} Calibration</div>
          <div class="cal-stave" aria-hidden="true"><i></i><b></b><em></em></div><div class="latency-head"><span>Timing offset</span><output>${Math.round(save.offset * 1000)} ms</output></div>
          <input aria-label="Timing adjustment" type="range" min="-150" max="150" step="10" value="${save.offset * 1000}">
        </label>
      </div>
      <p class="note-copy">Positive offsets move your input later on the score. The strike line shows when to play.</p>
      <button data-testid="back" class="primary">Return</button>
    </main>`;
  } else if (screen === 'credits') {
    app.innerHTML = `<main class="shell settings">
      ${headerBar('FOUNDRY NOTES')}
      <h1>Credits</h1>
      <p class="note-copy">Bellwether is an original memory-rhythm instrument: 30 authored phrases across six rhythm families, three transposing rounds each, and a seeded daily signal.</p>
      <p class="note-copy">Original engraved bell illustrations, room performances and synthesized instruments by Small Worlds Arcade. Barlow Condensed and Atkinson Hyperlegible Next are distributed under the SIL Open Font License.</p>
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
        <button data-testid="pause" aria-label="Pause" class="icon-btn">${controlIcon('pause')}</button>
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
      <div class="grade-strip" data-verdict="${gradeIcon}"><span id="grade-mark" aria-hidden="true">${glyph(gradeIcon)}</span>
        <p id="grade" class="grade-line" role="status">${grade || 'Watch the strike line'}</p></div>
      <div class="stage-wrap"><canvas data-testid="game-board" aria-label="Three lanes of bell notes approaching a fixed strike line"></canvas></div>
      <section class="console"><div class="console-meta"><span class="caption">${glyph(song.family)} ${song.family.replace('-', ' & ')}</span><span>${Math.round(60 / beatDuration(r))} BPM</span></div>
      <div class="pads">${PAD_NAMES.map(
        (
          s,
          i,
        ) => `<button class="pad pad${i}" data-pad="${i}" aria-label="${s.toUpperCase()} bell" aria-keyshortcuts="${PAD_KEYS[i]} ${i + 1}" aria-pressed="false">
        <span class="pad-frame"><img src="./instrument/${s.toLowerCase()}.webp" alt=""></span>
        <span class="pad-label"><span class="pad-name">${s}</span><kbd>${PAD_KEYS[i]}</kbd></span>
      </button>`,
      ).join('')}</div>
      <div class="deck-note"><span class="caption">Round ${Math.min(3, r.round + 1)} / 3</span><span class="deck-instruction">Tap a bell or use A · S · D</span></div></section>
    </main>`;
    score = new Score(app.querySelector('canvas')!);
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
        `<p class="caption">${r.phase === 'won' ? (r.practice ? 'Practice complete' : r.seed ? 'Daily complete' : m === 3 ? 'Three seals earned' : 'Phrase complete') : 'Six missed notes'}</p>
        <h2>${r.phase === 'won' ? (r.practice ? 'Rehearsed.' : r.seed ? 'Daily coda.' : m === 3 ? 'Perfect cadence.' : 'Resonant.') : 'Signal lost.'}</h2>
        <div class="result-mark">${
          r.phase === 'won'
            ? r.practice
              ? glyph('release')
              : [0, 1, 2]
                  .map((idx) => `<span class="seal ${idx < m ? 'earned' : ''}">◆</span>`)
                  .join('')
            : `<span class="near-miss">${nearMiss}</span>`
        }</div>
        ${unlockedThisRun ? `<p class="unlock">${glyph('seal')} Unlocked · ${songs[r.level + 1].name}</p>` : ''}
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
  if (!instrumentReady) {
    app
      .querySelectorAll<HTMLButtonElement>(
        '[data-testid=new-game],[data-action=daily],[data-testid=continue]',
      )
      .forEach((button) => {
        button.disabled = true;
        button.dataset.audioLoading = '';
        button.setAttribute('aria-busy', 'true');
      });
  }
  bind();
}

function overlay(html: string) {
  app.insertAdjacentHTML(
    'beforeend',
    `<div class="veil" data-ending="${save.run?.phase === 'lost' ? 'lost' : save.run?.practice ? 'practice' : save.run?.seed ? 'daily' : 'concert'}"><section class="dialog" role="dialog" aria-modal="true">${html}</section></div>`,
  );
  app.querySelector<HTMLElement>('.shell')!.inert = true;
  app.querySelector<HTMLButtonElement>('.dialog button')?.focus({ preventScroll: true });
}

async function start(level = selected, seed = 0) {
  const request = ++startRequest;
  await sound.prepare();
  if (request !== startRequest) return;
  keys.clear();
  pointers.clear();
  activePads.clear();
  padLights.fill(0);
  sound.stop();
  hintPad = null;
  gradeIcon = 'ready';
  unlockedThisRun = false;
  simulation = createBellwetherHost(seed);
  save.run = simulation.dispatch({
    type: 'START',
    payload: { level, practice, daily: seed !== 0 },
  }).snapshot.entities;
  save.performances++;
  grade = '';
  lastCue = -1;
  lastPhase = '';
  lastRound = 0;
  screen = 'play';
  sound.resume(songFor(save.run).family);
  sound.cue(songFor(save.run).family + '-entry', 0.16);
  persist();
  render();
}

function draw(dt = 0) {
  if (save.run) score?.draw(save.run, activePads, reduced(), save.offset, dt);
}

function lightPad(pad: number) {
  padLights[pad] = 0.18;
  app.querySelector(`[data-pad="${pad}"]`)?.classList.add('ringing');
}

function setGrade(text: string, mark: string) {
  grade = text;
  gradeIcon = mark;
  const line = document.getElementById('grade');
  if (line) line.textContent = text;
  const icon = document.getElementById('grade-mark');
  if (icon) {
    icon.innerHTML = glyph(mark);
    icon.parentElement!.dataset.verdict = mark;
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
  app
    .querySelector('.pips')
    ?.setAttribute('aria-label', `${Math.max(0, 6 - r.mistakes)} of 6 resonance intact`);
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
    if (r.phase === 'count') sound.cue(songFor(r).family + '-entry', 0.16);
    const roundLabel = app.querySelector('.deck-note .caption');
    if (roundLabel) roundLabel.textContent = `Round ${Math.min(3, r.round + 1)} / 3`;
    if (r.bonus > 0 && r.phase !== 'won') {
      setGrade(`Clean round +${r.bonus}`, 'seal');
      sound.cue('phrase-clear');
      syncIntegrityPips(r);
      syncHudNumbers(r);
    }
    const rounds = app.querySelector('.round-dots');
    rounds?.setAttribute('aria-label', `Round ${Math.min(3, r.round + 1)} of 3`);
    const dots = app.querySelectorAll<HTMLElement>('.round-dots i');
    dots.forEach((d, idx) => {
      d.className = idx < r.round ? 'done' : idx === r.round ? 'now' : '';
    });
  }

  if (r.phase !== lastPhase) {
    lastCue = -1;
    lastPhase = r.phase;
    if (r.phase === 'listen' || r.phase === 'answer') {
      sound.cue(r.phase, 0.12);
      const family = songFor(r).family;
      const instruction =
        family === 'chord'
          ? 'Strike linked notes together'
          : family === 'hold'
            ? 'Lift when the ribbon ends'
            : 'Strike at the line';
      setGrade(r.phase === 'listen' ? 'Learn the pattern' : instruction, r.phase);
    }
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
        sound.strike(
          n.pad,
          n.hold ? 'sustain' : n.chord ? 'accent' : 'normal',
          (n.hold ?? 0) * beatDuration(r),
        );
        lightPad(n.pad);
        score?.contact(n.pad);
        lastCue = i;
      }
    });
  }

  if (r.phase === 'won' || r.phase === 'lost') {
    if (r.phase === 'won' && !r.practice && !r.seed) {
      save.medals[r.level] = Math.max(save.medals[r.level], medal(r));
      save.best[r.level] = Math.max(save.best[r.level], r.score);
      unlockedThisRun = save.unlocked < Math.min(songs.length - 1, r.level + 1);
      save.unlocked = Math.max(save.unlocked, Math.min(songs.length - 1, r.level + 1));
    }
    sound.stop();
    sound.cue(
      r.phase === 'lost'
        ? 'six-miss'
        : r.practice
          ? 'practice'
          : r.seed
            ? 'daily'
            : medal(r) === 3
              ? 'medal'
              : 'phrase-clear',
      0.42,
    );
    if (unlockedThisRun) sound.cue('unlock', 0.27, 0.58);
    persist();
    render();
    return;
  }

  if (before.mistakes < r.mistakes) {
    const notes = sequence(before);
    const expired = before.pending.filter((p) => !r.pending.some((q) => q.note === p.note));
    for (const p of expired) sound.release(p.pad);
    const failed = expired.length
      ? notes[expired[0].note].hold
        ? 'Held too long'
        : 'Chord broke'
      : 'Missed';
    const mark = failed === 'Held too long' ? 'late' : failed === 'Chord broke' ? 'broken' : 'miss';
    const remaining = Math.max(0, 6 - r.mistakes);
    setGrade(r.practice ? failed : `${failed} · ${remaining} left`, mark);
    sound.cue(mark);
    for (const n of r.judged.filter((i) => !before.judged.includes(i)))
      score?.contact(notes[n].pad, true);
    syncHudNumbers(r);
    syncIntegrityPips(r);
  }
  padLights.forEach((value, i) => {
    if (value <= 0) return;
    padLights[i] = Math.max(0, value - dt);
    if (!padLights[i]) app.querySelector(`[data-pad="${i}"]`)?.classList.remove('ringing');
  });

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
  const previous = save.run;
  const prevHits = previous.hits;
  const prevMistakes = save.run.mistakes;
  save.run = result.run;
  const names: Record<string, string> = {
    Resonant: 'resonant',
    'In time': 'in-time',
    Ready: 'ready',
    'Listen first': 'listen',
    'Add the other bell': 'chord',
    'Hold the bell': 'hold',
    'Already ringing': 'hold',
    'Off beat': 'miss',
    'Released early': 'early',
    'Held too long': 'late',
    'Chord broke': 'broken',
  };
  let mark = names[result.grade] ?? 'ready';
  let text = result.grade;
  if (result.grade === 'In time' || result.grade === 'Off beat') {
    // Use the same calibrated host timestamp and authored note targets as the verdict.
    const before = previous;
    const notes = sequence(before);
    const held = before.pending.find((p) => p.pad === pad && notes[p.note].hold);
    const at = before.time + save.offset;
    const candidates = notes.filter((n, i) => n.pad === pad && !before.judged.includes(i));
    const targets = candidates.map((n) => (n.beat + 1) * beatDuration(before));
    const target = held
      ? held.started + notes[held.note].hold! * beatDuration(before)
      : targets.sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
    if (target !== undefined) {
      const direction = at < target ? 'early' : 'late';
      text += ' · ' + direction;
      if (result.grade === 'Off beat') mark = direction;
    }
  }
  setGrade(text, mark);
  syncHudNumbers(save.run);
  if (save.run.mistakes !== prevMistakes) {
    sound.cue(mark);
    syncIntegrityPips(save.run);
    score?.contact(pad, true);
  } else if (save.run.hits > prevHits) {
    if (save.run.hits - prevHits > 1) {
      const pair = sequence(save.run).filter((_, i) => save.run!.judged.slice(-2).includes(i));
      if (pair.length === 2) score?.join(pair[0].pad, pair[1].pad);
      sound.cue('chord-lock');
    } else sound.cue(mark, 0.14);
    score?.contact(pad);
  } else if (mark === 'hold' || mark === 'ready') sound.cue(mark, 0.1);
  if (save.run.phase === 'lost') {
    sound.stop();
    sound.cue('six-miss', 0.42);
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
  score?.contact(i);
  lightPad(i);
  app.querySelector(`[data-pad="${i}"]`)?.setAttribute('aria-pressed', 'true');
  app.querySelector(`[data-pad="${i}"]`)?.classList.add('pressed');
  sound.unlock();
  const res = judge('PRESS', i);
  const hitSuccess =
    res.run.hits > save.run.hits || res.run.pending.length > save.run.pending.length;
  sound.strike(
    i,
    res.grade === 'Hold the bell'
      ? 'sustain'
      : res.grade === 'Resonant'
        ? 'accent'
        : hitSuccess
          ? 'normal'
          : 'soft',
  );
  updateResult(res, i);
}

function padUp(i: number) {
  activePads.delete(i);
  sound.release(i);
  draw();
  app.querySelector(`[data-pad="${i}"]`)?.setAttribute('aria-pressed', 'false');
  app.querySelector(`[data-pad="${i}"]`)?.classList.remove('pressed');
  if (screen !== 'play' || !save.run) return;
  if (!save.run.pending.some((p) => p.pad === i)) return;
  const res = judge('RELEASE', i);
  if (res.run.hits > save.run.hits) sound.cue('release', 0.16);
  updateResult(res, i);
}

function releaseAll() {
  const pads = [...activePads];
  keys.clear();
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
      if (!activePads.has(i)) padDown(i);
    };
    const end = (e: PointerEvent) => {
      const i = pointers.get(e.pointerId);
      if (i === undefined) return;
      pointers.delete(e.pointerId);
      if (![...pointers.values(), ...keys.values()].includes(i)) padUp(i);
    };
    b.onpointerup = end;
    b.onpointercancel = end;
    b.onlostpointercapture = end;
  });
  app.querySelectorAll<HTMLButtonElement>('button[data-testid],button[data-action]').forEach(
    (b) =>
      (b.onclick = () => {
        sound.unlock();
        startRequest++;
        const a = b.dataset.testid ?? b.dataset.action;
        if (a === 'new-game') start();
        else if (a === 'continue') {
          const restored = save.run!;
          practice = restored.practice;
          lastPhase = restored.phase;
          lastRound = restored.round;
          lastCue =
            sequence(restored).filter((n) => (n.beat + 1) * beatDuration(restored) <= restored.time)
              .length - 1;
          grade =
            restored.phase === 'listen'
              ? 'Learn the pattern'
              : restored.phase === 'answer'
                ? 'Strike at the line'
                : '';
          gradeIcon = restored.phase === 'count' ? 'ready' : restored.phase;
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
          if (save.run && ['won', 'lost'].includes(save.run.phase)) return;
          screen = 'pause';
          sound.stop();
          persist();
          render();
        } else if (a === 'resume') {
          screen = 'play';
          sound.resume(songFor(save.run!).family);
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
    const marker = app.querySelector<HTMLElement>('.cal-stave b')!;
    marker.style.left = `${50 + Number(slider.value) / 4}%`;
    slider.oninput = () => {
      marker.style.left = `${50 + Number(slider.value) / 4}%`;
      save.offset = Number(slider.value) / 1000;
      app.querySelector('output')!.textContent = slider.value + ' ms';
      persist();
    };
  }
}

window.addEventListener('keydown', (e) => {
  if (
    screen !== 'play' ||
    !save.run ||
    ['won', 'lost'].includes(save.run.phase) ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  const focused =
    e.target instanceof HTMLElement ? e.target.closest<HTMLElement>('[data-pad]') : null;
  const byCode: Record<string, number> = {
    KeyA: 0,
    KeyS: 1,
    KeyD: 2,
    Digit1: 0,
    Digit2: 1,
    Digit3: 2,
  };
  const pad =
    (e.code === 'Space' || e.code === 'Enter') && focused
      ? Number(focused.dataset.pad)
      : byCode[e.code];
  if (pad === undefined) return;
  e.preventDefault();
  if (keys.has(e.code) || e.repeat) return;
  keys.set(e.code, pad);
  if (!activePads.has(pad)) padDown(pad);
});
window.addEventListener('keyup', (e) => {
  const pad = keys.get(e.code);
  if (pad === undefined) return;
  e.preventDefault();
  keys.delete(e.code);
  if (![...pointers.values(), ...keys.values()].includes(pad)) padUp(pad);
});
reduce.addEventListener('change', () => {
  app.classList.toggle('reduced', reduced());
  draw();
});
window.addEventListener('resize', () => {
  score?.resize();
  draw();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    startRequest++;
    releaseAll();
    if (screen === 'play' && save.run && !['won', 'lost'].includes(save.run.phase))
      screen = 'pause';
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
