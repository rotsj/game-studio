import './style.css';
import {
  HOLES,
  TECHNIQUES,
  TECH_COST,
  medal,
  gatePos,
  terrainAt,
  maxStrokes,
  previewPath,
  distanceToCup,
  scoreLabel,
  type Ball,
  type Technique,
} from './rules';
import { freshSession, validSession, type SessionSave, type Mode } from './session';
import { createSwitchbackHost } from './sim/kernel';
import { readStored, writeStored, registerPWA, defaultAudio } from './platform';

import { Sound } from './sound';
import { landscapes, loadArt, drawGround, markers, sprite, type Patch } from './course';
import { bindPull, type Pull } from './pull';
import type frames from './frames.json';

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
let drag: Pull | undefined;
let effect:
  { x: number; y: number; kind: 'wet' | 'skip' | 'rail' | 'pass'; at: number } | undefined;
let rollPhase = 0;
const sound = new Sound({ music: save.music, sfx: save.audio, reducedMotion: save.reduced });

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
  effect = undefined;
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
  effect = undefined;
  paused = false;
  onboardingDismissed = (ball?.strokes ?? 0) > 0 || save.stats.shots > 0;
  view = 'play';
  render();
}

function coverArt() {
  return '<picture><source media="(max-width:799px)" srcset="./grounds/clubhouse-wide.webp"><img class="landscape" src="./grounds/clubhouse.webp" alt="An engraved mountain links, timber pavilion and vermilion pin"></picture>';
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

function strokePips(strokes: number, limit: number) {
  return Array.from({ length: limit }, (_, i) => {
    const cls = i < strokes ? (strokes >= limit - 1 ? 'pip warn' : 'pip used') : 'pip';
    return `<i class="${cls}"></i>`;
  }).join('');
}

function render() {
  courseSize.disconnect();
  stop();
  drag = undefined;
  app.className = save.reduced ? 'quiet' : '';
  if (paused && view === 'play') sound.stop();
  else if (view !== 'play') sound.stopBeds();
  const priorFocus = (document.activeElement as HTMLElement | null)?.dataset.a;

  if (view === 'home') {
    const streak = save.streak ?? 0;
    return card(
      `<section class="cover"><div class="cover-front">
        <div class="cover-mast">
          <p class="kicker">THE POCKET GOLF SOCIETY</p>
          <h1>Switchback <i>Links</i></h1>
        </div>
        ${coverArt()}
        <div class="cover-caption"><span>THE CLUBHOUSE</span><span>PLATE I</span></div>
        </div><div class="cover-actions"><p class="kicker">Round register</p><h2>Play the links.</h2>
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
        </nav></div>
      </section>`,
    );
  }

  if (view === 'map') {
    return card(
      `${homeButton}<p class="kicker">SIX LANDSCAPES · FORTY-EIGHT LINES</p><h2>COURSE MAP</h2><p>${save.alt ? 'Alternate' : 'Standard'} tees · best stroke counts below.</p><div class="map">${HOLES.map(
        (h, i) => {
          const sc = (save.alt ? save.altScores : save.scores)[i];
          return `<button data-hole="${i}" class="${sc ? 'cleared' : ''}" ${save.holes.includes(i) ? '' : 'disabled'}><b>${i + 1}</b><small>${h.terrain}</small><i>${sc || '—'}</i></button>`;
        },
      ).join('')}</div>`,
    );
  }

  if (view === 'bag') {
    return card(
      `${homeButton}<p class="kicker">MAKE EACH CLUB COUNT</p><h2>THREE-CLUB BAG <em>${save.coins} tokens</em></h2><p>Choose a slot, then fit an owned club. Your active round keeps its starting bag.</p><div class="slots">${save.bag.map((t, i) => `<button data-slot="${i}" class="${save.equipped === i ? 'on' : ''}">${i + 1} · ${t.toUpperCase()}</button>`).join('')}</div><div class="gear">${TECHNIQUES.map((t) => `<article><img class="bag-icon" alt="" src="./grounds/${t}.svg"><h3>${t.toUpperCase()}</h3><p>${descriptions[t]}</p><button ${save.unlocked.includes(t) ? `data-fit="${t}"` : `data-buy="${t}" ${save.coins < TECH_COST[t] ? 'disabled' : ''}`}>${save.unlocked.includes(t) ? (save.bag[save.equipped] === t ? 'FITTED' : save.bag.includes(t) ? 'IN ANOTHER SLOT' : 'FIT THIS SLOT') : `BUY · ${TECH_COST[t]} TOKENS`}</button></article>`).join('')}</div><p>Clay, silver and gold pay 1, 2 and 3 tokens. A better medal pays the difference.</p>`,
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
        .join(
          '',
        )}</div><p>Hidden windows pause the round and suspend audio. Your saved ball keeps its exact lie and motion.</p>`,
    );
  }

  if (view === 'credits') {
    return card(
      `${homeButton}<p class="kicker">SMALL WORLDS · 24</p><h2>SWITCHBACK LINKS</h2>${coverArt()}<p>Original engraved grounds plates, plan textures, club profiles, contact recordings synthesized from resonators, and three brushed-bass themes. Artwork, music and sound design by Small Worlds Arcade. Forty-eight holes, six terrain families, alternate tees, six club techniques and a six-hole UTC daily.</p>`,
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
  const pips = strokePips(strokes, limit);

  const remaining = limit - strokes;
  const statusText = ball?.holed
    ? scoreLabel(ball.strokes, h.par)
    : ball?.wet
      ? 'HAZARD · RETRY'
      : inMotion
        ? 'ROLLING'
        : `${dist} YD TO PIN`;

  const fourthButton = `<button data-a="retry" class="${ball?.wet ? 'alert' : ''}">RETRY<small>HOLE</small></button>`;

  const family = landscapes[h.terrain];
  const grade = ball?.holed ? medal(h, ball.strokes) : undefined;
  const rank = grade === 'gold' ? 3 : grade === 'silver' ? 2 : 1;
  const delta = Math.max(0, rank - (runAlt ? save.altMedalGrades : save.medalGrades)[hole]);
  const keptGrade = ['clay', 'silver', 'gold'][
    Math.max(rank, (runAlt ? save.altMedalGrades : save.medalGrades)[hole]) - 1
  ];
  const teeLabel = runAlt ? 'Alternate tee' : 'Standard tee';
  const runLabel = mode === 'daily' ? 'UTC daily' : 'Career';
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
    const nearMiss = dist <= 32 ? 'The cup was close.' : 'Stroke limit reached.';
    modal = `<section class="sheet" role="dialog" aria-label="Hole Failed">
      <p class="kicker">${runLabel} · ${teeLabel} · Hole ${hole + 1}</p>
      <h2>${nearMiss}</h2>
      <div class="sheet-stats">
        <div><small>STROKES</small><b>${ball.strokes}/${limit}</b></div>
        <div><small>PAR</small><b>${h.par}</b></div>
        <div><small>TO PIN</small><b>${dist} YD</b></div>
      </div>
      <p>All ${limit} strokes are used. Retry from the tee.</p>
      <button data-a="retry" class="alert">RETRY HOLE</button>
      <button data-a="home">CLUBHOUSE</button>
    </section>`;
  } else if (ball?.holed) {
    const call = scoreLabel(ball.strokes, h.par);
    const nextStreak = ball.strokes <= h.par ? streak + 1 : 0;
    modal = `<section class="sheet success" role="dialog" aria-label="Hole Complete">
      <p class="kicker">${runLabel} · ${teeLabel} · Hole ${hole + 1}</p>
      <h2>${call}!</h2>
      <div class="sheet-stats">
        <div><small>STROKES</small><b>${ball.strokes}</b></div>
        <div><small>PAR</small><b>${h.par}</b></div>
        <div><small>STREAK</small><b>${nextStreak > 0 ? `×${nextStreak}` : '—'}</b></div>
      </div>
      <p class="award">${mode === 'career' ? `<img src="./grounds/${keptGrade}.svg" alt=""> ${keptGrade.toUpperCase()} · ${delta ? '+' + delta + (delta === 1 ? ' token' : ' tokens') : 'Record retained'}` : `Round total · ${dailyTotal + ball.strokes} strokes`}</p>
      <button data-a="bank" class="primary">${mode === 'daily' && dailyIndex === 5 ? 'FINISH DAILY' : 'NEXT HOLE'}</button>
      <button data-a="retry">REPLAY FOR BETTER</button>
    </section>`;
  }

  app.innerHTML = `<main class="play">
    <aside class="field-guide"><p class="kicker">Switchback Links</p><h2>${family.title}</h2>
      <figure><img src="./grounds/${h.terrain}-plate.webp" alt="Illustrated grounds of ${family.title}"><figcaption>${h.terrain.toUpperCase()} &nbsp; / &nbsp; PLATE ${['I', 'II', 'III', 'IV', 'V', 'VI'][Math.floor(hole / 8)]}</figcaption></figure>
      <p>${family.note}</p><div class="record-row"><span>${teeLabel} best</span><b>${(runAlt ? save.altScores : save.scores)[hole] || '—'}</b></div>
      <a href="#course-map" data-a="map">Course map ↗</a><a href="#scorecard" data-a="stats">Scorecard ↗</a></aside>
    <div class="play-column"><div class="pocket-plate" aria-hidden="true"><img src="./grounds/${h.terrain}-plate.webp" alt=""><span>Switchback <i>Links</i></span></div>
    <header class="topbar">
      <button class="icon-btn" data-a="pause" aria-label="Pause"><i class="pause-bars" aria-hidden="true"></i></button>
      <div class="topbar-title">
        <b>${family.title}</b>
        <small>${label} · ${h.terrain.toUpperCase()}${runAlt ? ' · ALT TEE' : ''}${mode === 'daily' ? ' · ' + day : ''}</small>
      </div>
      <button class="icon-btn" data-a="home" aria-label="Clubhouse">⌂</button>
    </header>
    <section class="scorecard-strip">
      <div class="sc-cell hud"><small>SCORECARD</small><b>STROKES ${strokes}/${limit}</b><div class="pips" aria-hidden="true">${pips}</div></div>
      <div class="sc-cell"><small>PAR</small><b>${h.par}</b></div>
      <div class="sc-cell ${streak > 0 ? 'accent' : ''}"><small>STREAK</small><b>${streak > 0 ? `×${streak}` : '×1'}</b></div>
      <div class="sc-cell ${Math.abs(h.wind) >= 0.07 ? 'alert' : ''}"><small>WIND</small><b>${windText(h.wind)}</b></div>
    </section>
    <div class="stage-wrap">
      <canvas data-testid="course" width="640" height="860" aria-label="Golf course"></canvas>
    </div>
    <div class="dock">
      <div class="lie-bar">
        <span>LIE · <b data-lie>${currentLie}</b></span><span data-remaining>${remaining} LEFT</span>
        <span class="status-tag ${ball?.wet ? 'warn' : ''}">${statusText}</span>
      </div>
      <div class="club-dock">
        ${runBag.map((t) => `<button data-tech="${t}" aria-pressed="${tech === t}" class="${tech === t ? 'on' : ''}" ${inMotion ? 'disabled' : ''}><img src="./grounds/${t}.svg" alt="">${t.toUpperCase()}<small>${clubTag[t]}</small></button>`).join('')}
        ${fourthButton}
      </div>
    </div>
    </div>${modal}
  </main>`;

  bind();
  if (modal) {
    const dialog = app.querySelector<HTMLElement>('.sheet')!;
    for (const el of app.querySelectorAll<HTMLElement>('.play-column,.field-guide'))
      el.inert = true;
    dialog.setAttribute('aria-modal', 'true');
    dialog.querySelector('button')?.focus({ preventScroll: true });
  } else if (priorFocus === 'resume')
    app.querySelector<HTMLButtonElement>('[data-a=pause]')?.focus({ preventScroll: true });
  const surface = app.querySelector<HTMLCanvasElement>('canvas')!;
  sizeCourse(surface);
  courseSize.observe(surface);
  draw();
  if (!paused && !busted) {
    sound.resume(Math.floor(hole / 8));
    if (inMotion) loop();
    else if (!save.reduced && !ball?.holed) {
      idleAnimLoop();
    }
  }
}

function bank() {
  if (!ball?.holed) return;
  effect = undefined;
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
  app.querySelectorAll<HTMLElement>('button, .field-guide a').forEach(
    (b) =>
      (b.onclick = (event) => {
        event.preventDefault();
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
        } else if (['map', 'bag', 'stats', 'settings', 'credits'].includes(a ?? '')) {
          persist();
          view = a!;
        } else if (a === 'pause') {
          paused = true;
          persist();
        } else if (a === 'resume') {
          paused = false;
        } else if (a === 'retry') {
          effect = undefined;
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
            for (const club of app.querySelectorAll<HTMLButtonElement>('[data-tech]')) {
              const selected = club.dataset.tech === tech;
              club.classList.toggle('on', selected);
              club.setAttribute('aria-pressed', String(selected));
            }
            draw();
            return;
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
  bindPull(
    c,
    () => {
      if (paused || busted || (ball && (ball.holed || ball.wet || !ball.resting))) return;
      return (
        ball ?? {
          x: runAlt ? current().alt.x : current().tee,
          y: runAlt ? current().alt.y : current().teeY,
        }
      );
    },
    (pull) => {
      drag = pull;
      draw();
    },
    () => {
      sound.unlock();
      onboardingDismissed = true;
    },
    (angle, power) => {
      effect = undefined;
      host.dispatch({ type: 'SHOOT', payload: { angle, power } });
      persist();
      sound.strike(power);
      // Keep the captured surface and its decoded images mounted at the strike.
      // Only the counter and the legal controls change before the first STEP.
      const limit = maxStrokes(current()),
        strokes = ball!.strokes;
      app.querySelector('.hud b')!.textContent = 'STROKES ' + strokes + '/' + limit;
      app.querySelector('.pips')!.innerHTML = strokePips(strokes, limit);
      app.querySelector('[data-remaining]')!.textContent = limit - strokes + ' LEFT';
      app.querySelector('.status-tag')!.textContent = 'ROLLING';
      for (const club of app.querySelectorAll<HTMLButtonElement>('[data-tech]'))
        club.disabled = true;
      draw();
      loop();
    },
  );
}

function idleAnimLoop() {
  stop();
  const step = () => {
    if (view !== 'play' || paused || busted || save.reduced) return;
    if (ball && !ball.resting && !ball.holed && !ball.wet) return;
    idleClock++;
    if (!drag && (effect || idleClock % 8 === 0)) draw();
    if (ball?.wet && !effect) return;
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

function loop() {
  stop();
  if (view !== 'play' || paused || busted || !ball || ball.holed || ball.wet || ball.resting)
    return;
  lastFrame = performance.now();
  accumulator = 0;

  const frame = (now: number) => {
    if (view !== 'play' || paused || busted || !ball) return;
    accumulator += Math.min(50, Math.max(0, now - lastFrame));
    lastFrame = now;
    const steps = Math.floor(accumulator / (1000 / 60));
    if (steps > 0) {
      accumulator -= steps * (1000 / 60);
      const previous = ball;
      const before = terrainAt(previous, current());
      const result = host.dispatch({ type: 'STEP', payload: { steps } });
      syncFromHost();
      const moved = ball!;
      const lie = terrainAt(moved, current());
      rollPhase += Math.hypot(moved.x - previous.x, moved.y - previous.y) * 0.19;
      const contact = (kind: NonNullable<typeof effect>['kind']) => {
        effect = { kind, x: moved.x, y: moved.y, at: performance.now() };
      };
      if (moved.skips < previous.skips) {
        sound.play('skip');
        contact('skip');
      }
      if (before !== lie && (lie === 'ice' || lie === 'sand')) sound.play(lie);
      if (
        !moved.holed &&
        !moved.wet &&
        distanceToCup(moved, current()) <= 11 &&
        distanceToCup(previous, current()) > 11
      ) {
        contact('pass');
        const status = app.querySelector('.status-tag');
        if (status) status.textContent = 'FAST PASS';
      }
      const liveLie = app.querySelector('[data-lie]');
      if (liveLie && before !== lie) liveLie.textContent = lie.toUpperCase();
      for (const ev of result.events) {
        if (ev.type === 'BALL_BOUNCED') {
          sound.bank();
          contact('rail');
        } else if (ev.type === 'BALL_HOLED') {
          sound.play('cup');
          sound.play('result');
        } else if (ev.type === 'HOLE_BUSTED') sound.play('bust');
        else if (ev.type === 'BALL_WET') {
          sound.play('splash');
          contact('wet');
        } else if (ev.type === 'BALL_RESTED') sound.click();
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

// Match the available display pixels, with a 2× ceiling on high-DPR phones.
function sizeCourse(c: HTMLCanvasElement) {
  const ratio = Math.min(
    2,
    Math.max(1, Math.ceil(((c.clientWidth * devicePixelRatio) / 320) * 4) / 4),
  );
  const width = 320 * ratio;
  if (c.width === width) return;
  c.width = width;
  c.height = Math.round(430 * ratio);
  footprints.delete(c);
}
const courseSize = new ResizeObserver((entries) => {
  for (const entry of entries) {
    sizeCourse(entry.target as HTMLCanvasElement);
  }
  draw(true);
});
const footprints = new WeakMap<HTMLCanvasElement, { patches: Patch[]; full: boolean }>();
function draw(force = false) {
  const c = app.querySelector<HTMLCanvasElement>('canvas');
  if (!c) return;
  const x = c.getContext('2d')!;
  const h = current();
  x.setTransform(c.width / 320, 0, 0, c.height / 430, 0, 0);
  const tee = { x: runAlt ? h.alt.x : h.tee, y: runAlt ? h.alt.y : h.teeY };
  const b = ball ?? tee,
    previous = footprints.get(c);
  const full = !!drag || !!ball?.wet;
  const onboarding = !onboardingDismissed && !paused && !ball;
  const patches: Patch[] = [
    { x: b.x - 12, y: b.y - 12, w: 24, h: 28 },
    { x: h.cup - 14, y: h.cupY - 39, w: 54, h: 53 },
  ];
  if (onboarding) patches.push({ x: b.x - 24, y: b.y - 90, w: 135, h: 122 });
  if (effect) patches.push({ x: effect.x - 22, y: effect.y - 22, w: 44, h: 44 });
  if (ball && !ball.resting && terrainAt(ball, h) === 'sand')
    patches.push({ x: b.x - 30, y: b.y - 30, w: 60, h: 60 });
  for (const g of h.gates) {
    const p = gatePos(g, clock / 60);
    patches.push({ x: p.x - 18, y: p.y - 11, w: 36, h: 22 });
  }
  const dirty =
    previous && !force && !full && !previous.full ? [...previous.patches, ...patches] : undefined;
  x.save();
  if (dirty) {
    x.beginPath();
    for (const r of dirty)
      x.rect(Math.floor(r.x), Math.floor(r.y), Math.ceil(r.w) + 2, Math.ceil(r.h) + 2);
    x.clip();
  }
  drawGround(x, h, runAlt, dirty);
  markers(x, h, clock, save.reduced ? 0 : Math.floor((clock + idleClock) / 8) % 6);
  footprints.set(c, { patches, full });

  // A short pull guide disappears on the first accepted press.
  if (!onboardingDismissed && !drag && (ball?.strokes ?? 0) === 0 && !paused) {
    const t = save.reduced ? 0.5 : (Math.sin(idleClock * 0.08) + 1) * 0.5;
    const pull = 14 + t * 22;
    const gx = b.x - 10;
    const gy = Math.min(398, b.y + pull);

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

    // Drag direction at the tee
    x.strokeStyle = 'rgba(212, 77, 39, 0.85)';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(b.x, b.y);
    x.lineTo(gx, gy);
    x.stroke();

    // A single open chevron marks the pull, keeping the only white sphere at the lie.
    x.beginPath();
    x.moveTo(gx - 3, gy - 5);
    x.lineTo(gx, gy);
    x.lineTo(gx + 5, gy - 3);
    x.strokeStyle = '#f4dfb0';
    x.lineWidth = 2;
    x.stroke();
  }

  if (!onboardingDismissed && !drag && !paused && !ball) {
    x.fillStyle = '#244d37';
    x.fillRect(b.x + 20, b.y - 7, 84, 15);
    x.fillStyle = '#fff5d9';
    x.font = 'bold 7.5px monospace';
    x.fillText('PULL TO SHOOT', b.x + 28, b.y + 3);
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
      const next = sim.points[1];
      if (next) {
        const angle = Math.atan2(next.y - b.y, next.x - b.x);
        x.save();
        x.translate(b.x + Math.cos(angle) * 17, b.y + Math.sin(angle) * 17);
        x.rotate(angle);
        x.fillStyle = '#fff6d8';
        x.beginPath();
        x.moveTo(4, 0);
        x.lineTo(-3, -3);
        x.lineTo(-3, 3);
        x.closePath();
        x.fill();
        x.restore();
      }
      x.fillStyle = sim.end.wet ? '#d44d27' : '#f7f5ee';
      x.beginPath();
      x.arc(lastPt.x, lastPt.y, 3.5, 0, Math.PI * 2);
      x.fill();
    }
  }

  if (drag) {
    const dx = drag.x - drag.endX,
      dy = drag.y - drag.endY,
      len = Math.hypot(dx, dy);
    if (len >= 8) {
      const tx = Math.max(39, Math.min(279, b.x + (dx / len) * 41)),
        ty = Math.max(36, Math.min(389, b.y + (dy / len) * 41));
      x.fillStyle = '#1c382b';
      x.fillRect(tx - 26, ty - 7, 52, 14);
      x.fillStyle = '#fff6d8';
      x.font = 'bold 7px monospace';
      x.textAlign = 'center';
      x.fillText(
        tech.toUpperCase() + ' ' + Math.min(100, Math.round(len / 1.3)) + '%',
        tx,
        ty + 2.7,
      );
      x.textAlign = 'left';
    }
  }
  if (!ball?.holed && !ball?.wet) {
    const size = drag ? 17 : 15;
    sprite(x, 'shadow', b.x + 2, b.y + (drag ? 4 : 3), size);
    if (
      !sprite(
        x,
        ('ball' + (save.reduced ? 0 : Math.floor(rollPhase) % 8)) as keyof typeof frames,
        b.x,
        b.y,
        size,
      )
    ) {
      x.fillStyle = '#fff7dd';
      x.beginPath();
      x.arc(b.x, b.y, 6, 0, Math.PI * 2);
      x.fill();
    }
    if (ball && !ball.resting && !save.reduced && terrainAt(ball, h) === 'sand') {
      const z = h.zones.find(
        (q) =>
          q.kind === 'sand' && b.x >= q.x && b.x <= q.x + q.w && b.y >= q.y && b.y <= q.y + q.h,
      );
      if (z) {
        x.save();
        x.beginPath();
        x.rect(z.x, z.y, z.w, z.h);
        x.clip();
        x.fillStyle = '#e5c786';
        for (let i = 1; i < 5; i++)
          x.fillRect(
            b.x - ball.vx * i * 0.7 + Math.sin(i + clock) * 2,
            b.y - ball.vy * i * 0.7,
            1.4,
            1.4,
          );
        x.restore();
      }
    }
  }
  if (effect) {
    const age = (performance.now() - effect.at) / 160;
    if (age > 1) {
      effect = undefined;
    } else if (!save.reduced) {
      x.strokeStyle = effect.kind === 'rail' ? '#e4bc76' : '#efe8cd';
      x.lineWidth = 1.8 * (1 - age) + 0.7;
      x.beginPath();
      x.ellipse(
        Math.max(18, Math.min(302, effect.x)),
        Math.max(24, Math.min(406, effect.y)),
        5 + 12 * age,
        4 + 9 * age,
        0,
        0,
        Math.PI * 2,
      );
      x.stroke();
    }
  }
  if (ball?.wet && !busted) {
    x.fillStyle = '#f7f5ee';
    x.fillRect(58, 186, 204, 48);
    x.strokeStyle = '#d44d27';
    x.lineWidth = 2;
    x.strokeRect(58, 186, 204, 48);
    x.fillStyle = '#183024';
    x.textAlign = 'center';
    x.font = 'bold 14px Georgia, serif';
    x.fillText(terrainAt(ball, h) === 'water' ? 'Water hazard' : 'Out of bounds', 160, 208);
    x.font = 'bold 10px ui-monospace, monospace';
    x.fillStyle = '#d44d27';
    x.fillText('TAP RETRY BELOW', 160, 224);
    x.textAlign = 'left';
  }
  x.restore();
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

loadArt(() => draw(true));
// Give the first playable frame priority over the complete offline music library.
window.setTimeout(registerPWA, 3500);
render();
