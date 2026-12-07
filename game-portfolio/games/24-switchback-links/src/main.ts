import './style.css';
import {
  HOLES,
  TECHNIQUES,
  TECH_COST,
  gatePos,
  terrainAt,
  maxStrokes,
  previewPath,
  distanceToCup,
  scoreLabel,
  type Ball,
  type Technique,
} from './rules';
import {
  freshSession,
  validSession,
  type SessionSave,
  type Mode,
} from './session';
import { createSwitchbackHost } from './sim/kernel';
import { readStored, writeStored, registerPWA, Sound, defaultAudio } from './platform';

const KEY = 'switchback-links-save';
const KERNEL_KEY = 'switchback-links-kernel';
const app = document.querySelector<HTMLDivElement>('#app')!;

function initHost() {
  const initialSave = readStored<SessionSave>(
    KEY,
    () => ({ ...freshSession(), reduced: defaultAudio().reducedMotion }),
    validSession,
  );
  const host = createSwitchbackHost();
  try {
    const rawKernel = localStorage.getItem(KERNEL_KEY);
    if (rawKernel) {
      const loaded = host.load(rawKernel);
      if (
        validSession(loaded.entities.save) &&
        JSON.stringify(loaded.entities.save) === JSON.stringify(initialSave)
      ) {
        return host;
      }
    }
  } catch {
    // Fall back to hydrating from the validated SessionSave.
  }
  host.dispatch({ type: 'HYDRATE_SAVE', payload: { save: initialSave } });
  return host;
}

const host = initHost();
let save: SessionSave = host.getState().entities.save;

let view = 'home';
let mode: Mode = 'career';
let hole = 0;
let dailyIndex = 0;
let day = '';
let dailyTotal = 0;
let runAlt = false;
let runBag: Technique[] = ['draw', 'punch', 'bank'];
let tech: Technique = 'draw';
let ball: Ball | undefined;
let paused = false;
let busted = false;
let clock = 0;
let idleClock = 0;
let raf = 0;
let lastFrame = 0;
let accumulator = 0;
let onboardingDismissed = false;
let drag: { x: number; y: number; endX: number; endY: number } | undefined;

const sound = new Sound(
  { music: save.music, sfx: save.audio, reducedMotion: save.reduced },
  [130.81, 164.81, 196, 261.63],
  'triangle',
);

const utc = () => new Date().toISOString().slice(0, 10);
const current = () => HOLES[hole];

const clubTag: Record<Technique, string> = {
  draw: 'CURVE · LONG',
  punch: 'SHORT · GRIP',
  bank: 'RAIL BOUNCE',
  skip: '1× WATER',
  brake: 'HIGH CHECK',
  windcut: 'LOW WIND',
};

const descriptions: Record<Technique, string> = {
  draw: 'Gentle right curve; full rolling range.',
  punch: 'Low, short flight. Stops quickly on landing.',
  bank: 'Preserves more speed when bouncing off the side rails.',
  skip: 'Crosses one continuous water band per shot.',
  brake: 'Strong braking for a precise short approach.',
  windcut: 'Resists crosswinds across the wind fields.',
};

function syncFromHost() {
  const entities = host.getState().entities;
  save = entities.save;
  busted = entities.busted;
  const active = entities.active;
  if (active) {
    mode = active.mode;
    hole = active.hole;
    day = active.daily;
    dailyIndex = active.dailyIndex;
    dailyTotal = active.dailyTotal;
    runAlt = active.alt;
    runBag = [...active.bag] as Technique[];
    tech = active.tech as Technique;
    ball = active.ball ? ({ ...active.ball } as Ball) : undefined;
    clock = active.clock;
  } else {
    ball = undefined;
    clock = 0;
  }
}

function persist() {
  syncFromHost();
  writeStored(KEY, save);
  try {
    localStorage.setItem(KERNEL_KEY, host.save());
  } catch {
    // Ignore quota errors on optional kernel checkpoint.
  }
}

function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
}

function begin(m: Mode, h = 0) {
  host.dispatch({
    type: 'START_RUN',
    payload: { mode: m, hole: h, day: utc(), startedAt: Date.now() },
  });
  syncFromHost();
  idleClock = 0;
  paused = false;
  onboardingDismissed = h > 0 || save.stats.shots > 0;
  view = 'play';
  persist();
  render();
}

function resumeSaved() {
  const active = save.active;
  if (!active) return;
  syncFromHost();
  idleClock = 0;
  paused = false;
  onboardingDismissed = (ball?.strokes ?? 0) > 0 || save.stats.shots > 0;
  view = 'play';
  render();
}

function coverArt() {
  return `<svg class="landscape" viewBox="0 0 360 176" aria-hidden="true">
    <rect width="360" height="176" fill="#e6e2d3"/>
    <path d="M0 108 Q90 74 180 96 T360 88 V176 H0 Z" fill="#2d7a47" opacity="0.22"/>
    <path d="M0 124 Q95 96 190 118 T360 110 V176 H0 Z" fill="#2d7a47"/>
    <ellipse cx="268" cy="128" rx="46" ry="14" fill="#f7f5ee" opacity="0.22"/>
    <ellipse cx="145" cy="146" rx="34" ry="10" fill="#e6e2d3" stroke="#183024" stroke-width="1"/>
    <path d="M58 148 C108 86 184 96 266 124" fill="none" stroke="#f7f5ee" stroke-width="2.5" stroke-dasharray="5 5"/>
    <circle cx="58" cy="148" r="6" fill="#f7f5ee" stroke="#183024" stroke-width="2"/>
    <ellipse cx="268" cy="126" rx="9" ry="4.5" fill="#183024"/>
    <line x1="268" y1="126" x2="268" y2="54" stroke="#183024" stroke-width="2.5"/>
    <path d="M268 54 L306 67 L268 80 Z" fill="#d44d27" stroke="#183024" stroke-width="1.5"/>
    <line x1="16" y1="16" x2="344" y2="16" stroke="#183024" stroke-opacity="0.2" stroke-width="1"/>
    <text x="16" y="32" font-family="ui-monospace, monospace" font-size="10" font-weight="700" fill="#183024" letter-spacing="1.5">AUGUSTA SCORECARD · 48 HOLES</text>
  </svg>`;
}

const homeButton = '<button data-a="home">← CLUBHOUSE</button>';

function card(body: string) {
  app.innerHTML = `<main class="paper">${body}</main>`;
  bind();
  window.scrollTo(0, 0);
}

function windText(w: number) {
  if (Math.abs(w) < 0.005) return 'CALM';
  const dir = w > 0 ? '→' : '←';
  const spd = Math.round(Math.abs(w) * 100);
  return `${dir} ${spd}`;
}

function render() {
  stop();
  drag = undefined;
  app.className = save.reduced ? 'quiet' : '';
  if (view !== 'play' || paused) sound.stop();

  if (view === 'home') {
    const streak = save.streak ?? 0;
    return card(
      `<section class="cover">
        <div class="cover-mast">
          <p class="kicker">THE POCKET GOLF SOCIETY</p>
          <h1>SWITCHBACK<span>LINKS</span></h1>
        </div>
        ${coverArt()}
        <div class="cover-ledger">
          <div><small>MEDALS</small><b>${save.medals.length}/48</b></div>
          <div><small>TOKENS</small><b>${save.coins}</b></div>
          <div><small>STREAK</small><b>${streak > 0 ? `×${streak}` : '—'}</b></div>
        </div>
        <button data-a="new" class="primary">START COURSE</button>
        ${save.active ? `<button data-a="continue">CONTINUE ROUND<small>${save.active.mode === 'daily' ? 'DAILY · ' + save.active.daily : 'HOLE ' + (save.active.hole + 1)}</small></button>` : ''}
        <button data-a="daily">UTC DAILY · SIX HOLES</button>
        <nav>
          <button data-a="map">COURSE MAP</button>
          <button data-a="bag">CLUB BAG</button>
          <button data-a="stats">SCORECARD</button>
          <button data-a="settings">SETTINGS</button>
          <button data-a="credits">CLUBHOUSE NOTES</button>
        </nav>
      </section>`,
    );
  }

  if (view === 'map') {
    return card(
      `${homeButton}<p class="kicker">SIX LANDSCAPES · FORTY-EIGHT LINES</p><h2>COURSE MAP</h2><p>${save.alt ? 'Alternate' : 'Standard'} tees · best stroke counts below.</p><div class="map">${HOLES.map((h, i) => {
        const sc = (save.alt ? save.altScores : save.scores)[i];
        return `<button data-hole="${i}" class="${sc ? 'cleared' : ''}" ${save.holes.includes(i) ? '' : 'disabled'}><b>${i + 1}</b><small>${h.terrain}</small><i>${sc || '—'}</i></button>`;
      }).join('')}</div>`,
    );
  }

  if (view === 'bag') {
    return card(
      `${homeButton}<p class="kicker">MAKE EACH CLUB COUNT</p><h2>THREE-CLUB BAG <em>${save.coins} tokens</em></h2><p>Choose a slot, then fit an owned club. Your active round keeps its starting bag.</p><div class="slots">${save.bag.map((t, i) => `<button data-slot="${i}" class="${save.equipped === i ? 'on' : ''}">${i + 1} · ${t.toUpperCase()}</button>`).join('')}</div><div class="gear">${TECHNIQUES.map((t) => `<article><h3>${t.toUpperCase()}</h3><p>${descriptions[t]}</p><button ${save.unlocked.includes(t) ? `data-fit="${t}"` : `data-buy="${t}" ${save.coins < TECH_COST[t] ? 'disabled' : ''}`}>${save.unlocked.includes(t) ? (save.bag[save.equipped] === t ? 'FITTED' : save.bag.includes(t) ? 'IN ANOTHER SLOT' : 'FIT THIS SLOT') : `BUY · ${TECH_COST[t]} TOKENS`}</button></article>`).join('')}</div><p>Earn 1/2/3 tokens for clay/silver/gold, plus +1 token on Par streaks (×2+).</p>`,
    );
  }

  if (view === 'stats') {
    return card(
      `${homeButton}<p class="kicker">ONE BETTER THAN LAST TIME</p><h2>SCORECARD</h2><p>${save.stats.wins} cups · ${save.stats.shots} shots · ${save.medals.length}/48 medals · Best streak ×${save.bestStreak ?? 0}</p><p>Daily best: ${save.dailyBest[utc()] ?? '—'} strokes (${utc()})</p><button data-a="alt">ALTERNATE TEE · ${save.alt ? 'ON' : 'OFF'}</button><div class="map score">${HOLES.map((h, i) => `<span><b>${i + 1}</b><i>${(save.alt ? save.altScores : save.scores)[i] || '—'}</i><small>PAR ${h.par}</small></span>`).join('')}</div>`,
    );
  }

  if (view === 'settings') {
    return card(
      `${homeButton}<p class="kicker">YOUR CLUBHOUSE</p><h2>FIELD NOTES</h2><div class="settings">${[
        ['audio', 'Effects'],
        ['music', 'Course tones'],
        ['reduced', 'Reduced motion'],
      ]
        .map(
          ([k, n]) =>
            `<button data-toggle="${k}" aria-pressed="${save[k as 'audio' | 'music' | 'reduced']}">${n} · ${save[k as 'audio' | 'music' | 'reduced'] ? 'ON' : 'OFF'}</button>`,
        )
        .join('')}</div><p>Hidden windows pause the round and suspend audio. Your saved ball keeps its exact lie and motion.</p>`,
    );
  }

  if (view === 'credits') {
    return card(
      `${homeButton}<p class="kicker">SMALL WORLDS · 24</p><h2>SWITCHBACK LINKS</h2>${coverArt()}<p>Original course geometry, vector landscape, canvas materials and triangle-wave score. Forty-eight holes, six terrain families, alternate tees, six club techniques and a six-hole UTC daily.</p>`,
    );
  }

  if (view === 'career-result') {
    return card(
      `${homeButton}<p class="kicker">FORTY-EIGHT HOLES COMPLETE</p><h2>THE LONG WAY HOME.</h2>${coverArt()}<p>You completed all six landscapes. Improve your medals, refit your bag, and try the alternate tees for another set of lines.</p><button data-a="stats" class="primary">SCORECARD</button><button data-a="map">CHOOSE A HOLE</button>`,
    );
  }

  if (view === 'daily-result') {
    return card(
      `${homeButton}<p class="kicker">${day} · SIX HOLES COMPLETE</p><h2>SCORECARD</h2><div class="result-number">${dailyTotal}<small>STROKES</small></div><p>Daily best: ${save.dailyBest[day]} strokes. Standard tees and the starter bag keep this daily comparable.</p><button data-a="daily" class="primary">PLAY TODAY AGAIN</button>`,
    );
  }

  const h = current();
  const label = mode === 'daily' ? `DAILY ${dailyIndex + 1}/6` : `HOLE ${hole + 1} / 48`;
  const limit = maxStrokes(h);
  const strokes = ball?.strokes ?? 0;
  const activeBall = ball ?? { x: runAlt ? h.alt.x : h.tee, y: runAlt ? h.alt.y : h.teeY };
  const currentLie = ball?.wet ? 'HAZARD' : terrainAt(activeBall, h).toUpperCase();
  const dist = distanceToCup(activeBall, h);
  const streak = save.streak ?? 0;
  const inMotion = !!ball && !ball.resting && !ball.holed && !ball.wet;
  const pips = Array.from({ length: limit }, (_, i) => {
    const cls = i < strokes ? (strokes >= limit - 1 ? 'pip warn' : 'pip used') : 'pip';
    return `<i class="${cls}"></i>`;
  }).join('');

  const statusText = ball?.holed
    ? scoreLabel(ball.strokes, h.par)
    : ball?.wet
      ? 'HAZARD · RETRY'
      : inMotion
        ? 'ROLLING'
        : `${dist} YD TO PIN`;

  const fourthButton = `<button data-a="retry" class="${ball?.wet ? 'alert' : ''}">RETRY<small>HOLE</small></button>`;

  let modal = '';
  if (paused) {
    modal = `<section class="sheet" role="dialog" aria-label="Round Paused">
      <p class="kicker">ROUND PAUSED</p>
      <h2>Hold the line.</h2>
      <p>Your exact ball lie, club selection, and stroke count are saved.</p>
      <button data-a="resume" class="primary">RESUME</button>
      <button data-a="retry">RESTART HOLE</button>
      <button data-toggle="audio">SFX · ${save.audio ? 'ON' : 'OFF'}</button>
      <button data-a="home">CLUBHOUSE</button>
    </section>`;
  } else if (busted && ball) {
    const nearMiss = dist <= 32 ? 'Just 1 stroke short.' : 'Over the stroke limit.';
    modal = `<section class="sheet" role="dialog" aria-label="Hole Failed">
      <p class="kicker">HOLE ${hole + 1} · CARDED +${ball.strokes - h.par}</p>
      <h2>${nearMiss}</h2>
      <div class="sheet-stats">
        <div><small>STROKES</small><b>${ball.strokes}/${limit}</b></div>
        <div><small>PAR</small><b>${h.par}</b></div>
        <div><small>TO PIN</small><b>${dist} YD</b></div>
      </div>
      <p>Resetting keeps your round flow intact. Try a tighter line or switch clubs.</p>
      <button data-a="retry" class="alert">RETRY HOLE</button>
      <button data-a="home">CLUBHOUSE</button>
    </section>`;
  } else if (ball?.holed) {
    const call = scoreLabel(ball.strokes, h.par);
    const nextStreak = ball.strokes <= h.par ? streak + 1 : 0;
    modal = `<section class="sheet success" role="dialog" aria-label="Hole Complete">
      <p class="kicker">HOLE ${hole + 1} · ${h.terrain.toUpperCase()}</p>
      <h2>${call}!</h2>
      <div class="sheet-stats">
        <div><small>STROKES</small><b>${ball.strokes}</b></div>
        <div><small>PAR</small><b>${h.par}</b></div>
        <div><small>STREAK</small><b>${nextStreak > 0 ? `×${nextStreak}` : '—'}</b></div>
      </div>
      <button data-a="bank" class="primary">${mode === 'daily' && dailyIndex === 5 ? 'FINISH DAILY' : 'NEXT HOLE'}</button>
      <button data-a="retry">REPLAY FOR BETTER</button>
    </section>`;
  }

  app.innerHTML = `<main class="play">
    <header class="topbar">
      <button class="icon-btn" data-a="pause" aria-label="Pause">Ⅱ</button>
      <div class="topbar-title">
        <b>${label}</b>
        <small>${h.terrain.toUpperCase()}${runAlt ? ' · ALT TEE' : ''}${mode === 'daily' ? ' · ' + day : ''}</small>
      </div>
      <button class="icon-btn" data-a="home" aria-label="Clubhouse">⌂</button>
    </header>
    <section class="scorecard-strip">
      <div class="sc-cell hud"><small>CARD</small><b>STROKES ${strokes}/${limit}</b><div class="pips" aria-hidden="true">${pips}</div></div>
      <div class="sc-cell"><small>PAR</small><b>${h.par}</b></div>
      <div class="sc-cell ${streak > 0 ? 'accent' : ''}"><small>STREAK</small><b>${streak > 0 ? `×${streak}` : '×1'}</b></div>
      <div class="sc-cell ${Math.abs(h.wind) >= 0.07 ? 'alert' : ''}"><small>WIND</small><b>${windText(h.wind)}</b></div>
    </section>
    <div class="stage-wrap">
      <canvas data-testid="course" width="640" height="860" aria-label="Golf course"></canvas>
    </div>
    <div class="dock">
      <div class="lie-bar">
        <span>LIE: <b>${currentLie}</b></span>
        <span class="status-tag ${ball?.wet ? 'warn' : ''}">${statusText}</span>
      </div>
      <div class="club-dock">
        ${runBag.map((t) => `<button data-tech="${t}" class="${tech === t ? 'on' : ''}" ${inMotion ? 'disabled' : ''}>${t.toUpperCase()}<small>${clubTag[t]}</small></button>`).join('')}
        ${fourthButton}
      </div>
    </div>
    ${modal}
  </main>`;

  bind();
  draw();
  if (!paused && !busted) {
    sound.resume();
    if (inMotion) loop();
    else if (!save.reduced && (!onboardingDismissed || h.gates.length > 0 || h.terrain === 'wind')) {
      idleAnimLoop();
    }
  }
}

function bank() {
  if (!ball?.holed) return;
  const result = host.dispatch({ type: 'BANK_HOLE', payload: {} });
  syncFromHost();
  const completed = result.snapshot.entities.lastCompleted;
  if (completed) {
    dailyTotal = completed.total;
    view = completed.mode === 'daily' ? 'daily-result' : 'career-result';
    persist();
    render();
    return;
  }
  persist();
  render();
}

function bind() {
  app.querySelectorAll<HTMLButtonElement>('button').forEach(
    (b) =>
      (b.onclick = () => {
        sound.unlock();
        sound.click();
        const a = b.dataset.a;
        if (a === 'new') {
          begin('career');
          return;
        } else if (a === 'practice' || a === 'skiplearn') {
          begin('career');
          return;
        } else if (a === 'continue') {
          resumeSaved();
          return;
        } else if (a === 'daily') {
          begin('daily');
          return;
        } else if (a === 'home') {
          persist();
          view = 'home';
        } else if (['map', 'bag', 'stats', 'settings', 'credits'].includes(a ?? '')) view = a!;
        else if (a === 'pause') {
          paused = true;
          persist();
        } else if (a === 'resume') {
          paused = false;
        } else if (a === 'retry') {
          host.dispatch({ type: 'RETRY_HOLE', payload: {} });
          paused = false;
          persist();
        } else if (a === 'bank') {
          bank();
          return;
        } else if (a === 'alt') {
          host.dispatch({ type: 'TOGGLE_ALT', payload: {} });
          persist();
        } else if (b.dataset.hole !== undefined) {
          const id = Number(b.dataset.hole);
          if (save.holes.includes(id)) begin('career', id);
          return;
        } else if (b.dataset.tech) {
          if (!ball || ball.resting) {
            host.dispatch({ type: 'SELECT_TECH', payload: { tech: b.dataset.tech as Technique } });
            persist();
          }
        } else if (b.dataset.slot !== undefined) {
          host.dispatch({ type: 'SELECT_SLOT', payload: { slot: Number(b.dataset.slot) } });
          persist();
        } else if (b.dataset.buy) {
          host.dispatch({ type: 'BUY_TECH', payload: { tech: b.dataset.buy as Technique } });
          persist();
        } else if (b.dataset.fit) {
          host.dispatch({
            type: 'EQUIP_TECH',
            payload: { slot: save.equipped, tech: b.dataset.fit as Technique },
          });
          persist();
        } else if (b.dataset.toggle) {
          const k = b.dataset.toggle as 'audio' | 'music' | 'reduced';
          host.dispatch({ type: 'TOGGLE_SETTING', payload: { key: k } });
          syncFromHost();
          sound.settings = { sfx: save.audio, music: save.music, reducedMotion: save.reduced };
          persist();
        }
        render();
      }),
  );

  const c = app.querySelector<HTMLCanvasElement>('canvas');
  if (!c) return;
  const point = (e: PointerEvent) => {
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * 320) / r.width, y: ((e.clientY - r.top) * 430) / r.height };
  };

  c.onpointerdown = (e) => {
    if (paused || busted || (ball && (ball.holed || ball.wet || !ball.resting))) return;
    const p = point(e);
    const origin = ball ?? {
      x: runAlt ? current().alt.x : current().tee,
      y: runAlt ? current().alt.y : current().teeY,
    };
    if (Math.hypot(p.x - origin.x, p.y - origin.y) > 40) return;
    e.preventDefault();
    sound.unlock();
    onboardingDismissed = true;
    drag = { ...p, endX: p.x, endY: p.y };
    c.setPointerCapture(e.pointerId);
    draw();
  };

  c.onpointermove = (e) => {
    if (!drag) return;
    const p = point(e);
    drag.endX = p.x;
    drag.endY = p.y;
    draw();
  };

  c.onpointercancel = () => {
    drag = undefined;
    draw();
  };

  c.onpointerup = (e) => {
    if (!drag || paused || busted) return;
    const p = point(e);
    const dx = drag.x - p.x;
    const dy = p.y - drag.y;
    drag = undefined;
    if (Math.hypot(dx, dy) < 8) {
      draw();
      return;
    }
    const power = Math.min(1, Math.hypot(dx, dy) / 130);
    host.dispatch({ type: 'SHOOT', payload: { angle: Math.atan2(dx, dy), power } });
    persist();
    sound.strike(power);
    render();
  };
}

function idleAnimLoop() {
  stop();
  const step = () => {
    if (view !== 'play' || paused || busted || save.reduced) return;
    if (ball && !ball.resting && !ball.holed && !ball.wet) return;
    idleClock++;
    draw();
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

function loop() {
  stop();
  if (view !== 'play' || paused || busted || !ball || ball.holed || ball.wet || ball.resting) return;
  lastFrame = performance.now();
  accumulator = 0;

  const frame = (now: number) => {
    if (view !== 'play' || paused || busted || !ball) return;
    accumulator += Math.min(50, Math.max(0, now - lastFrame));
    lastFrame = now;
    const steps = Math.floor(accumulator / (1000 / 60));
    if (steps > 0) {
      accumulator -= steps * (1000 / 60);
      const result = host.dispatch({ type: 'STEP', payload: { steps } });
      syncFromHost();
      for (const ev of result.events) {
        if (ev.type === 'BALL_BOUNCED') sound.bank();
        else if (ev.type === 'BALL_HOLED') sound.cup(save.streak ?? 0);
        else if (ev.type === 'HOLE_BUSTED') sound.bust();
        else if (ev.type === 'BALL_WET') sound.splash();
        else if (ev.type === 'BALL_RESTED') sound.click();
      }
    }
    draw();
    if (ball && !ball.holed && !ball.wet && !ball.resting) {
      raf = requestAnimationFrame(frame);
    } else {
      persist();
      render();
    }
  };
  raf = requestAnimationFrame(frame);
}

function draw() {
  const c = app.querySelector<HTMLCanvasElement>('canvas');
  if (!c) return;
  const x = c.getContext('2d')!;
  const h = current();
  x.setTransform(2, 0, 0, 2, 0, 0);
  x.clearRect(0, 0, 320, 430);

  // Ivory scorecard margin & pine border
  x.fillStyle = '#f7f5ee';
  x.fillRect(0, 0, 320, 430);
  x.fillStyle = '#183024';
  x.fillRect(14, 20, 292, 390);

  // Base terrain fills strictly using the 5-color Augusta LUT
  for (const z of h.zones) {
    if (z.kind === 'fairway') x.fillStyle = '#2d7a47';
    else if (z.kind === 'sand') x.fillStyle = '#e6e2d3';
    else if (z.kind === 'water') x.fillStyle = '#183024';
    else if (z.kind === 'ice') x.fillStyle = '#f7f5ee';
    else if (z.kind === 'bank') x.fillStyle = '#183024';
    else x.fillStyle = '#2d7a47';

    x.fillRect(z.x, z.y, z.w, z.h);

    x.save();
    x.beginPath();
    x.rect(z.x, z.y, z.w, z.h);
    x.clip();

    if (z.kind === 'fairway') {
      // Mowed Augusta fairway stripes
      x.fillStyle = 'rgba(247, 245, 238, 0.08)';
      for (let py = z.y; py < z.y + z.h; py += 28) {
        x.fillRect(z.x, py, z.w, 14);
      }
      // Subtle contour lines
      x.strokeStyle = 'rgba(24, 48, 36, 0.14)';
      x.lineWidth = 1;
      for (let y = 44; y < 406; y += 34) {
        x.beginPath();
        x.moveTo(18, y);
        x.bezierCurveTo(110, y - 16, 210, y + 16, 302, y);
        x.stroke();
      }
    } else if (z.kind === 'sand') {
      x.strokeStyle = 'rgba(24, 48, 36, 0.35)';
      x.lineWidth = 1.5;
      x.strokeRect(z.x + 1, z.y + 1, z.w - 2, z.h - 2);
      x.fillStyle = 'rgba(24, 48, 36, 0.22)';
      for (let py = z.y + 6; py < z.y + z.h - 4; py += 9) {
        for (let px = z.x + 6; px < z.x + z.w - 4; px += 11) {
          x.fillRect(px + (py % 3) * 2, py, 1.5, 1.5);
        }
      }
    } else if (z.kind === 'water') {
      x.strokeStyle = 'rgba(247, 245, 238, 0.32)';
      x.lineWidth = 1;
      for (let y = z.y + 9; y < z.y + z.h - 4; y += 12) {
        x.beginPath();
        for (let px = z.x + 4; px <= z.x + z.w - 4; px += 4) {
          const py = y + Math.sin((px + idleClock * 0.4) / 10) * 1.8;
          px === z.x + 4 ? x.moveTo(px, py) : x.lineTo(px, py);
        }
        x.stroke();
      }
    } else if (z.kind === 'ice') {
      x.strokeStyle = 'rgba(45, 122, 71, 0.28)';
      x.lineWidth = 1;
      for (let y = z.y + 10; y < z.y + z.h; y += 16) {
        x.beginPath();
        x.moveTo(z.x + 6, y);
        x.lineTo(z.x + z.w - 6, y - 6);
        x.stroke();
      }
    } else if (z.kind === 'bank') {
      x.strokeStyle = '#e6e2d3';
      x.lineWidth = 1;
      for (let y = z.y + 8; y < z.y + z.h; y += 16) {
        x.beginPath();
        x.moveTo(z.x + 4, y);
        x.lineTo(z.x + z.w - 4, y);
        x.stroke();
      }
    } else if (z.kind === 'wind') {
      x.fillStyle = 'rgba(247, 245, 238, 0.1)';
      x.fillRect(z.x, z.y, z.w, z.h);
      x.strokeStyle = 'rgba(247, 245, 238, 0.55)';
      x.lineWidth = 1.25;
      const shift = save.reduced ? 0 : (idleClock * (h.wind >= 0 ? 0.6 : -0.6)) % 44;
      for (let py = z.y + 22; py < z.y + z.h - 10; py += 38) {
        for (let px = z.x + 28; px < z.x + z.w - 28; px += 52) {
          const ax = px + shift;
          if (ax < z.x + 12 || ax > z.x + z.w - 12) continue;
          x.beginPath();
          x.moveTo(ax - 10, py);
          x.lineTo(ax + 10, py);
          x.lineTo(h.wind >= 0 ? ax + 4 : ax - 4, py - 4);
          x.stroke();
        }
      }
    }
    x.restore();
  }

  // Moving gates
  for (const g of h.gates) {
    const p = gatePos(g, clock / 60);
    x.fillStyle = '#183024';
    x.fillRect(p.x - 17, p.y - 7, 34, 14);
    x.fillStyle = '#d44d27';
    x.fillRect(p.x - 15, p.y - 5, 30, 10);
  }

  // Tee marker
  const tee = { x: runAlt ? h.alt.x : h.tee, y: runAlt ? h.alt.y : h.teeY };
  x.fillStyle = '#f7f5ee';
  x.fillRect(tee.x - 13, tee.y + 11, 26, 3);

  // Putting green apron around cup
  x.fillStyle = 'rgba(247, 245, 238, 0.16)';
  x.beginPath();
  x.ellipse(h.cup, h.cupY, 26, 20, 0, 0, Math.PI * 2);
  x.fill();

  // Cup & pin flag
  x.fillStyle = '#183024';
  x.beginPath();
  x.ellipse(h.cup, h.cupY, 11, 8, 0, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = '#f7f5ee';
  x.lineWidth = 1.5;
  x.stroke();

  x.strokeStyle = '#183024';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(h.cup, h.cupY);
  x.lineTo(h.cup, h.cupY - 34);
  x.stroke();
  x.fillStyle = '#d44d27';
  x.beginPath();
  x.moveTo(h.cup, h.cupY - 34);
  x.lineTo(h.cup + 22, h.cupY - 26);
  x.lineTo(h.cup, h.cupY - 18);
  x.closePath();
  x.fill();
  x.strokeStyle = '#183024';
  x.lineWidth = 1;
  x.stroke();

  const b = ball ?? tee;

  // Frame-1 zero-text diegetic onboarding affordance (vanishes on first touch)
  if (!onboardingDismissed && !drag && (ball?.strokes ?? 0) === 0 && !paused) {
    const t = save.reduced ? 0.5 : (Math.sin(idleClock * 0.08) + 1) * 0.5;
    const pull = 14 + t * 22;
    const gx = b.x - 10;
    const gy = b.y + pull;

    // Pulsing ring around ball
    x.strokeStyle = `rgba(247, 245, 238, ${0.4 + t * 0.45})`;
    x.lineWidth = 2;
    x.beginPath();
    x.arc(b.x, b.y, 12 + t * 8, 0, Math.PI * 2);
    x.stroke();

    // Faint aim line toward cup
    x.strokeStyle = 'rgba(247, 245, 238, 0.55)';
    x.lineWidth = 2;
    x.setLineDash([4, 5]);
    x.beginPath();
    x.moveTo(b.x, b.y);
    x.lineTo(b.x + 28, b.y - 86);
    x.stroke();
    x.setLineDash([]);

    // Ghost pull vector & fingertip ring
    x.strokeStyle = 'rgba(212, 77, 39, 0.85)';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(b.x, b.y);
    x.lineTo(gx, gy);
    x.stroke();

    x.fillStyle = 'rgba(247, 245, 238, 0.9)';
    x.strokeStyle = '#d44d27';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(gx, gy, 8, 0, Math.PI * 2);
    x.fill();
    x.stroke();
  }

  // Live drag trajectory preview + immediate pointerdown lift
  if (drag) {
    const dx = drag.x - drag.endX;
    const dy = drag.endY - drag.y;
    const dist = Math.hypot(dx, dy);
    const power = Math.min(1, dist / 130);

    // Pull-back sling line
    x.strokeStyle = 'rgba(247, 245, 238, 0.65)';
    x.lineWidth = 1.5;
    x.setLineDash([4, 4]);
    x.beginPath();
    x.moveTo(b.x, b.y);
    x.lineTo(drag.endX, drag.endY);
    x.stroke();
    x.setLineDash([]);

    // Power ring around ball
    x.strokeStyle = '#d44d27';
    x.lineWidth = 2.5;
    x.beginPath();
    x.arc(b.x, b.y, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * power);
    x.stroke();

    if (dist >= 8) {
      const angle = Math.atan2(dx, dy);
      const sim = previewPath(h, angle, power, tech, ball, runAlt, clock / 60, 26);
      x.strokeStyle = '#f7f5ee';
      x.lineWidth = 2;
      x.setLineDash([4, 4]);
      x.beginPath();
      sim.points.forEach((pt, idx) => (idx === 0 ? x.moveTo(pt.x, pt.y) : x.lineTo(pt.x, pt.y)));
      x.stroke();
      x.setLineDash([]);

      const lastPt = sim.points[sim.points.length - 1];
      x.fillStyle = sim.end.wet ? '#d44d27' : '#f7f5ee';
      x.beginPath();
      x.arc(lastPt.x, lastPt.y, 3.5, 0, Math.PI * 2);
      x.fill();
    }
  }

  // Golf ball (lifts 1.06x with deeper shadow on pointerdown)
  if (!ball?.holed) {
    const scale = drag ? 1.15 : 1;
    x.fillStyle = drag ? 'rgba(24, 48, 36, 0.45)' : 'rgba(24, 48, 36, 0.32)';
    x.beginPath();
    x.ellipse(b.x + (drag ? 3 : 2), b.y + (drag ? 6 : 4), 7 * scale, 4 * scale, 0, 0, Math.PI * 2);
    x.fill();

    x.fillStyle = ball?.wet ? '#d44d27' : '#f7f5ee';
    x.strokeStyle = '#183024';
    x.lineWidth = 1.5;
    x.beginPath();
    x.arc(b.x, b.y, 6 * scale, 0, Math.PI * 2);
    x.fill();
    x.stroke();
  }

  // Course corner stamp
  x.fillStyle = 'rgba(247, 245, 238, 0.78)';
  x.font = 'bold 9px ui-monospace, monospace';
  x.fillText(`HOLE ${String(h.id + 1).padStart(2, '0')} · ${h.terrain.toUpperCase()}`, 24, 398);

  if (ball?.wet && !busted) {
    x.fillStyle = '#f7f5ee';
    x.fillRect(58, 186, 204, 48);
    x.strokeStyle = '#d44d27';
    x.lineWidth = 2;
    x.strokeRect(58, 186, 204, 48);
    x.fillStyle = '#183024';
    x.textAlign = 'center';
    x.font = 'bold 14px Georgia, serif';
    x.fillText('Out of Bounds', 160, 208);
    x.font = 'bold 10px ui-monospace, monospace';
    x.fillStyle = '#d44d27';
    x.fillText('TAP RETRY BELOW', 160, 224);
    x.textAlign = 'left';
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && view === 'play') {
    paused = true;
    persist();
    render();
  }
});

window.addEventListener('pagehide', () => {
  persist();
  stop();
  sound.stop();
});

Object.assign(window as unknown as Record<string, unknown>, {
  __switchbackSnapshot: () =>
    structuredClone({
      view,
      mode,
      hole,
      dailyIndex,
      dailyTotal,
      day,
      tech,
      ball,
      bag: runBag,
      alt: runAlt,
      paused,
      busted,
      clock,
      save,
    }),
});

registerPWA();
render();
