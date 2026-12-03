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
import { landscape, type VisualState } from './landscape';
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
  view: 'menu' | 'settings' | 'credits' | 'game' = 'menu',
  paused = false,
  aim = 210,
  rotation = 0,
  raf = 0,
  last = 0,
  acc = 0,
  saveClock = 0,
  selected = restored.trial;

const vis: VisualState = {
  touched: restored.bodies.length > 0,
  pressing: false,
  time: 0,
  popups: [],
  particles: [],
};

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
  vis.touched = s.bodies.length > 0;
  vis.pressing = false;
  vis.popups = [];
  vis.particles = [];
}

function start(trial = selected) {
  const old = sim.state;
  replace({ ...fresh(trial), unlocked: Math.max(old.unlocked, trial), medals: [...old.medals] });
  paused = false;
  view = 'game';
  sound.resume();
  save();
  render();
}

function spawnParticles(x: number, y: number, color: string, count = 6) {
  if (sound.settings.reducedMotion) return;
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const sp = 0.6 + Math.random() * 1.4;
    vis.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 0.6,
      life: 24,
      maxLife: 24,
      color,
    });
  }
}

function consumeEvents() {
  while (sim.events.length) {
    const ev = sim.events.shift()!;
    if (ev.type === 'settle') {
      const combo = ev.combo ?? 1;
      const semitoneFreq = 220 * Math.pow(2, Math.min(12, combo - 1) / 12);
      sound.tone(semitoneFreq, 0.22, 0.08);
      vis.popups.push({
        x: ev.x,
        y: ev.y - 16,
        text: combo > 1 ? `+${ev.points} ×${combo}` : `+${ev.points}`,
        life: 48,
        maxLife: 48,
        color: '#2d6a4f',
      });
      spawnParticles(ev.x, ev.y, '#2d6a4f', 6);
    } else if (ev.type === 'impact') {
      sound.tone(140, 0.06, 0.045);
      spawnParticles(ev.x, ev.y, '#1b2128', 4);
    } else if (ev.type === 'fall') {
      sound.tone(95, 0.18, 0.06);
      vis.popups.push({
        x: Math.max(40, Math.min(380, ev.x)),
        y: 430,
        text: 'LOST',
        life: 40,
        maxLife: 40,
        color: '#e05226',
      });
    } else if (ev.type === 'win') {
      sound.tone(330, 0.22, 0.07);
      setTimeout(() => sound.tone(440, 0.28, 0.07), 90);
      setTimeout(() => sound.tone(554.37, 0.4, 0.08), 180);
    } else if (ev.type === 'loss') {
      sound.tone(110, 0.4, 0.08);
    }
  }
}

function updateVisualEffects() {
  for (let i = vis.popups.length - 1; i >= 0; i--) {
    vis.popups[i].y -= 0.55;
    vis.popups[i].life--;
    if (vis.popups[i].life <= 0) vis.popups.splice(i, 1);
  }
  for (let i = vis.particles.length - 1; i >= 0; i--) {
    const p = vis.particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.06;
    p.life--;
    if (p.life <= 0) vis.particles.splice(i, 1);
  }
}

function tick(t: number) {
  if (paused || view !== 'game' || sim.state.ended) return;
  vis.time = t;
  acc += Math.min(100, t - last);
  last = t;
  while (acc >= 1000 / 60) {
    sim.step();
    consumeEvents();
    updateVisualEffects();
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
    sound.stop();
    save();
    render();
    return;
  }
  raf = requestAnimationFrame(tick);
}

function run() {
  last = performance.now();
  vis.time = last;
  raf = requestAnimationFrame(tick);
}

function draw() {
  const c = app.querySelector<HTMLCanvasElement>('#c');
  if (c) landscape(c, sim, aim, rotation, sound.settings.reducedMotion, vis);
}

function art() {
  return `<svg class="sanctuary" viewBox="0 0 400 180" aria-hidden="true">
    <defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#f4f5f6" stroke-width="1"/></pattern></defs>
    <rect width="400" height="180" fill="#e4e7ea"/>
    <rect width="400" height="180" fill="url(#grid)"/>
    <path d="M40 156H360" stroke="#1b2128" stroke-width="8"/>
    <g stroke="#1b2128" stroke-width="2">
      <rect x="112" y="96" width="28" height="56" fill="#1b2128"/>
      <rect x="260" y="96" width="28" height="56" fill="#1b2128"/>
      <rect x="96" y="72" width="208" height="24" fill="#e05226"/>
      <polygon points="164,46 236,46 226,72 174,72" fill="#2d6a4f"/>
    </g>
    <rect x="182" y="106" width="36" height="46" fill="none" stroke="#2d6a4f" stroke-width="2" stroke-dasharray="5 4"/>
    <path d="M48 36V140M352 36V140" stroke="#2d6a4f" stroke-width="1.5" stroke-dasharray="4 4"/>
  </svg>`;
}

function shapeIcon(shape: Shape): string {
  if (shape === 'pillar') {
    return `<svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><rect x="4" y="1" width="8" height="16" fill="#1b2128"/></svg>`;
  }
  if (shape === 'keystone') {
    return `<svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true"><polygon points="2,2 24,2 20,12 6,12" fill="#2d6a4f" stroke="#1b2128" stroke-width="1"/></svg>`;
  }
  if (shape === 'wedge') {
    return `<svg width="28" height="14" viewBox="0 0 28 14" aria-hidden="true"><polygon points="6,2 22,2 27,12 1,12" fill="#e05226" stroke="#1b2128" stroke-width="1"/></svg>`;
  }
  return `<svg width="32" height="12" viewBox="0 0 32 12" aria-hidden="true"><rect x="1" y="2" width="30" height="8" fill="#e4e7ea" stroke="#1b2128" stroke-width="1"/></svg>`;
}

function queueHTML(): string {
  const shapes = sim.nextShapes(4);
  if (!shapes.length) return `<div class="queue-item micro">—</div>`;
  return shapes
    .map((s, i) => `<div class="queue-item ${i === 0 ? 'next' : ''}">${shapeIcon(s)}</div>`)
    .join('');
}

function windHTML(): string {
  const g = sim.state.gust;
  if (g === 0) {
    return `<div class="wind-box"><div class="wind-bar"></div><span class="wind-text">STILL</span></div>`;
  }
  const pct = Math.min(50, Math.abs(g) * 16);
  const style = g > 0 ? `left:50%;width:${pct}%` : `right:50%;width:${pct}%`;
  const arrow = g > 0 ? `→ ${g}` : `← ${Math.abs(g)}`;
  return `<div class="wind-box"><div class="wind-bar"><div class="wind-fill" style="${style}"></div></div><span class="wind-text active">${arrow}</span></div>`;
}

function render() {
  cancelAnimationFrame(raf);
  app.className = sound.settings.reducedMotion ? 'reduced' : '';
  if (view === 'menu') {
    sound.stop();
    const selCfg = config(selected);
    const selChap = chapter(selected);
    app.innerHTML = `<main class="cover">
      <div class="cover-head">
        <div>
          <p class="micro cover-kicker">SWISS STRUCTURAL TRIALS</p>
          <h1>Cairnfall</h1>
        </div>
        <span class="cover-sub">${sim.state.medals.length}/${trials.length} SOLVED</span>
      </div>
      ${art()}
      <div class="trial-select">
        <div class="trial-meta">
          <span class="micro">TRIAL ${String(selected).padStart(2, '0')} · ${selCfg.title}</span>
          <span class="micro chapter-tag">${selChap.index}. ${selChap.name}</span>
        </div>
        <p class="trial-note">${selCfg.note}</p>
        <div class="trials">${Array.from(
          { length: trials.length },
          (_, i) =>
            `<button data-trial="${i + 1}" ${i + 1 > sim.state.unlocked ? 'disabled' : ''} class="${
              selected === i + 1 ? 'selected' : ''
            }" aria-label="Trial ${i + 1}">${String(i + 1).padStart(2, '0')}<small>${
              sim.state.medals.includes(i + 1) ? '●' : '·'
            }</small></button>`,
        ).join('')}</div>
        <button data-testid="new-game" class="cta-primary">Start stacking</button>
        ${
          !sim.state.ended
            ? '<button data-testid="continue" class="cta-secondary">Continue structure</button>'
            : ''
        }
        <nav class="cover-nav">
          <button data-testid="settings">Settings</button>
          <button data-testid="credits">About</button>
        </nav>
        <p class="micro cover-footer">DRAG TO AIM · TILT VERTICALLY · RELEASE TO DROP</p>
      </div>
    </main>`;
  } else if (view === 'settings') {
    app.innerHTML = `<main class="scroll">
      <p class="micro">CHAMBER SETTINGS</p>
      <h2>Audio &amp; Motion</h2>
      ${(['music', 'sfx', 'reducedMotion'] as const)
        .map(
          (k) =>
            `<label>${
              k === 'music' ? 'Wind music' : k === 'sfx' ? 'Stone sounds' : 'Reduced motion'
            }<input data-testid="${k}" type="checkbox" ${
              sound.settings[k] ? 'checked' : ''
            }></label>`,
        )
        .join('')}
      <button data-testid="back">Return</button>
    </main>`;
  } else if (view === 'credits') {
    app.innerHTML = `<main class="scroll">
      <p class="micro">STRUCTURAL ENGINEERING</p>
      <h2>Stone by stone.</h2>
      <p>Twenty-four Matter.js physics trials across four alpine zones: bridging gaps, sloped footings, offset datums, and clear doorways.</p>
      <p>Zero-friction precision: settle stones for 2.0s to build your combo multiplier and earn spare-stone bonuses.</p>
      <button data-testid="back">Return</button>
    </main>`;
  } else {
    const cfg = config(sim.state.trial);
    const chap = chapter(sim.state.trial);
    const combo = sim.state.combo ?? 0;
    const deg = Math.round((rotation * 180) / Math.PI);
    const shortage = Math.max(0, sim.state.target - sim.state.stable);

    app.innerHTML = `<main class="game" data-testid="game-board">
      <header class="topbar">
        <button data-testid="pause" aria-label="Pause">Ⅱ</button>
        <div class="topbar-trial">
          <span class="t-id">TRIAL ${sim.state.trial} / ${trials.length} · ${cfg.title.toUpperCase()}</span>
          <span class="t-chap">${chap.index}. ${chap.name}</span>
        </div>
        <div class="topbar-obj">
          <span class="hint">${sim.state.objective.toUpperCase()}</span>
          <b id="stable" class="stable-val">${sim.state.stable}/${sim.state.target}</b>
        </div>
        <div class="topbar-score">
          <small>SCORE</small>
          <b id="score">${sim.state.score}</b>
        </div>
      </header>
      <div class="stage">
        <aside class="rail" aria-label="Telemetry Rail">
          <div class="rail-block">
            <span class="rail-label">STONES</span>
            <b id="supply" class="rail-val">${sim.state.stones}</b>
            <div id="queue" class="rail-queue">${queueHTML()}</div>
          </div>
          <div class="rail-block">
            <span class="rail-label">WIND</span>
            <div id="wind-gauge">${windHTML()}</div>
          </div>
          <div class="rail-block">
            <span class="rail-label">TILT</span>
            <span id="tilt-readout" class="wind-text">${deg}°</span>
            <span class="rail-label" style="margin-top:4px">COMBO</span>
            <div id="combo-readout" class="combo-badge ${combo >= 2 ? 'hot' : ''}">×${Math.max(1, combo)}</div>
          </div>
        </aside>
        <div class="canvas-wrap">
          <canvas id="c" width="420" height="520" aria-label="Drag to aim and tilt a stone; release to drop"></canvas>
          <div class="note-strip">${cfg.note}</div>
          <div class="fab-cluster">
            <div class="fab-adjust">
              <button data-action="left" aria-label="Aim left">←</button>
              <button data-action="level" aria-label="Level stone">0°</button>
              <button data-action="right" aria-label="Aim right">→</button>
            </div>
            <div class="fab-main">
              <button data-action="reset" class="fab-reset" aria-label="Quick reset">↺</button>
              <button data-action="drop" class="fab-drop" ${sim.state.ended ? 'disabled' : ''}>Drop</button>
            </div>
          </div>
        </div>
      </div>
      ${
        sim.state.ended
          ? `<div class="result-backdrop"></div><section class="result ${sim.state.ended}" role="dialog">
              <p class="micro">${
                sim.state.ended === 'won' ? 'TRIAL CLEARED' : 'STRUCTURAL FAILURE'
              }</p>
              <h2>${sim.state.ended === 'won' ? 'The cairn listens.' : 'The cairn slips.'}</h2>
              <div class="result-stats">
                <div class="result-stat"><small>SETTLED</small><b>${sim.state.stable}/${sim.state.target}</b></div>
                <div class="result-stat"><small>MAX COMBO</small><b>×${Math.max(1, sim.state.maxCombo ?? 1)}</b></div>
                <div class="result-stat"><small>${
                  sim.state.ended === 'won' ? 'SPARE BONUS' : 'SCORE'
                }</small><b>${
                  sim.state.ended === 'won' ? `+${sim.state.spareBonus ?? 0}` : sim.state.score
                }</b></div>
              </div>
              <p class="result-note">${
                sim.state.ended === 'won'
                  ? `Total score ${sim.state.score}.${
                      sim.state.trial === trials.length
                        ? ' All 24 trials open.'
                        : ' Next trial unlocked.'
                    }`
                  : shortage > 0
                    ? `Just ${shortage} ${shortage === 1 ? 'stone' : 'stones'} short of the target.`
                    : `Target count reached, but ${sim.state.objective} condition not met.`
              }</p>
              <button data-testid="restart">${
                sim.state.ended === 'won' && sim.state.trial < trials.length
                  ? 'Next trial'
                  : 'Instant retry'
              }</button>
              <button data-testid="back">Trial board</button>
            </section>`
          : ''
      }
      ${
        paused && !sim.state.ended
          ? `<div class="result-backdrop"></div><section class="result" role="dialog">
              <p class="micro">WIND HELD</p>
              <h2>Paused</h2>
              <button data-testid="resume">Resume</button>
              <button data-testid="restart">Restart trial</button>
              <button data-testid="back">Trial board</button>
            </section>`
          : ''
      }
    </main>`;
    draw();
    if (!paused && !sim.state.ended) run();
  }
  bind();
  window.scrollTo(0, 0);
}

function update() {
  const stable = document.getElementById('stable');
  const score = document.getElementById('score');
  const supply = document.getElementById('supply');
  const queue = document.getElementById('queue');
  const tilt = document.getElementById('tilt-readout');
  const comboEl = document.getElementById('combo-readout');
  if (stable) stable.textContent = `${sim.state.stable}/${sim.state.target}`;
  if (score) score.textContent = String(sim.state.score);
  if (supply) supply.textContent = String(sim.state.stones);
  if (queue) queue.innerHTML = queueHTML();
  if (tilt) tilt.textContent = `${Math.round((rotation * 180) / Math.PI)}°`;
  if (comboEl) {
    const c = sim.state.combo ?? 0;
    comboEl.textContent = `×${Math.max(1, c)}`;
    comboEl.className = `combo-badge ${c >= 2 ? 'hot' : ''}`;
  }
}

function drop() {
  if (view !== 'game' || paused || sim.state.ended) return;
  vis.touched = true;
  sim.drop(aim, rotation);
  sound.tone(110, 0.12, 0.06);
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
          vis.touched = true;
          aim = Math.max(20, aim - 15);
          draw();
        } else if (a === 'right') {
          vis.touched = true;
          aim = Math.min(400, aim + 15);
          draw();
        } else if (a === 'level') {
          vis.touched = true;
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
    let dragging = false;
    const place = (e: PointerEvent) => {
      const rect = c.getBoundingClientRect();
      aim = Math.max(20, Math.min(400, ((e.clientX - rect.left) * 420) / rect.width));
      rotation = Math.max(-0.65, Math.min(0.65, (e.clientY - sy) / 130));
      update();
      draw();
    };
    c.onpointerdown = (e) => {
      if (paused || sim.state.ended) return;
      e.preventDefault();
      sound.unlock();
      vis.touched = true;
      vis.pressing = true;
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
      vis.pressing = false;
      drop();
    };
    c.onpointercancel = () => {
      dragging = false;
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

addEventListener('pagehide', save);
registerPWA();
render();
