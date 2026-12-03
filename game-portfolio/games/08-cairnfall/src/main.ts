import { fresh, valid, config, trials, CairnPhysics, type Trial } from './rules';
import { landscape } from './landscape';
import {
  readStored,
  writeStored,
  defaultAudio,
  Sound,
  registerPWA,
  type AudioSettings,
} from './platform';
import './style.css';
const app = document.querySelector<HTMLDivElement>('#app')!;
const restored = readStored('cairnfall-save', fresh, valid, (v) =>
  v && typeof v === 'object' && (v as { v: number }).v !== 4
    ? {
        ...fresh(),
        unlocked: Math.max(1, Math.min(trials.length, Number((v as Trial).unlocked) || 1)),
        medals: Array.isArray((v as Trial).medals)
          ? (v as Trial).medals.filter((n) => Number.isInteger(n) && n >= 1 && n <= trials.length)
          : [],
      }
    : v,
);
let sim = new CairnPhysics(restored),
  view: 'menu' | 'how' | 'settings' | 'credits' | 'game' = 'menu',
  paused = false,
  aim = 210,
  rotation = 0,
  raf = 0,
  last = 0,
  acc = 0,
  saveClock = 0,
  selected = restored.trial,
  practiced = false;
const sound = new Sound(
  readStored(
    'cairnfall-settings',
    defaultAudio,
    (v): v is AudioSettings =>
      !!v &&
      typeof v === 'object' &&
      ['music', 'sfx', 'reducedMotion'].every(
        (k) => typeof (v as AudioSettings)[k as keyof AudioSettings] === 'boolean',
      ),
  ),
  [110, 146.83, 164.81, 220],
  'sine',
);
const save = () => writeStored('cairnfall-save', sim.snapshot());
function replace(s: Trial) {
  sim.dispose();
  sim = new CairnPhysics(s);
  aim = 210;
  rotation = 0;
  acc = 0;
  saveClock = 0;
}
function start(trial = selected, tutorial = true) {
  const old = sim.state;
  replace({ ...fresh(trial), unlocked: Math.max(old.unlocked, trial), medals: [...old.medals] });
  paused = false;
  practiced = false;
  view = tutorial ? 'how' : 'game';
  sound.resume();
  save();
  render();
}
function tick(t: number) {
  if (paused || view !== 'game' || sim.state.ended) return;
  acc += Math.min(100, t - last);
  last = t;
  while (acc >= 1000 / 60) {
    sim.step();
    acc -= 1000 / 60;
  }
  saveClock += 16.67;
  if (saveClock > 1000) {
    saveClock = 0;
    save();
  }
  draw();
  update();
  if (sim.state.ended) {
    sound.tone(sim.state.ended === 'won' ? 440 : 110, 0.45);
    sound.stop();
    save();
    render();
    return;
  }
  raf = requestAnimationFrame(tick);
}
function run() {
  last = performance.now();
  raf = requestAnimationFrame(tick);
}
function draw() {
  const c = app.querySelector<HTMLCanvasElement>('#c');
  if (c) landscape(c, sim, aim, rotation, sound.settings.reducedMotion);
}
function art() {
  return `<svg class="sanctuary" viewBox="0 0 400 240" aria-hidden="true"><defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#bccbd5" stroke-width="1"/></pattern></defs><rect width="400" height="240" fill="#eef3f6"/><rect width="400" height="240" fill="url(#grid)"/><path d="M35 205H365" stroke="#253747" stroke-width="12"/><g stroke="#213444" stroke-width="4"><path d="M95 198V97H132V198ZM265 198V97H302V198Z" fill="#738797"/><path d="M80 72H320V100H80Z" fill="#fc7a25"/><path d="M155 44H245V71H155Z" fill="#cbd6de"/></g><path d="M178 197V126H222V197" fill="none" stroke="#13afd5" stroke-width="4" stroke-dasharray="6 7"/><path d="M44 44V180M351 44V180" stroke="#13afd5" stroke-width="2"/><path d="M36 52L44 44 52 52M343 52L351 44 359 52" fill="none" stroke="#13afd5" stroke-width="3"/><path d="M62 224H338" stroke="#fc7a25" stroke-width="5" stroke-dasharray="14 6"/></svg>`;
}

function render() {
  cancelAnimationFrame(raf);
  app.className = sound.settings.reducedMotion ? 'reduced' : '';
  if (view === 'menu') {
    sound.stop();
    app.innerHTML = `<main class="cover"><p class="micro">LOAD · BALANCE · STRUCTURE</p><h1>Cairnfall<span>STRUCTURAL TEST CHAMBER</span></h1>${art()}<p>Aim and drop stones to build a balanced stack. Reach the level’s target without tipping it over.</p><div class="trial-select"><p class="micro">TRIAL ${selected} / ${trials.length} · ${config(selected).title}</p><p class="trial-note">${config(selected).note}</p><div class="trials">${Array.from({ length: trials.length }, (_, i) => `<button data-trial="${i + 1}" ${i + 1 > sim.state.unlocked ? 'disabled' : ''} class="${selected === i + 1 ? 'selected' : ''}" aria-label="Trial ${i + 1}">${String(i + 1).padStart(2, '0')}<small>${sim.state.medals.includes(i + 1) ? '●' : '·'}</small></button>`).join('')}</div><button data-testid="new-game">Start stacking</button>${!sim.state.ended ? '<button data-testid="continue" class="clear">CONTINUE STRUCTURE</button>' : ''}<nav><button data-testid="settings">Settings</button><button data-testid="credits">About</button></nav><p class="micro">${sim.state.medals.length} / ${trials.length} CAIRNS RESTORED</p></div></main>`;
  } else if (view === 'how')
    app.innerHTML = `<main class="scroll"><p class="micro">THE FIRST STONE</p><h2>Find the centre.<br>Let it settle.</h2><p>Drag left or right to aim. Move your finger vertically to tilt the next stone, then release. The dashed guide shows where it will fall.</p><p>Each stone must rest quietly for two seconds. Build a cairn of ${sim.state.target} stones before your supply runs out. Later trials require spanning a gap, keeping a doorway clear, or balancing on a slope. Follow the cyan and orange guides.</p><button data-action="lesson" class="practice">Tilt the practice stone <span>▰</span></button><button data-testid="tutorial-start" ${practiced ? '' : 'disabled'}>Walk to the plinth</button></main>`;
  else if (view === 'settings')
    app.innerHTML = `<main class="scroll"><p class="micro">CHAMBER SETTINGS</p><h2>Listen to<br>the distance.</h2>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label>${k === 'music' ? 'Wind music' : k === 'sfx' ? 'Stone sounds' : 'Reduced motion'}<input data-testid="${k}" type="checkbox" ${sound.settings[k] ? 'checked' : ''}></label>`).join('')}<button data-testid="back">Return</button></main>`;
  else if (view === 'credits')
    app.innerHTML = `<main class="scroll"><p class="micro">STRUCTURAL ENGINEERING</p><h2>Stone by<br>stone.</h2><p>An original balance puzzle from Ten Small Worlds. Twenty-four trials with bridging gaps, true slopes, offset loads and clear doorways. Original industrial diagrams and synthesized wind tones. Matter.js resolves every moving stone; only the plinth is fixed.</p><button data-testid="back">Return</button></main>`;
  else {
    app.innerHTML = `<main class="game" data-testid="game-board"><header><button data-testid="pause" aria-label="Pause">Ⅱ</button><span>TRIAL ${sim.state.trial} / ${trials.length}<small>${sim.state.gust === 0 ? 'STILL AIR' : (sim.state.gust > 0 ? 'WIND → ' : 'WIND ← ') + Math.abs(sim.state.gust)}</small></span><b id="supply">${sim.state.stones}<small>STONES</small></b></header><canvas id="c" aria-label="Drag to aim and tilt a stone; release to drop"></canvas><div class="balance"><span>RESTING <b id="stable">${sim.state.stable}/${sim.state.target}</b></span><span>BEST <b id="score">${sim.state.score}</b></span></div><p class="hint"><b>OBJECTIVE: ${sim.state.objective.toUpperCase()}</b><span>${config(sim.state.trial).note}</span></p><div class="adjust"><button data-action="left" aria-label="Aim left">←</button><button data-action="level">Level stone</button><button data-action="right" aria-label="Aim right">→</button></div><button data-action="drop" class="drop" ${sim.state.ended ? 'disabled' : ''}>Release the stone</button>${sim.state.ended ? `<section class="result" role="dialog"><p class="micro">${sim.state.ended === 'won' ? 'A QUIET ANSWER' : 'THE MOUNTAIN IS PATIENT'}</p><h2>${sim.state.ended === 'won' ? 'The cairn listens.' : 'The cairn slips.'}</h2><p>${sim.state.stable} resting stones · score ${sim.state.score}${sim.state.trial === trials.length && sim.state.ended === 'won' ? '<br>All twenty-four trials are open. Refine your structures.' : ''}</p><button data-testid="restart">${sim.state.ended === 'won' && sim.state.trial < trials.length ? 'Next trial' : 'Try this trial again'}</button><button data-testid="back">Trial board</button></section>` : ''}${paused && !sim.state.ended ? `<section class="result" role="dialog"><p class="micro">WIND HELD</p><h2>A moment<br>of stillness.</h2><button data-testid="resume">Resume</button><button data-testid="restart">Restart this cairn</button><button data-testid="back">Trial board</button></section>` : ''}</main>`;
    draw();
    if (!paused && !sim.state.ended) run();
  }
  bind();
  window.scrollTo(0, 0);
}
function update() {
  const stable = document.getElementById('stable'),
    score = document.getElementById('score'),
    supply = document.getElementById('supply');
  if (stable) stable.textContent = sim.state.stable + '/' + sim.state.target;
  if (score) score.textContent = String(sim.state.score);
  if (supply) supply.innerHTML = sim.state.stones + '<small>STONES</small>';
}
function drop() {
  if (view !== 'game' || paused || sim.state.ended) return;
  sim.drop(aim, rotation);
  sound.tone(185, 0.16);
  save();
  update();
  draw();
}
function bind() {
  app.querySelectorAll<HTMLButtonElement>('[data-trial]').forEach(
    (b) =>
      (b.onclick = () => {
        selected = Number(b.dataset.trial);
        render();
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('button[data-testid],button[data-action]').forEach(
    (b) =>
      (b.onclick = () => {
        const a = b.dataset.testid ?? b.dataset.action;
        if (a === 'new-game') start();
        else if (a === 'continue') {
          view = 'game';
          paused = false;
          sound.resume();
          render();
        } else if (a === 'lesson') {
          practiced = true;
          b.querySelector('span')!.style.transform = 'rotate(-12deg)';
          app.querySelector<HTMLButtonElement>('[data-testid=tutorial-start]')!.disabled = false;
          sound.tone(220);
        } else if (a === 'tutorial-start') {
          view = 'game';
          render();
        } else if (a === 'settings' || a === 'credits') {
          view = a;
          sound.stop();
          render();
        } else if (a === 'back') {
          save();
          view = 'menu';
          paused = false;
          selected = sim.state.trial;
          render();
        } else if (a === 'pause') {
          paused = true;
          sound.stop();
          save();
          render();
        } else if (a === 'resume') {
          paused = false;
          sound.resume();
          render();
        } else if (a === 'restart')
          start(
            sim.state.ended === 'won'
              ? Math.min(trials.length, sim.state.trial + 1)
              : sim.state.trial,
            false,
          );
        else if (a === 'drop') drop();
        else if (a === 'left') {
          aim = Math.max(20, aim - 15);
          draw();
        } else if (a === 'right') {
          aim = Math.min(400, aim + 15);
          draw();
        } else if (a === 'level') {
          rotation = 0;
          draw();
        }
      }),
  );
  app.querySelectorAll<HTMLInputElement>('input').forEach(
    (el) =>
      (el.onchange = () => {
        sound.settings[el.dataset.testid as keyof AudioSettings] = el.checked;
        writeStored('cairnfall-settings', sound.settings);
      }),
  );
  const c = app.querySelector<HTMLCanvasElement>('#c');
  if (c) {
    let sy = 0,
      dragging = false;
    const place = (e: PointerEvent) => {
      const rect = c.getBoundingClientRect();
      aim = Math.max(20, Math.min(400, ((e.clientX - rect.left) * 420) / rect.width));
      rotation = Math.max(-0.65, Math.min(0.65, (e.clientY - sy) / 130));
      draw();
    };
    c.onpointerdown = (e) => {
      if (paused || sim.state.ended) return;
      e.preventDefault();
      dragging = true;
      sy = e.clientY;
      c.setPointerCapture(e.pointerId);
      place(e);
    };
    c.onpointermove = (e) => {
      if (dragging) place(e);
    };
    c.onpointerup = (e) => {
      if (!dragging) return;
      place(e);
      dragging = false;
      drop();
    };
    c.onpointercancel = () => {
      dragging = false;
      rotation = 0;
      draw();
    };
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (view === 'game' || view === 'how') {
      view = 'game';
      paused = true;
    }
    sound.stop();
    save();
    render();
  }
});
window.addEventListener('pagehide', () => {
  cancelAnimationFrame(raf);
  sound.stop();
  save();
});
window.addEventListener('resize', draw);
window.addEventListener('beforeunload', () => {
  sim.dispose();
  sound.dispose();
});
render();
registerPWA();
