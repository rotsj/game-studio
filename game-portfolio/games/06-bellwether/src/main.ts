import './style.css';
import {
  songs,
  createRun,
  advance,
  press,
  release,
  songFor,
  sequence,
  beatDuration,
  medal,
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
  run: Run | null;
  settings: AudioSettings;
  offset: number;
  tutorial: boolean;
  performances: number;
};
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
  if (oldVersion === 3)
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
  return v;
});
const sound = new Sound(save.settings, [98, 146.83, 196, 220], 'sine');
const app = document.querySelector<HTMLDivElement>('#app')!;
type Screen = 'menu' | 'play' | 'tutorial' | 'pause' | 'settings' | 'credits';
let screen: Screen = 'menu',
  back: Screen = 'menu';
let selected = save.unlocked,
  practice = false,
  frame = 0,
  last = 0,
  lastCue = -1,
  lastPhase = '',
  grade = '';
let canvas: HTMLCanvasElement | null = null;
let width = 400,
  height = 400;
let glow = [0, 0, 0];
const tried = new Set<number>();
const pointers = new Map<number, number>();
const persist = () => writeStored('bellwether-save', save);
const frequencies = [293.66, 369.99, 440];
function title(label: string, control = '') {
  return `<header><span class="sigil">b.</span><span class="caption">${label}</span>${control}</header>`;
}
function render() {
  cancelAnimationFrame(frame);
  app.className = save.settings.reducedMotion ? 'reduced' : '';
  if (screen === 'menu') {
    sound.stop();
    app.innerHTML = `<main class="shell menu">${title('NEON STAGE // LIVE SIGNAL', '<button data-testid="settings" aria-label="Settings" class="small">☷</button>')}<div class="hero"><p class="caption">WATCH. HEAR. ANSWER.</p><h1>Bell<br><i>wether</i></h1><div class="bell-art"><i></i><i></i><i></i><span>///</span></div><p>Listen to the bell tune, then tap it back. Match the notes and timing to finish each stage.</p></div><div class="selection"><span class="caption">SET ${Math.floor(selected / 5) + 1} · PHRASE ${selected + 1} · ${songs[selected].family.toUpperCase()}</span><h2>${songs[selected].name}</h2><p class="family-note">${songs[selected].family === 'chord' ? 'Two pads land together.' : songs[selected].family === 'hold' ? 'Sustain lines teach duration.' : songs[selected].family === 'call-response' ? 'The second half answers the first.' : songs[selected].family === 'mutation' ? 'Round three changes its accent.' : 'Watch the scan line, then reply.'}</p><div class="song-list">${songs.map((_, i) => `<button data-song="${i}" class="${selected === i ? 'chosen' : ''}" ${i > save.unlocked ? 'disabled' : ''} aria-label="Phrase ${i + 1}">${String(i + 1).padStart(2, '0')}<small>${'·'.repeat(save.medals[i]) || '—'}</small></button>`).join('')}</div><button data-testid="new-game" class="primary">Play this tune</button>${save.run && !['won', 'lost'].includes(save.run.phase) ? '<button data-testid="continue" class="secondary">Return to the phrase</button>' : ''}<div class="links"><button data-action="daily">Daily tune</button><button data-action="practice">Practice: ${practice ? 'on' : 'off'}</button><button data-testid="credits">Credits</button></div><p class="caption record">${save.performances} performances · ${save.medals.reduce((a, b) => a + b, 0)} / ${songs.length * 3} marks</p></div></main>`;
  } else if (screen === 'settings') {
    app.innerHTML = `<main class="shell settings">${title('The listening room')}<h1>Make<br><i>space.</i></h1><label>Ambient music<input data-testid="music" type="checkbox" ${save.settings.music ? 'checked' : ''}></label><label>Bell sounds<input data-testid="sfx" type="checkbox" ${save.settings.sfx ? 'checked' : ''}></label><label>Less movement<input data-setting="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}></label><label class="latency">Timing adjustment <output>${Math.round(save.offset * 1000)} ms</output><input aria-label="Timing adjustment" type="range" min="-150" max="150" step="10" value="${save.offset * 1000}"></label><p>Positive values judge your tap later. Wired speakers usually need no adjustment. Every sound also has a visible cue.</p><button data-testid="back" class="primary">Return</button></main>`;
  } else if (screen === 'credits') {
    app.innerHTML = `<main class="shell settings">${title('Notes from the garden')}<h1>Made<br><i>to ring.</i></h1><p>Bellwether is an original memory-rhythm game from Ten Small Worlds. Thirty original phrases across six rhythm families, three adaptive rounds each, and a seeded daily signal.</p><p>Bell drawings, score design, synthesized tones and compositions are original. System serif and monospace typography. No external assets or accounts.</p><button data-testid="back" class="primary">Return</button></main>`;
  } else {
    const r = save.run!,
      song = songFor(r);
    app.innerHTML = `<main class="shell play">${title(`PHRASE ${r.level + 1} · ${r.seed ? 'DAILY WIND' : r.practice ? 'PRACTICE' : 'PERFORMANCE'}`, '<button data-testid="pause" aria-label="Pause" class="small">Ⅱ</button>')}<h2 class="song-name">${song.name}</h2><div class="score"><span><b id="score">${r.score}</b> resonance</span><span><b id="combo">${r.combo}</b> in a row</span></div><div class="conductor"><span id="phase">${r.phase === 'listen' ? 'Listen to the bells' : r.phase === 'answer' ? 'Return the phrase' : 'Take a breath'}</span><span id="round">${Math.min(3, r.round + 1)} / 3</span></div><canvas data-testid="game-board" aria-label="Bell garden and falling timing cues"></canvas><p id="grade" role="status">${grade || 'Circles tap. Diamonds land together. Bars must be held to their end.'}</p><div class="pads">${['LOW', 'MID', 'HIGH'].map((s, i) => `<button class="pad pad${i}" data-pad="${i}" aria-label="${s} bell"><span>${['Ⅰ', 'Ⅱ', 'Ⅲ'][i]}</span><small>${s}</small></button>`).join('')}</div><p class="caption footnote">${practice ? 'PRACTICE · NO FAILURE' : 'SIX MISSES END THE PERFORMANCE'}</p></main>`;
    canvas = app.querySelector('canvas');
    sizeCanvas();
    draw();
    if (screen === 'tutorial')
      overlay(
        `<p class="caption">LEARN THE THREE BELLS</p><h2>A sound.<br>An answer.</h2><p>Listen while the garden plays. When it says “Return the phrase”, tap each bell as its ring meets the line. Each round shifts the melody to a new bell.</p><div class="lesson-pads">${[0, 1, 2].map((i) => `<button data-try="${i}">${['Ⅰ', 'Ⅱ', 'Ⅲ'][i]}</button>`).join('')}</div><p>Try all three bells to begin. You can play by sight with sound off.</p><button data-testid="tutorial-start" class="primary" disabled>Touch each bell</button>`,
      );
    if (screen === 'pause')
      overlay(
        `<p class="caption">SILENCE IS PART OF IT</p><h2>A held<br>breath.</h2><button data-testid="resume" class="primary">Let it ring</button><button data-testid="restart" class="secondary">Begin this phrase again</button><button data-testid="settings" class="secondary">Listening settings</button><button data-action="menu" class="text">Return to the garden</button>`,
      );
    if (screen === 'play' && (r.phase === 'won' || r.phase === 'lost'))
      overlay(
        `<p class="caption">${r.phase === 'won' ? 'THE GARDEN REMEMBERS' : 'A THREAD, UNRAVELLED'}</p><h2>${r.phase === 'won' ? 'Beautiful<br>weather.' : 'Listen<br>again.'}</h2><div class="result-mark">${r.phase === 'won' ? '◌ '.repeat(medal(r) || 1) : '∿'}</div><p>${r.score} resonance · ${r.bestCombo} best chain<br>${r.hits} notes returned · ${r.mistakes} misses</p>${r.phase === 'won' && r.level < 11 && !r.seed ? '<button data-action="next" class="primary">The next phrase</button>' : ''}<button data-testid="restart" class="secondary">Play this phrase again</button><button data-action="menu" class="text">Return to the garden</button>`,
      );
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
  save.run = createRun(level, practice, seed);
  save.performances++;
  grade = '';
  lastCue = -1;
  tried.clear();
  screen = save.tutorial ? 'play' : 'tutorial';
  sound.resume();
  persist();
  render();
}
function sizeCanvas() {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  width = rect.width || 360;
  height = rect.height || 350;
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function draw() {
  if (!canvas || !save.run) return;
  const ctx = canvas.getContext('2d')!,
    r = save.run,
    beat = beatDuration(r);
  ctx.clearRect(0, 0, width, height);
  const stage = ctx.createLinearGradient(0, 0, width, height);
  stage.addColorStop(0, '#031b2b');
  stage.addColorStop(0.52, '#08091b');
  stage.addColorStop(1, '#35081f');
  ctx.fillStyle = stage;
  ctx.fillRect(0, 0, width, height);
  const line = height - 42;
  for (let i = 0; i < 3; i++) {
    const x = (width * (i + 0.5)) / 3;
    ctx.strokeStyle = i === 1 ? '#00e5ff88' : '#ff197b66';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, line);
    ctx.stroke();
    const swing = save.settings.reducedMotion ? 0 : Math.sin(r.time * 2 + i) * 0.025;
    ctx.save();
    ctx.translate(x, 22);
    ctx.rotate(swing);
    ctx.strokeStyle = i === 1 ? '#00e5ff' : '#ff197b';
    ctx.fillStyle = glow[i] > 0 ? '#f7fbff' : '#10142a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-22, 68);
    ctx.quadraticCurveTo(-15, 48, -14, 33);
    ctx.quadraticCurveTo(0, 14, 14, 33);
    ctx.quadraticCurveTo(15, 48, 22, 68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 68, 22, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 72, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#f7fbff';
    ctx.font = '12px ui-monospace';
    ctx.textAlign = 'center';
    ctx.fillText(['I', 'II', 'III'][i], x, 115);
    ctx.strokeStyle = glow[i] > 0 ? '#f7fbff' : i === 1 ? '#00e5ff' : '#ff197b';
    ctx.lineWidth = glow[i] > 0 ? 3 : 1;
    ctx.beginPath();
    ctx.arc(x, line, 18, 0, Math.PI * 2);
    ctx.stroke();
    if (glow[i] > 0) glow[i] = Math.max(0, glow[i] - 0.03);
  }
  ctx.strokeStyle = '#f7fbff';
  ctx.beginPath();
  ctx.moveTo(15, line);
  ctx.lineTo(width - 15, line);
  ctx.stroke();
  if (r.phase === 'listen' || r.phase === 'answer') {
    for (const [i, n] of sequence(r).entries()) {
      const until = (n.beat + 1) * beat - r.time;
      if (until < -0.25 || until > 3 * beat) continue;
      const y = line - (until / (3 * beat)) * (line - 140);
      ctx.fillStyle = r.judged.includes(i)
        ? '#64748b'
        : n.chord
          ? '#ff197b'
          : n.hold
            ? '#00e5ff'
            : '#f7fbff';
      ctx.globalAlpha = r.judged.includes(i) ? 0.3 : 1;
      const x = (width * (n.pad + 0.5)) / 3;
      if (n.hold) {
        ctx.fillRect(x - 8, y - 11, 16, 22);
        ctx.fillRect(x - 3, y - 11 - n.hold * 22, 6, n.hold * 22);
      } else if (n.chord) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-9, -9, 18, 18);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#071018';
      ctx.font = '12px Georgia';
      ctx.fillText(String(n.pad + 1), (width * (n.pad + 0.5)) / 3, y + 4);
    }
  }
  if (r.phase === 'count') {
    ctx.fillStyle = '#e8ce91';
    ctx.font = 'italic 68px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(1, 2 - Math.floor(r.time / beat))), width / 2, height * 0.63);
  }
}
function tick(now: number) {
  if (screen !== 'play' || !save.run) return;
  const before = save.run;
  save.run = advance(before, (now - last) / 1000);
  last = now;
  const r = save.run;
  if (r.phase !== lastPhase) {
    lastCue = -1;
    lastPhase = r.phase;
    document.getElementById('phase')!.textContent =
      r.phase === 'listen'
        ? 'Listen to the bells'
        : r.phase === 'answer'
          ? 'Return the phrase'
          : 'Take a breath';
    document.getElementById('round')!.textContent = `${Math.min(3, r.round + 1)} / 3`;
    persist();
  }
  if (r.phase === 'listen') {
    sequence(r).forEach((n, i) => {
      if (i > lastCue && r.time >= (n.beat + 1) * beatDuration(r)) {
        sound.tone(frequencies[n.pad], 0.45, 0.12);
        glow[n.pad] = 1;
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
    sound.stop();
    persist();
    render();
    return;
  }
  if (before.mistakes !== r.mistakes) {
    document.getElementById('grade')!.textContent = `A note passed · ${r.mistakes} / 6 misses`;
    document.getElementById('combo')!.textContent = String(r.combo);
  }
  draw();
  frame = requestAnimationFrame(tick);
}
function updateResult(result: ReturnType<typeof press>) {
  if (!save.run) return;
  save.run = result.run;
  grade = result.grade;
  document.getElementById('grade')!.textContent = grade;
  document.getElementById('score')!.textContent = String(save.run.score);
  document.getElementById('combo')!.textContent = String(save.run.combo);
  if (save.run.phase === 'lost') {
    persist();
    render();
  }
}
function padDown(i: number) {
  if (screen !== 'play' || !save.run) return;
  sound.unlock();
  sound.tone(frequencies[i], 0.4, 0.12);
  glow[i] = 1;
  updateResult(press(save.run, i, save.offset));
}
function padUp(i: number) {
  if (screen !== 'play' || !save.run) return;
  if (!save.run.pending.some((p) => p.pad === i)) return;
  updateResult(release(save.run, i, save.offset));
}
function releaseAll() {
  const pads = [...pointers.values()];
  pointers.clear();
  for (const i of pads) padUp(i);
}
function bind() {
  app.querySelectorAll<HTMLButtonElement>('[data-song]').forEach(
    (b) =>
      (b.onclick = () => {
        selected = Number(b.dataset.song);
        render();
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-pad]').forEach(
    (b) =>
      (b.onpointerdown = (e) => {
        e.preventDefault();
        const i = Number(b.dataset.pad);
        pointers.set(e.pointerId, i);
        try {
          b.setPointerCapture?.(e.pointerId);
        } catch {
          /* synthetic pointer events have no capturable device */
        }
        padDown(i);
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-pad]').forEach((b) => {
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
  app.querySelectorAll<HTMLButtonElement>('[data-try]').forEach(
    (b) =>
      (b.onclick = () => {
        const i = Number(b.dataset.try);
        sound.unlock();
        sound.tone(frequencies[i], 0.4, 0.12);
        tried.add(i);
        b.classList.add('tried');
        if (tried.size === 3) {
          const btn = app.querySelector<HTMLButtonElement>('[data-testid="tutorial-start"]')!;
          btn.disabled = false;
          btn.textContent = 'Hear the first phrase';
        }
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('button[data-testid],button[data-action]').forEach(
    (b) =>
      (b.onclick = () => {
        sound.unlock();
        const a = b.dataset.testid ?? b.dataset.action;
        if (a === 'new-game') start();
        else if (a === 'continue') {
          screen = 'pause';
          render();
        } else if (a === 'daily')
          start(4, Number(new Date().toISOString().slice(0, 10).replaceAll('-', '')));
        else if (a === 'practice') {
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
        } else if (a === 'restart') start(save.run!.level, save.run!.seed);
        else if (a === 'menu') {
          screen = 'menu';
          persist();
          render();
        } else if (a === 'tutorial-start') {
          save.tutorial = true;
          screen = 'play';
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
  if (slider)
    slider.oninput = () => {
      save.offset = Number(slider.value) / 1000;
      app.querySelector('output')!.textContent = slider.value + ' ms';
      persist();
    };
}
window.addEventListener('resize', () => {
  sizeCanvas();
  draw();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    releaseAll();
    if (screen === 'play' || screen === 'tutorial') screen = 'pause';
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
