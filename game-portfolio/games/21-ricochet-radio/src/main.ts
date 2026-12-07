import { Table, fresh, valid, stationFor, stations, type Save } from './rules';
import { createRicochetHost, pickDailyStation } from './sim/kernel';
import { readStored, writeStored, Sound, registerPWA } from './platform';
import './style.css';

const LUT = {
  bg: '#e6e2d8',
  surface: '#d4cfc2',
  ink: '#1a1917',
  accent: '#e85d1a',
  alert: '#25855a',
} as const;

const KERNEL_KEY = 'ricochet-radio-kernel';
const host = createRicochetHost();
const app = document.querySelector<HTMLDivElement>('#app')!;
let save = readStored<Save>('ricochet-radio-save', fresh, valid);
try {
  const rawKernel = localStorage.getItem(KERNEL_KEY);
  if (rawKernel) {
    const restored = host.load(rawKernel);
    if (
      restored.entities.station === save.station &&
      restored.entities.score === save.score &&
      restored.entities.mode === save.mode &&
      restored.entities.unlocked === save.unlocked
    ) {
      save = restored.entities;
    } else {
      host.dispatch({ type: 'HYDRATE_SAVE', payload: { save } });
      save = host.getState().entities;
    }
  } else {
    host.dispatch({ type: 'HYDRATE_SAVE', payload: { save } });
    save = host.getState().entities;
  }
} catch {
  host.dispatch({ type: 'HYDRATE_SAVE', payload: { save } });
  save = host.getState().entities;
}
let table = new Table(save),
  screen: 'menu' | 'play' | 'settings' | 'credits' = 'menu',
  paused = false,
  raf = 0,
  last = 0,
  accumulated = 0,
  selected = save.station,
  hasInteracted = false,
  leftFlipTimer = 0,
  rightFlipTimer = 0,
  aimDrag: { dx: number; dy: number } | null = null;

type FloatText = { x: number; y: number; text: string; color: string; life: number };
let trails: { x: number; y: number }[][] = [];
let callouts: FloatText[] = [];

const sound = new Sound(save.settings, [130.81, 196, 146.83, 220], 'triangle');

const freqFor = (id: number) => (88.1 + id * 0.47).toFixed(1);

function persist() {
  save.physics = table.snapshot();
  writeStored('ricochet-radio-save', save);
  try {
    localStorage.setItem(KERNEL_KEY, host.save());
  } catch {
    // Ignore storage quota errors for optional kernel checkpoint.
  }
}

function begin(station = selected, mode: Save['mode'] = 'campaign') {
  host.dispatch({
    type: 'START_STATION',
    payload: {
      station,
      mode,
      career: {
        unlocked: save.unlocked,
        tuned: save.tuned,
        circuits: [...save.circuits],
        daily: { ...save.daily },
        chain:
          mode === 'endless' && save.mode === 'endless' && save.ended === 'won'
            ? save.chain + 1
            : 0,
        bestChain: save.bestChain,
        best: [...save.best],
        settings: save.settings,
      },
    },
  });
  save = host.getState().entities;
  table = new Table(save);
  trails = [];
  callouts = [];
  aimDrag = null;
  paused = false;
  hasInteracted = false;
  screen = 'play';
  sound.resume();
  persist();
  render();
}

function radioArt() {
  const dots: string[] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 9; col++) {
      dots.push(`<circle cx="${52 + col * 14}" cy="${44 + row * 14}" r="2.2" fill="${LUT.ink}" opacity="0.55"/>`);
    }
  }
  return `<svg viewBox="0 0 360 176" aria-hidden="true">
    <rect x="8" y="8" width="344" height="160" rx="14" fill="${LUT.bg}" stroke="${LUT.ink}" stroke-width="2"/>
    <rect x="26" y="24" width="160" height="96" rx="8" fill="${LUT.surface}" stroke="rgba(26,25,23,0.18)" stroke-width="1"/>
    ${dots.join('')}
    <circle cx="268" cy="74" r="44" fill="${LUT.surface}" stroke="${LUT.ink}" stroke-width="2"/>
    <circle cx="268" cy="74" r="32" fill="${LUT.bg}" stroke="${LUT.accent}" stroke-width="3" stroke-dasharray="14 6"/>
    <circle cx="268" cy="74" r="7" fill="${LUT.accent}"/>
    <rect x="26" y="134" width="308" height="18" rx="6" fill="${LUT.surface}" stroke="rgba(26,25,23,0.18)" stroke-width="1"/>
    <path d="M46 143h268" stroke="${LUT.ink}" stroke-width="1.5" stroke-dasharray="2 8" opacity="0.5"/>
    <rect x="${60 + (selected / 41) * 230}" y="137" width="4" height="12" rx="2" fill="${LUT.accent}"/>
    <circle cx="322" cy="30" r="4" fill="${LUT.alert}"/>
  </svg>`;
}

function nearMissCopy(s: Save) {
  const st = stationFor(s);
  const relaysLeft = Math.max(0, st.relay.length - s.mission);
  const ptsLeft = Math.max(0, st.target - s.score);
  if (relaysLeft === 1) return 'JUST 1 RELAY SHORT';
  if (relaysLeft > 1) return `${relaysLeft} RELAYS REMAINING`;
  if (ptsLeft > 0) return `JUST ${ptsLeft} PTS TO TARGET`;
  return 'SIGNAL INTERRUPTED';
}

function familyStatusText(st = stationFor(save)) {
  if (st.family === 'gates') return `GATES ${save.gate}/2`;
  if (st.family === 'echo') return `ECHO ${save.echo ? Math.ceil(save.echo / 60) + 's' : 'WAIT'}`;
  if (st.family === 'storm') return `STORM ${save.combo ? '2X' : 'ARM'}`;
  if (st.family === 'choice') return `BAND ${(save.branch ?? 'FORK').toUpperCase()}`;
  if (st.family === 'multiball') return `CARRIERS ${save.carrierHits.length}/2`;
  return `TARGET ${st.target}`;
}

function render() {
  cancelAnimationFrame(raf);
  app.className = save.settings.reducedMotion ? 'quiet' : '';
  const st = screen === 'menu' ? stations[selected] : stationFor(save);

  if (screen === 'menu') {
    sound.stop();
    const bestScore = save.best[selected] || 0;
    const dailyBest = Object.values(save.daily).length ? Math.max(...Object.values(save.daily)) : 0;
    app.innerHTML = `<main class="cover">
      <div class="chassis-head">
        <p class="micro">BRAUN T21 · SIGNAL PINBALL</p>
        <span class="led-pill"><i class="led-dot"></i>${save.unlocked + 1}/42</span>
      </div>
      <div>
        <h1>RICOCHET<span>RADIO</span></h1>
      </div>
      <div class="radio-chassis">${radioArt()}</div>
      <div class="dial">
        <button data-action="prev" aria-label="Previous station">‹</button>
        <p>
          <b>${st.title} · ${freqFor(selected)} MHz</b>
          <small>${st.family.toUpperCase()} BAND · TARGET ${st.target}${bestScore ? ` · BEST ${bestScore}` : ''}</small>
        </p>
        <button data-action="next" aria-label="Next station">›</button>
      </div>
      <div class="tuner-scale"><span>88</span><span>92</span><span>96</span><span>100</span><span>104</span><span>108 MHz</span></div>
      <p class="mission">${st.note}</p>
      <div class="cta-stack">
        <button data-testid="new-game" class="primary">Tune Station</button>
        ${save.active ? '<button data-testid="continue" class="secondary-cta">Continue Signal</button>' : ''}
        <div class="mode">
          <button data-action="daily">DAILY SIGNAL</button>
          <button data-action="endless">OPEN CHANNEL</button>
        </div>
        <nav>
          <button data-testid="settings">Settings</button>
          <button data-testid="credits">Station Notes</button>
        </nav>
      </div>
      <div class="stats-foot">
        <span>TUNED ${save.tuned}</span>
        <span>CIRCUITS ${save.circuits.length}/4</span>
        <span>DAILY ${dailyBest}</span>
      </div>
    </main>`;
  } else if (screen === 'settings') {
    app.innerHTML = `<main class="page">
      <p class="micro">ENGINEER'S PANEL</p>
      <h2>Receiver<br>Settings</h2>
      <div class="panel-card">
        ${(['music', 'sfx', 'reducedMotion'] as const)
          .map(
            (k) =>
              `<label>${k === 'music' ? 'Broadcast tone' : k === 'sfx' ? 'Cabinet mechanics' : 'Reduced motion'}<input data-testid="${k}" type="checkbox" ${save.settings[k] ? 'checked' : ''}></label>`,
          )
          .join('')}
      </div>
      <button data-testid="back" class="primary">Return to Radio</button>
    </main>`;
  } else if (screen === 'credits') {
    app.innerHTML = `<main class="page">
      <p class="micro">STATION NOTES · T21</p>
      <h2>Signals are<br>made, not found.</h2>
      <p>Forty-two broadcast stations across six signal bands: ordered relays, dual gates, moving storm lenses, timed echoes, frequency forks, and dual-carrier multiball.</p>
      <p>Earned hardware circuits (${save.circuits.length ? save.circuits.join(', ') : 'none fitted yet — tune 4 stations'}): Vector Coil (+32% flipper force), Amber Limiter (+15% launch), Echo Valve (20s echo), Storm Lens (4s 2x window).</p>
      <button data-testid="back" class="primary">Return to Radio</button>
    </main>`;
  } else {
    const mult = Math.max(1, save.streak);
    const needlePct = ((st.id / 41) * 88 + 6).toFixed(1);
    const livesPips = Array.from({ length: 3 }, (_, i) => `<span class="pip ${i >= save.lives ? 'used' : ''}"></span>`).join('');
    app.innerHTML = `<main class="game" data-testid="game-board">
      <header>
        <button data-testid="pause" aria-label="Pause">Ⅱ</button>
        <div class="tuner-readout">
          <div class="tuner-top">
            <span class="tuner-title">${st.title} · ${st.family.toUpperCase()}</span>
            <span class="tuner-freq">${freqFor(st.id)} MHz</span>
          </div>
          <div class="tuner-ticks"><div class="tuner-needle" style="left:${needlePct}%"></div></div>
        </div>
        <div class="score-box">
          <b id="score">${save.score}</b>
          <small id="mult" class="${mult > 1 ? 'hot' : ''}">${mult}X · ${save.score >= st.target ? 'LOCK' : st.target}</small>
        </div>
      </header>
      <div class="strip">
        <div class="relay-leds">
          ${st.relay
            .map((r, i) => {
              const cls = i < save.mission ? 'live' : i === save.mission ? 'next' : '';
              return `<i class="${cls}">${r + 1}</i>`;
            })
            .join('')}
        </div>
        <b id="family-status">${familyStatusText(st)}</b>
        <div class="lives-pips" aria-label="${save.lives} carriers left">${livesPips}</div>
      </div>
      <div class="playfield-well">
        <canvas id="table" width="720" height="1140" aria-label="Signal-routing pinball table"></canvas>
      </div>
      <div class="flippers">
        <button data-action="flip-left" aria-label="Left flipper">LEFT<small>FLIP</small></button>
        <button data-action="plunger" aria-label="Launch carrier">LAUNCH<div class="power-bar"><div class="power-fill" id="power-fill"></div></div></button>
        <button data-action="flip-right" aria-label="Right flipper">RIGHT<small>FLIP</small></button>
      </div>
      ${
        paused || save.ended
          ? `<section class="overlay" role="dialog">
              <p class="micro ${save.ended === 'won' ? 'won-tag' : ''}">${
                save.ended === 'won'
                  ? 'BROADCAST RECEIVED'
                  : save.ended === 'lost'
                    ? 'CARRIER LOST'
                    : 'AIR HELD'
              }</p>
              <h2>${
                save.ended === 'won'
                  ? 'Signal carried.'
                  : save.ended === 'lost'
                    ? 'Static takes it.'
                    : 'Dial paused.'
              }</h2>
              ${
                save.ended === 'lost'
                  ? `<p class="near-miss">${nearMissCopy(save)}</p>`
                  : save.ended === 'won'
                    ? `<p class="near-miss won-tag">+${save.lives * 150} CARRIER RESERVE BONUS</p>`
                    : ''
              }
              <div class="overlay-stats">
                <div class="stat-cell"><small>SCORE</small><b>${save.score}</b></div>
                <div class="stat-cell"><small>TARGET</small><b>${st.target}</b></div>
              </div>
              <button data-testid="resume" class="primary">${
                save.ended === 'won'
                  ? save.mode === 'endless'
                    ? 'Next Transmission'
                    : save.mode === 'daily'
                      ? 'Retry Daily'
                      : save.station === 41
                        ? 'Encore Station'
                        : 'Next Station'
                  : save.ended === 'lost'
                    ? 'Retune Station'
                    : 'Resume'
              }</button>
              <button data-testid="restart">Restart</button>
              <button data-testid="back">Station Board</button>
            </section>`
          : ''
      }
    </main>`;

    draw();
    if (!paused && !save.ended) {
      sound.resume();
      run();
    } else {
      sound.stop();
    }
  }
  bind();
  window.scrollTo(0, 0);
}

function draw() {
  const c = document.querySelector<HTMLCanvasElement>('#table');
  if (!c) return;
  const x = c.getContext('2d')!,
    s = 2,
    st = stationFor(save),
    pulse = 0.5 + 0.5 * Math.sin(performance.now() / 220);

  x.save();
  x.scale(s, s);
  x.clearRect(0, 0, 360, 570);

  // Recessed warm ABS playfield
  x.fillStyle = LUT.bg;
  x.fillRect(0, 0, 360, 570);

  // Braun speaker-grille dot matrix in center-top
  x.fillStyle = 'rgba(26, 25, 23, 0.1)';
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 11; col++) {
      x.beginPath();
      x.arc(90 + col * 18, 175 + row * 18, 2, 0, Math.PI * 2);
      x.fill();
    }
  }

  // Concentric tuning arcs
  x.strokeStyle = 'rgba(26, 25, 23, 0.12)';
  x.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    x.beginPath();
    x.arc(180, 310, 70 + i * 26, Math.PI * 0.15, Math.PI * 0.85);
    x.stroke();
  }

  // Subtle station frequency watermark
  x.fillStyle = 'rgba(26, 25, 23, 0.18)';
  x.font = '800 22px "Helvetica Neue", system-ui, sans-serif';
  x.textAlign = 'center';
  x.fillText(`CH ${String(st.id + 1).padStart(2, '0')}`, 180, 344);
  x.font = '700 10px ui-monospace, monospace';
  x.fillText(`${freqFor(st.id)} MHz · ${st.family.toUpperCase()}`, 180, 360);

  // Outer cabinet frame seam
  x.strokeStyle = LUT.ink;
  x.lineWidth = 4;
  x.beginPath();
  x.moveTo(140, 558);
  x.lineTo(10, 558);
  x.lineTo(10, 10);
  x.lineTo(350, 10);
  x.lineTo(350, 558);
  x.lineTo(220, 558);
  x.stroke();

  // Drain indicator
  x.fillStyle = LUT.accent;
  x.font = '700 9px ui-monospace, monospace';
  x.fillText('DRAIN ↓', 180, 564);
  x.textAlign = 'left';

  // Top Braun orange acoustic bar
  x.fillStyle = LUT.accent;
  x.fillRect(20, 18, 320, 14);
  x.fillStyle = LUT.ink;
  x.fillRect(164, 36, 32, 10);

  // Motion trails
  if (!save.settings.reducedMotion) {
    for (const [i, b] of table.balls.entries()) {
      const path = (trails[i] ??= []);
      if (
        !paused &&
        (!path.length || path.at(-1)!.x !== b.position.x || path.at(-1)!.y !== b.position.y)
      )
        path.push({ x: b.position.x, y: b.position.y });
      if (path.length > 26) path.shift();
      for (let n = 1; n < path.length; n++) {
        x.strokeStyle = i ? LUT.alert : LUT.accent;
        x.globalAlpha = (n / path.length) * 0.45;
        x.lineWidth = 2.5;
        x.beginPath();
        x.moveTo(path[n - 1].x, path[n - 1].y);
        x.lineTo(path[n].x, path[n].y);
        x.stroke();
      }
      trails[i] = path;
    }
    x.globalAlpha = 1;
  }

  // Static walls & bumpers
  for (const body of table.world.bodies.filter(
    (b) => b.isStatic && !b.isSensor && b.collisionFilter.mask !== 0,
  )) {
    x.beginPath();
    body.vertices.forEach((v, i) => (i ? x.lineTo(v.x, v.y) : x.moveTo(v.x, v.y)));
    x.closePath();
    x.fillStyle = table.gates.includes(body) ? LUT.accent : LUT.ink;
    x.fill();
    x.strokeStyle = LUT.surface;
    x.lineWidth = 1;
    x.stroke();
  }

  // Relays with pulsing diegetic target highlight on the next ordered relay
  table.relays.forEach((r) => {
    const id = Number(r.label.slice(6));
    const isNext = id === st.relay[save.mission];
    const isDone = save.relay.includes(id);

    if (isNext) {
      x.strokeStyle = LUT.accent;
      x.globalAlpha = 0.28 + pulse * 0.45;
      x.lineWidth = 3;
      x.beginPath();
      x.arc(r.position.x, r.position.y, 24 + pulse * 5, 0, Math.PI * 2);
      x.stroke();
      x.globalAlpha = 1;
    }

    x.strokeStyle = isDone ? LUT.alert : isNext ? LUT.accent : 'rgba(26, 25, 23, 0.25)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(r.position.x, r.position.y, 22, 0, Math.PI * 2);
    x.stroke();

    x.beginPath();
    x.arc(r.position.x, r.position.y, 15, 0, Math.PI * 2);
    x.fillStyle = isNext ? LUT.accent : isDone ? LUT.alert : LUT.surface;
    x.fill();
    x.strokeStyle = LUT.ink;
    x.lineWidth = 1.5;
    x.stroke();

    x.fillStyle = isNext || isDone ? LUT.bg : LUT.ink;
    x.font = '800 13px "Helvetica Neue", system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(String(id + 1), r.position.x, r.position.y + 1);
  });

  // Closed gates
  table.gates.forEach((g, i) => {
    if (!save.gateKeys.includes(i)) {
      x.fillStyle = LUT.accent;
      x.fillRect(g.position.x - 5, g.position.y - 55, 10, 110);
    }
  });

  // Special sensors (gates, storm, choice)
  for (const p of table.sensors.filter((q) => !q.label.startsWith('relay:'))) {
    x.beginPath();
    x.arc(p.position.x, p.position.y, 18, 0, Math.PI * 2);
    x.fillStyle =
      p.label === 'amber'
        ? LUT.accent
        : p.label === 'teal'
          ? LUT.alert
          : p.label === 'storm'
            ? LUT.accent
            : LUT.surface;
    x.fill();
    x.strokeStyle = LUT.ink;
    x.lineWidth = 1.5;
    x.stroke();

    x.fillStyle = p.label === 'amber' || p.label === 'teal' || p.label === 'storm' ? LUT.bg : LUT.ink;
    x.font = '700 8px ui-monospace, monospace';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(p.label.replace('gate:', 'KEY ').toUpperCase(), p.position.x, p.position.y);
  }
  x.textAlign = 'left';
  x.textBaseline = 'alphabetic';

  // Live aim trajectory preview when dragging
  if (aimDrag) {
    const ball = table.balls.find((b) => b.position.y > 420) ?? table.balls[0];
    if (ball) {
      const v = table.getLaunch();
      x.fillStyle = LUT.accent;
      let px = ball.position.x,
        py = ball.position.y,
        vx = v.x,
        vy = v.y;
      for (let step = 0; step < 18; step++) {
        px += vx * 2.2;
        py += vy * 2.2;
        vy += 0.35;
        if (px < 22 || px > 338) vx = -vx;
        x.globalAlpha = 1 - step / 20;
        x.beginPath();
        x.arc(px, py, 3, 0, Math.PI * 2);
        x.fill();
      }
      x.globalAlpha = 1;
    }
  }

  // Zero-Text Frame-1 Onboarding: Ghost-hand drag-up cue before first interaction
  if (!hasInteracted && !save.ended) {
    const waitingBall = table.balls.find((b) => b.position.y > 420);
    if (waitingBall) {
      x.strokeStyle = LUT.accent;
      x.lineWidth = 2;
      x.globalAlpha = 0.35 + pulse * 0.5;
      x.beginPath();
      x.arc(waitingBall.position.x, waitingBall.position.y, 16 + pulse * 6, 0, Math.PI * 2);
      x.stroke();

      // Animated upward drag chevron + ghost ring in lower-center launch zone
      const gy = 475 - pulse * 36;
      x.strokeStyle = LUT.ink;
      x.lineWidth = 2.5;
      x.setLineDash([4, 4]);
      x.beginPath();
      x.moveTo(180, 500);
      x.lineTo(180, 425);
      x.stroke();
      x.setLineDash([]);

      x.fillStyle = LUT.accent;
      x.beginPath();
      x.arc(180, gy, 11, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = LUT.bg;
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(175, gy + 2);
      x.lineTo(180, gy - 4);
      x.lineTo(185, gy + 2);
      x.stroke();
      x.globalAlpha = 1;
    }
  }

  // Carrier balls
  for (const [i, b] of table.balls.entries()) {
    x.beginPath();
    x.arc(b.position.x, b.position.y, 10, 0, Math.PI * 2);
    x.fillStyle = i ? LUT.alert : LUT.ink;
    x.fill();
    x.strokeStyle = LUT.accent;
    x.lineWidth = 2;
    x.stroke();
    x.beginPath();
    x.arc(b.position.x - 3, b.position.y - 3, 2.5, 0, Math.PI * 2);
    x.fillStyle = LUT.bg;
    x.fill();
  }

  // Animated mechanical Braun flippers
  const lAngle = leftFlipTimer > 0 ? -0.45 : 0.48;
  const rAngle = rightFlipTimer > 0 ? 0.45 : -0.48;
  const drawFlipper = (px: number, py: number, len: number, angle: number, active: boolean) => {
    const ex = px + Math.cos(angle) * len;
    const ey = py + Math.sin(angle) * len;
    x.strokeStyle = active ? LUT.accent : LUT.ink;
    x.lineCap = 'round';
    x.lineWidth = 10;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(ex, ey);
    x.stroke();
    x.fillStyle = LUT.bg;
    x.beginPath();
    x.arc(px, py, 3, 0, Math.PI * 2);
    x.fill();
  };
  drawFlipper(48, 495, 102, lAngle, leftFlipTimer > 0);
  drawFlipper(312, 495, -102, rAngle, rightFlipTimer > 0);
  x.lineCap = 'butt';

  // Floating score/combo callouts
  for (const ft of callouts) {
    x.globalAlpha = Math.max(0, ft.life / 45);
    x.fillStyle = ft.color;
    x.font = '800 13px ui-monospace, monospace';
    x.textAlign = 'center';
    x.fillText(ft.text, ft.x, ft.y);
  }
  x.globalAlpha = 1;
  x.textAlign = 'left';

  x.restore();
}

function tick(t: number) {
  if (paused || screen !== 'play' || save.ended) return;
  const d = Math.min(50, t - last);
  last = t;
  accumulated += d;

  if (leftFlipTimer > 0) leftFlipTimer--;
  if (rightFlipTimer > 0) rightFlipTimer--;
  callouts.forEach((c) => {
    c.y -= 0.7;
    c.life--;
  });
  callouts = callouts.filter((c) => c.life > 0);

  while (accumulated >= 1000 / 60 && !save.ended) {
    const prevMission = save.mission;
    const prevScore = save.score;
    const { events, drainedCount } = table.stepPhysics();
    const dayKey = new Date().toISOString().slice(0, 10);
    host.dispatch({
      type: 'STEP_OBSERVATION',
      payload: {
        events,
        drainedCount,
        physics: table.snapshot(),
        dayKey,
      },
    });
    save = host.getState().entities;
    table.save = save;
    table.sync();
    accumulated -= 1000 / 60;
    for (const e of events) {
      if (e.type === 'relay') {
        sound.chime(save.mission + save.streak);
        const gained = save.score - prevScore;
        const b = table.balls[e.carrier] ?? table.balls[0];
        if (b && gained > 0) {
          callouts.push({
            x: b.position.x,
            y: b.position.y - 16,
            text: save.mission > prevMission && save.cleanChain >= 2 ? `PURE +${gained}` : `+${gained}`,
            color: save.mission > prevMission ? LUT.alert : LUT.accent,
            life: 45,
          });
        }
      } else {
        sound.tone(e.type === 'storm' ? 520 : 340, 0.08);
      }
    }
  }

  if (save.ended) {
    sound.fanfare(save.ended === 'won');
    persist();
    render();
    return;
  }

  draw();
  const st = stationFor(save);
  const mult = Math.max(1, save.streak);
  const scoreEl = document.querySelector('#score');
  const multEl = document.querySelector('#mult');
  if (scoreEl) scoreEl.textContent = String(save.score);
  if (multEl) {
    multEl.textContent = `${mult}X · ${save.score >= st.target ? 'LOCK' : st.target}`;
    multEl.className = mult > 1 ? 'hot' : '';
  }
  const famEl = document.querySelector('#family-status');
  if (famEl) famEl.textContent = familyStatusText(st);

  document.querySelectorAll('.strip i').forEach((el, i) => {
    el.classList.toggle('live', i < save.mission);
    el.classList.toggle('next', i === save.mission);
  });
  document.querySelectorAll('.lives-pips .pip').forEach((el, i) => {
    el.classList.toggle('used', i >= save.lives);
  });

  raf = requestAnimationFrame(tick);
}

function run() {
  last = performance.now();
  accumulated = 0;
  raf = requestAnimationFrame(tick);
}

function bind() {
  app.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    const a = b.dataset.testid ?? b.dataset.action;
    if (a === 'flip-left' || a === 'flip-right') {
      b.onpointerdown = (e) => {
        e.preventDefault();
        hasInteracted = true;
        sound.unlock();
        b.classList.add('pressed');
        table.flip(a === 'flip-left');
        if (a === 'flip-left') leftFlipTimer = 10;
        else rightFlipTimer = 10;
        sound.click(a === 'flip-left' ? 190 : 220);
      };
      b.onpointerup = b.onpointercancel = b.onpointerleave = () => b.classList.remove('pressed');
    }
    b.onclick = () => {
      sound.unlock();
      if (a === 'new-game') begin(selected, 'campaign');
      else if (a === 'continue') {
        screen = 'play';
        paused = false;
        render();
      } else if (a === 'daily') {
        const day = new Date().toISOString().slice(0, 10);
        begin(pickDailyStation(day), 'daily');
      } else if (a === 'endless') begin(selected, 'endless');
      else if (a === 'prev' || a === 'next') {
        selected = Math.max(0, Math.min(save.unlocked, selected + (a === 'next' ? 1 : -1)));
        sound.click(260);
        render();
      } else if (a === 'settings' || a === 'credits') {
        screen = a;
        render();
      } else if (a === 'back') {
        paused = false;
        screen = 'menu';
        selected = save.station;
        persist();
        render();
      } else if (a === 'pause') {
        paused = true;
        persist();
        render();
      } else if (a === 'resume') {
        if (save.ended) {
          begin(
            save.ended === 'won'
              ? save.mode === 'endless'
                ? (save.station + 1) % 42
                : save.mode === 'daily'
                  ? save.station
                  : Math.min(41, save.station + 1)
              : save.station,
            save.mode,
          );
        } else {
          paused = false;
          render();
        }
      } else if (a === 'restart') begin(save.station, save.mode);
      else if (a === 'flip-left' || a === 'flip-right') {
        if (!hasInteracted) hasInteracted = true;
        table.flip(a === 'flip-left');
        if (a === 'flip-left') leftFlipTimer = 10;
        else rightFlipTimer = 10;
      } else if (a === 'plunger') {
        hasInteracted = true;
        table.plunger();
        sound.tone(360, 0.08);
      }
    };
  });

  app.querySelectorAll<HTMLInputElement>('input').forEach(
    (i) =>
      (i.onchange = () => {
        const nextSettings = {
          ...save.settings,
          [i.dataset.testid as keyof Save['settings']]: i.checked,
        };
        host.dispatch({ type: 'SET_SETTINGS', payload: { settings: nextSettings } });
        save = host.getState().entities;
        table.save = save;
        sound.settings = save.settings;
        persist();
      }),
  );

  const c = document.querySelector<HTMLCanvasElement>('#table');
  let launchStart: { x: number; y: number } | undefined;
  c?.addEventListener('pointerdown', (e) => {
    if (paused || save.ended) return;
    hasInteracted = true;
    sound.unlock();
    c.setPointerCapture(e.pointerId);
    const p = e.offsetX / (c.clientWidth / 360);
    if (p < 110) {
      table.flip(true);
      leftFlipTimer = 10;
      sound.click(190);
    } else if (p > 250) {
      table.flip(false);
      rightFlipTimer = 10;
      sound.click(220);
    } else {
      launchStart = { x: p, y: e.offsetY / (c.clientHeight / 570) };
      aimDrag = { dx: 0, dy: -120 };
      table.aimLaunch(0, -120);
    }
  });
  c?.addEventListener('pointermove', (e) => {
    if (!launchStart || paused || save.ended) return;
    const dx = e.offsetX / (c.clientWidth / 360) - launchStart.x;
    const dy = e.offsetY / (c.clientHeight / 570) - launchStart.y;
    aimDrag = { dx, dy };
    table.aimLaunch(dx, dy);
    const fill = document.querySelector<HTMLDivElement>('#power-fill');
    if (fill) {
      const pct = Math.min(100, Math.max(20, Math.round((Math.abs(dy) / 216) * 100)));
      fill.style.width = `${pct}%`;
    }
  });
  c?.addEventListener('pointercancel', () => {
    launchStart = undefined;
    aimDrag = null;
  });
  c?.addEventListener('pointerup', (e) => {
    if (!launchStart || paused || save.ended) return;
    table.aimLaunch(
      e.offsetX / (c.clientWidth / 360) - launchStart.x,
      e.offsetY / (c.clientHeight / 570) - launchStart.y,
    );
    table.plunger();
    launchStart = undefined;
    aimDrag = null;
    sound.tone(360, 0.08);
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'play' && !save.ended) {
    paused = true;
    persist();
    render();
  }
});

(window as unknown as { __radio: { state: () => Save } }).__radio = {
  state: () => ({ ...structuredClone(save), physics: table.snapshot() }),
};

window.addEventListener('pagehide', () => {
  persist();
  sound.stop();
  cancelAnimationFrame(raf);
});

registerPWA();
render();
