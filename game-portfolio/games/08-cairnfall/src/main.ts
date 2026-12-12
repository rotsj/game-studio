import {
  fresh,
  valid,
  config,
  chapter,
  trials,
  CairnPhysics,
  type Trial,
  type Shape,
} from './rules';
import { landscape, drawResult, type VisualState } from './landscape';
import {
  readStored,
  writeStored,
  defaultAudio,
  Sound,
  registerPWA,
  type AudioSettings,
} from './platform';
import { listenToContacts } from './contact';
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

const sim = new CairnPhysics(restored);
let view: 'menu' | 'settings' | 'credits' | 'game' = 'menu',
  paused = false,
  aim = 210,
  rotation = 0,
  raf = 0,
  last = 0,
  acc = 0,
  saveClock = 0,
  selected = restored.trial;

let slowFrames = 0;
const vis: VisualState = {
  economy: false,
  pressing: false,
  time: 0,
  release: -1000,
  qualified: -1000,
  dust: [],
  caption: '',
  captionUntil: 0,
  contrast: false,
};
const sound = new Sound({
  ...defaultAudio(),
  ...readStored(
    'cairnfall-settings',
    defaultAudio,
    (v): v is AudioSettings =>
      !!v &&
      typeof v === 'object' &&
      ['music', 'sfx', 'reducedMotion'].every(
        (k) => typeof (v as AudioSettings)[k as keyof AudioSettings] === 'boolean',
      ),
  ),
});
let earnedMedal = false,
  openedChapter = false,
  lastTick = -1;
listenToContacts(sim, sound, vis);

const save = () => writeStored('cairnfall-save', sim.save());

function replace(trial: number) {
  sim.restart(trial);
  aim = 210;
  rotation = 0;
  acc = 0;
  saveClock = 0;
  slowFrames = 0;
  vis.economy = false;
  vis.pressing = false;
  vis.caption = '';
  vis.captionUntil = 0;
  vis.dust = [];
  vis.release = -1000;
  vis.qualified = -1000;
  lastTick = -1;
  listenToContacts(sim, sound, vis);
}

function start(trial = selected) {
  sound.stop();
  replace(trial);
  paused = false;
  view = 'game';
  sound.resume(trial);
  save();
  render();
}

function consumeEvents() {
  for (const ev of sim.events.splice(0)) {
    if (ev.type === 'settle') {
      sound.cue('settle');
      vis.caption = 'Settled  +' + ev.points;
      vis.captionUntil = vis.time + 1000;
      if (!sound.settings.reducedMotion)
        vis.dust.push({ x: ev.x, y: ev.y, born: vis.time, row: 3 });
    } else if (ev.type === 'fall') {
      sound.cue('collapse');
      vis.caption = 'Stone lost';
      vis.captionUntil = vis.time + 1000;
    } else if (ev.type === 'win') {
      sound.cue('qualify');
      sound.cue('clear');
      vis.qualified = vis.time;
    } else if (ev.type === 'loss') sound.cue('exhaust');
  }
}

function tick(t: number) {
  if (paused || view !== 'game' || sim.state.ended) return;
  if (!vis.economy && t - last > 32) slowFrames++;
  else if (slowFrames > 0) slowFrames--;
  if (!vis.economy && slowFrames >= 8) {
    vis.economy = true;
    app.classList.add('economy');
  }
  vis.time += Math.max(0, Math.min(100, t - last));
  acc += Math.min(100, t - last);
  last = t;
  while (acc >= 1000 / 60 && !sim.state.ended) {
    const hadMedal = sim.state.medals.includes(sim.state.trial),
      unlocked = sim.state.unlocked;
    sim.step();
    if (sim.state.ended === 'won') {
      earnedMedal = !hadMedal;
      openedChapter = chapter(sim.state.unlocked).index > chapter(unlocked).index;
    }
    consumeEvents();

    acc -= 1000 / 60;
  }
  vis.dust = vis.dust.filter((p) => vis.time - p.born < 270);
  saveClock += 16.67;
  if (saveClock > 1000) {
    saveClock = 0;
    save();
  }
  draw();
  update();
  if (sim.state.ended) {
    sound.quiet();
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

let lastShift = NaN;
function draw() {
  const c = app.querySelector<HTMLCanvasElement>('#c');
  if (c) {
    landscape(c, sim, aim, rotation, sound.settings.reducedMotion, vis);
    const world = c.parentElement!;
    const shift = sound.settings.reducedMotion ? 0 : (aim - 210) * 0.025;
    if (shift !== lastShift) {
      world.style.setProperty('--shift', shift + 'px');
      lastShift = shift;
    }
  }
}

const logo =
  '<svg aria-hidden="true" viewBox="0 0 42 36"><path d="M2 30 18 5l8 13 3-5 11 17Z" fill="none" stroke="currentColor" stroke-width="2.3"/><path d="m11 17 7-12 8 13-7-5-3 5-2-3Z" fill="currentColor"/></svg>';
const scene = (trial: number) => {
  const plate = Math.floor((trial - 1) / 4);
  return `<div aria-hidden="true" class="scenery"><picture><source type="image/avif" srcset="./field/sky-${plate}.avif"><img src="./field/sky-${plate}.webp" alt=""></picture><div class="still" style="background-image:url('./field/view-${plate}.webp')"></div><div class="ridge far"></div><div class="ridge mid"></div><div class="ridge near"></div></div>`;
};
const num = (n: number) => String(n).padStart(2, '0');
const nameCase = (s: string) => s.toLowerCase().replace(/(^| )\w/g, (v) => v.toUpperCase());
const shapeIcon = (s: Shape) =>
  `<svg viewBox="0 0 40 22" aria-hidden="true"><path fill="currentColor" d="${{ slab: 'M3 9 5 6h30l2 3-1 6H5l-2-2Z', pillar: 'm15 3 2-2h7l2 3v15l-2 2h-8l-1-2Z', wedge: 'm2 17 8-12h20l8 12-1 2H3Z', keystone: 'm5 5 30 0-5 13H10Z' }[s]}"/></svg>`;
const statusText = (caption: string) =>
  sound.settings.captions && vis.time < vis.captionUntil ? vis.caption : caption;
let hudKey = '',
  deckKey = '',
  lastProgress = '';
const stamp = (won: boolean) =>
  `<div class="result-stamp ${won ? 'seal' : ''}" aria-hidden="true">${won ? logo : '×'}</div>`;

function render() {
  cancelAnimationFrame(raf);
  vis.contrast = !!sound.settings.contrast;
  if (paused || view !== 'game') vis.pressing = false;
  app.className = [
    sound.settings.reducedMotion ? 'reduced' : '',
    vis.contrast ? 'contrast' : '',
    vis.economy ? 'economy' : '',
  ].join(' ');
  hudKey = '';
  deckKey = '';
  lastProgress = '';
  lastShift = NaN;
  if (view === 'menu') {
    sound.stop();
    const cfg = config(selected),
      zone = chapter(selected);
    app.innerHTML = `<main class="cover">
      <div class="cover-plate">${scene(selected)}<img class="hero-cairn" src="./field/cairn.webp" alt="">
        <div class="cover-legend"><span>${logo} Alpine field trials</span><span>${num(selected)} / 24</span></div>
        <div class="cover-title cover-art"><h1>Cairnfall</h1><p>A study in stone and balance</p></div>
      </div>
      <section class="journal">
        <div class="journal-head"><span class="micro">Trial journal</span><span class="count">${sim.state.medals.length} / 24 solved</span></div>
        <p class="zone">Chapter ${zone.index} · ${nameCase(zone.name)}</p><h2>${cfg.title}</h2><p class="trial-note">${cfg.note}</p>
        <button data-testid="new-game" class="primary">Start stacking <span aria-hidden="true">→</span></button>
        ${!sim.state.ended ? '<button data-testid="continue" class="secondary">Continue structure <span>→</span></button>' : ''}
        <div class="trial-index"><h3>Trials</h3><div class="trials">${trials.map((_, i) => `<button data-trial="${i + 1}" class="${selected === i + 1 ? 'selected' : ''}" aria-label="Trial ${i + 1}" aria-pressed="${selected === i + 1}" ${i + 1 > sim.state.unlocked ? 'disabled' : ''}>${num(i + 1)}${sim.state.medals.includes(i + 1) ? '<sup>✓</sup>' : ''}</button>`).join('')}</div></div>
        <nav><button data-testid="settings">Settings</button><button data-testid="credits">About</button></nav>
      </section></main>`;
  } else if (view === 'settings' || view === 'credits') {
    app.innerHTML = `<main class="reading">${scene(selected)}<section class="sheet"><span class="micro">Cairnfall · Field journal</span>
      ${
        view === 'settings'
          ? `<h2>Settings</h2>${(['music', 'sfx', 'reducedMotion', 'captions', 'contrast'] as const).map((k) => `<label>${{ music: 'Wind & music', sfx: 'Stone sounds', reducedMotion: 'Reduced motion', captions: 'Sound captions', contrast: 'High contrast' }[k]}<input data-testid="${k}" type="checkbox" ${sound.settings[k] ? 'checked' : ''}></label>`).join('')}`
          : '<h2>Stone by stone.</h2><p>Build a cairn across twenty-four trials. Drag sideways to aim and vertically to tilt. Release to place the stone.</p><p>Each stone needs two quiet seconds. Keep stones from falling to build your combo, and finish with stones in reserve for a bonus.</p>'
      }
      <button data-testid="back" class="primary">Return to journal <span>→</span></button></section></main>`;
  } else {
    const st = sim.state,
      cfg = config(st.trial),
      zone = chapter(st.trial);
    app.innerHTML = `<main class="game" data-testid="game-board">
     <header class="topbar"><div class="brand">${logo}<b>Cairnfall</b></div>
      <div class="topbar-trial"><span class="micro">TRIAL ${st.trial} / 24</span><span class="head-title">${cfg.title}</span></div>
      <button data-testid="pause" aria-label="Pause"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4v12M14 4v12" fill="none" stroke="currentColor" stroke-width="3"/></svg></button>
     </header>
     <div class="expedition">
      <div class="world">${scene(st.trial)}
        <canvas id="c" aria-label="Drag to aim and tilt a stone, release to drop"></canvas>
        <div class="world-caption"><span class="loc-pin">⊙</span> ${nameCase(zone.name)}</div>
        <div class="footmark" aria-hidden="true">${[0, 1, 2].map((n) => `<img src="./field/marker-${(st.trial - 1 + n * 3) % 12}.svg" alt="">`).join('')}</div>
        ${st.gust ? `<img class="wind-ribbon ${st.gust < 0 ? 'west' : ''}" src="./field/ribbon.svg" alt="">` : ''}
      </div>
      <section class="instruments">
        <div class="readouts"><div><span class="micro hint">${st.objective.toUpperCase()}</span><strong id="stable"></strong><small>stable</small></div>
        <div><span class="micro">Supply</span><strong id="supply"></strong><small>stones</small></div>
        <div><span class="micro">Score</span><strong id="score"></strong><small id="combo-readout"></small></div></div>
        <div class="field-notes"><span class="micro">Trial ${num(st.trial)} · ${nameCase(zone.name)}</span><h2>${cfg.title}</h2><p>${cfg.note}</p></div>
        <div class="packing"><span class="micro">Up next</span><div id="queue"></div><span class="wind">Wind <b>${st.gust === 0 ? 'still' : (st.gust > 0 ? '→ ' : '← ') + Math.abs(st.gust)}</b></span></div>
        <div class="settling"><svg class="glass" aria-hidden="true" viewBox="0 0 16 22"><path d="M2 2h12m-12 18h12M3 3c0 6 4 6 5 8-1 2-5 3-5 8h10c0-5-4-6-5-8 1-2 5-3 5-8Z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m5 17 3-3 3 3Z" fill="currentColor"/></svg><span id="feedback" role="status"></span><span id="settle-meter"></span></div>
        <div class="control-pad"><div class="adjust">
          <button data-action="left" aria-label="Aim left">←</button><button data-action="level" aria-label="Level stone"><span id="tilt-readout"></span><small>Level</small></button><button data-action="right" aria-label="Aim right">→</button>
          <button data-action="tilt-left" aria-label="Tilt left">⟲<small>Tilt −</small></button><button data-action="tilt-right" aria-label="Tilt right">⟳<small>Tilt +</small></button></div><div class="release-controls"><button data-action="reset" aria-label="Quick reset">↺<small>Reset</small></button>
          <button data-action="drop" class="primary">Drop stone <span>↓</span></button></div></div>
        <p class="instruction">Drag to aim &amp; tilt. Dashes mark the release preview.</p>
      </section>
     </div>
     ${
       paused || st.ended
         ? `<div class="veil"></div><section class="result ${st.ended ?? ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        ${st.ended ? stamp(st.ended === 'won') : ''}<p class="micro">${st.ended === 'won' ? 'Trial cleared' : st.ended === 'lost' ? 'Supply exhausted' : 'Wind held'} · ${num(st.trial)} / 24</p>
        <h2 id="modal-title">${st.ended === 'won' ? 'The cairn listens.' : st.ended === 'lost' ? 'The cairn slips.' : 'Paused'}</h2>
        ${
          st.ended
            ? `<p>${st.ended === 'won' ? (openedChapter ? 'New chapter · ' + nameCase(chapter(st.unlocked).name) : earnedMedal ? 'Medal recorded in your trial journal.' : 'Trial completed again.') : `${st.stable} of ${st.target} stones held. ${cfg.note}`}</p>
          <div class="trial-plaque" style="background-image:url('./field/trial-${st.trial}.svg')"><canvas width="250" height="120" aria-label="Final stone arrangement"></canvas></div><div class="result-stats"><div><small>Settled</small><b>${st.stable}/${st.target}</b></div><div><small>Combo</small><b>×${Math.max(1, st.maxCombo ?? 0)}</b></div><div><small>Score</small><b>${st.score}</b></div></div>
          ${st.ended === 'won' ? `<p class="bonus">Spare-stone bonus +${st.spareBonus ?? 0}</p>` : ''}`
            : '<button data-testid="resume" class="primary">Resume <span>→</span></button>'
        }
        <button data-testid="restart" class="${st.ended ? 'primary' : 'secondary'}">${st.ended === 'won' && st.trial < 24 ? 'Next trial' : st.ended ? 'Instant retry' : 'Restart trial'} <span aria-hidden="true">→</span></button>
        <button data-testid="back" class="text-btn">Trial board</button></section>`
         : ''
     }
    </main>`;
    draw();
    const plate = app.querySelector<HTMLCanvasElement>('.trial-plaque canvas');
    if (plate) drawResult(plate, sim);
    update();
    if (!paused && !st.ended) run();
  }
  bind();
  if (app.querySelector('.result')) {
    app.querySelectorAll<HTMLElement>('.topbar,.expedition').forEach((el) => (el.inert = true));
    app.querySelector<HTMLButtonElement>('.result button')?.focus({ preventScroll: true });
  }
  window.scrollTo(0, 0);
}

function update() {
  const st = sim.state,
    combo = Math.max(1, st.combo ?? 0);
  const tilt = Math.round((rotation * 180) / Math.PI);
  const key = [st.stable, st.score, st.stones, tilt, combo].join(',');
  if (key !== hudKey) {
    hudKey = key;
    document.getElementById('stable')!.textContent = st.stable + '/' + st.target;
    document.getElementById('score')!.textContent = String(st.score);
    document.getElementById('supply')!.textContent = String(st.stones);
    document.getElementById('tilt-readout')!.textContent = tilt + '°';
    const badge = document.getElementById('combo-readout')!;
    badge.textContent = '×' + combo;
    badge.classList.toggle('hot', combo > 1);
    const queue = String(st.stones);
    if (queue !== deckKey) {
      deckKey = queue;
      document.getElementById('queue')!.innerHTML =
        sim
          .nextShapes(4)
          .map((s) => `<span title="${s}" aria-label="${s}">${shapeIcon(s)}</span>`)
          .join('') || 'Empty';
      app.querySelector<HTMLButtonElement>('[data-action=drop]')!.disabled =
        !st.stones || !!st.ended;
    }
  }
  const rests = sim.rests;
  const moving = sim.stones.filter((b) => (rests.get(b.id) ?? 0) < 120);
  const rest = moving.length ? Math.min(...moving.map((b) => rests.get(b.id) ?? 0)) : 0;
  const tick = Math.floor(rest / 30);
  if (rest > 0 && tick !== lastTick) sound.cue('tick', 1, 0, 0.26);
  lastTick = rest ? tick : -1;
  const message =
    st.ended === 'won'
      ? 'Objective qualified'
      : vis.pressing
        ? 'Aiming'
        : moving.length
          ? rest
            ? 'Settling'
            : 'In motion'
          : st.stable
            ? 'Stone settled'
            : 'Ready to place';
  const caption = statusText(message),
    meter = rest ? ((120 - rest) / 60).toFixed(1) + ' s' : '2.0 s';
  const progress = caption + meter;
  if (lastProgress !== progress) {
    const text = document.getElementById('feedback')!;
    if (text.textContent !== caption) text.textContent = caption;
    document.getElementById('settle-meter')!.textContent = meter;
    lastProgress = progress;
  }
}
function drop() {
  if (view !== 'game' || paused || sim.state.ended || !sim.state.stones) return;
  sim.drop(aim, rotation);
  vis.release = vis.time;
  vis.caption = 'Released';
  vis.captionUntil = vis.time + 250;
  sound.cue('release', 4);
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
        if ((paused || sim.state.ended) && b.closest('.expedition')) return;
        if (a === 'new-game') start();
        else if (a === 'continue') {
          view = 'game';
          paused = false;
          sound.resume(sim.state.trial);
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
          sound.resume(sim.state.trial);
          render();
        } else if (a === 'restart') {
          start(
            sim.state.ended === 'won'
              ? Math.min(trials.length, sim.state.trial + 1)
              : sim.state.trial,
          );
        } else if (a === 'reset') {
          start(sim.state.trial);
        } else if (a === 'drop') drop();
        else if (a === 'left') {
          sound.cue('lift', 3, 0, 0.28);
          aim = Math.max(20, aim - 15);
          draw();
        } else if (a === 'right') {
          sound.cue('lift', 3, 0, 0.28);
          aim = Math.min(400, aim + 15);
          draw();
        } else if (a === 'tilt-left' || a === 'tilt-right') {
          rotation = Math.max(-0.65, Math.min(0.65, rotation + (a === 'tilt-left' ? -0.08 : 0.08)));
          sound.cue('lift', 3, 0, 0.28);
          update();
          draw();
        } else if (a === 'level') {
          sound.cue('lift', 3, 0, 0.28);
          rotation = 0;
          update();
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
    let sy = 0;
    let pointer: number | null = null;
    const place = (e: PointerEvent) => {
      const rect = c.getBoundingClientRect();
      aim = Math.max(20, Math.min(400, ((e.clientX - rect.left) * 420) / rect.width));
      rotation = Math.max(-0.65, Math.min(0.65, (e.clientY - sy) / 130));
      update();
      draw();
    };
    c.onpointerdown = (e) => {
      if (paused || sim.state.ended || pointer !== null || !sim.state.stones) return;
      e.preventDefault();
      sound.unlock();
      sound.cue('lift', 3);
      vis.pressing = true;
      pointer = e.pointerId;
      sy = e.clientY;
      c.setPointerCapture(e.pointerId);
      place(e);
    };
    c.onpointermove = (e) => {
      if (pointer === e.pointerId) place(e);
    };
    c.onpointerup = (e) => {
      if (pointer !== e.pointerId) return;
      place(e);
      pointer = null;
      vis.pressing = false;
      drop();
    };
    c.onpointercancel = c.onlostpointercapture = (e) => {
      if (pointer !== e.pointerId) return;
      pointer = null;
      vis.pressing = false;
      rotation = 0;
      update();
      draw();
    };
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (view === 'game') {
      paused = true;
      sound.stop();
      save();
      render();
    }
  }
});

addEventListener('resize', draw);
addEventListener('pagehide', save);
registerPWA();
render();
