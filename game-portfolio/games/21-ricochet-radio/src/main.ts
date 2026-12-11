import { Table, fresh, valid, stationFor, stations, type Save } from './rules';
import { createRicochetHost, pickDailyStation } from './sim/kernel';
import { readStored, writeStored, registerPWA } from './platform';
import { Cabinet } from './cabinet';
import { CabinetAudio, type Cue } from './audio';
import { attachControls, type Aim } from './input';
import './style.css';

const KERNEL_KEY = 'ricochet-radio-kernel';
const host = createRicochetHost();
const app = document.querySelector<HTMLDivElement>('#app')!;
let save = readStored<Save>(
  'ricochet-radio-save',
  () => {
    const first = fresh();
    first.settings.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return first;
  },
  valid,
);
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
  aimDrag: Aim | null = null;
let cancelAim = () => {};
let award = '';
let hudKey = '';
const sound = new CabinetAudio(save.settings);
const cabinet = new Cabinet(draw);
const circuits = [
  ['vector coil', '+32% flipper impulse'],
  ['amber limiter', '+15% launch power'],
  ['echo valve', '20-second echo window'],
  ['storm lens', '4-second double score'],
];
function mount() {
  cabinet.mount(table, (speed, x) =>
    sound.play(('rail' + (speed > 9 ? 2 : speed > 4 ? 1 : 0)) as Cue, x, 0.38),
  );
}
mount();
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
  mount();
  award = '';
  aimDrag = null;
  paused = false;
  hasInteracted = false;
  screen = 'play';
  persist();
  render();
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
  if (st.family === 'gates') return `KEYS ${save.gate}/2`;
  if (st.family === 'echo') return `ECHO ${save.echo ? Math.ceil(save.echo / 60) + 's' : 'WAIT'}`;
  if (st.family === 'storm') return `STORM ${save.combo ? '2X' : 'ARM'}`;
  if (st.family === 'choice') return `BAND ${(save.branch ?? 'FORK').toUpperCase()}`;
  if (st.family === 'multiball') return `CARRIERS ${save.carrierHits.length}/2`;
  return save.mission >= st.relay.length
    ? 'PHRASE LOCKED'
    : `NEXT RELAY ${st.relay[save.mission] + 1}`;
}

function render(previousStation?: number) {
  cancelAnimationFrame(raf);
  cancelAim();
  hudKey = '';
  app.className = save.settings.reducedMotion ? 'quiet' : '';
  const st = screen === 'menu' ? stations[selected] : stationFor(save);

  if (screen === 'menu') {
    if (previousStation === undefined) sound.stop();
    const bestScore = save.best[selected] || 0;
    const dailyBest = Object.values(save.daily).length ? Math.max(...Object.values(save.daily)) : 0;
    app.innerHTML = `<main class="cover">
      <div class="brand"><span class="mark" aria-hidden="true">≋</span> BROADCAST INSTRUMENTS <span>FM / RR–21</span></div>
      <div class="title-panel cover-art"><div class="title-lockup"><h1>Ricochet<br><em>Radio.</em></h1>
        <p class="subtitle">Signal pinball</p></div>
        <img class="receiver" src="./cabinet/receiver.webp" alt="Brushed aluminium receiver with a slotted loudspeaker, frequency dial and two tuning knobs">
      </div>
      <section class="selection" aria-label="Station selection">
        <div class="panel-top"><span>STATION SELECT</span><span>${String(selected + 1).padStart(2, '0')} / 42</span></div>
        <div class="dial"><button data-action="prev" aria-label="Previous station" ${selected === 0 ? 'disabled' : ''}>‹</button>
          <div><b>${st.title}</b><small>${freqFor(selected)} MHz · ${st.family.toUpperCase()}</small></div>
          <button data-action="next" aria-label="Next station" ${selected >= save.unlocked ? 'disabled' : ''}>›</button></div>
        <div class="freq"><i style="left:${4 + (selected / 41) * 90}%"></i></div>
        <div class="scale"><span>88</span><span>92</span><span>96</span><span>100</span><span>104</span><span>108</span></div>
        <p class="mission">${st.note}</p>
        <div class="panel-top"><span>TARGET ${st.target}</span><span>${bestScore ? 'BEST ' + bestScore : save.unlocked + 1 + ' UNLOCKED'}</span></div>
      </section>
      <div class="cta-stack"><button data-testid="new-game" class="primary">Tune Station <span class="arrow-icon" aria-hidden="true"></span></button>
        ${save.active ? '<button data-testid="continue">Continue Signal</button>' : ''}
        <div class="mode"><button data-action="daily">Daily Signal</button><button data-action="endless">Open Channel</button></div>
        <nav><button data-testid="settings">Settings</button><button data-testid="credits">Station Notes</button></nav>
      </div>
      <div class="stats-foot"><span>TUNED ${save.tuned}</span><span>CIRCUITS ${save.circuits.length}/4</span><span>DAILY BEST ${dailyBest}</span></div></main>`;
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
      <h2>Station notes.</h2>
      <p>Forty-two broadcast stations across six signal bands: ordered relays, dual gates, moving storm lenses, timed echoes, frequency forks, and dual-carrier multiball.</p>
      <p>Every fourth successful broadcast can fit a circuit. Daily uses standard equipment. Longest Open Channel run: ${save.bestChain}.</p><div class="circuit-list">${circuits.map(([name, rule], i) => `<div><svg aria-hidden="true"><use href="./cabinet/circuits.svg#c${i}"/></svg><span><b>${name}</b><small>${rule}</small></span><i>${save.circuits.includes(name) ? 'FITTED' : 'STOCK'}</i></div>`).join('')}</div><p>Drag the center to set a launch, or press Launch. The side controls send every carrier below the impulse line up and toward that side.</p>
      <button data-testid="back" class="primary">Return to Radio</button>
    </main>`;
  } else {
    const mult = Math.max(1, save.streak);
    const needlePct = ((st.id / 41) * 88 + 6).toFixed(1);
    const livesPips = Array.from(
      { length: 3 },
      (_, i) => `<span class="pip ${i >= save.lives ? 'used' : ''}"></span>`,
    ).join('');
    app.innerHTML = `<main class="game" data-testid="game-board">
      <aside class="rack-info"><div class="brand"><span class="mark">≋</span> RR–21</div>
        <h2>Ricochet<br><em>Radio.</em></h2><p class="subtitle">Signal pinball</p>
        <div class="panel-top"><span>STATION ${String(st.id + 1).padStart(2, '0')}</span><span>${freqFor(st.id)} MHz</span></div>
        <h3>${st.title}</h3><p>${st.note}</p>
        </aside><aside class="rack-info rack-guide"><div class="brand">OPERATOR GUIDE</div><span class="info-label">EQUIPMENT</span><p>${
          save.mode === 'daily'
            ? 'Standard circuit · Daily Signal'
            : circuits
                .filter(([n]) => save.circuits.includes(n))
                .map(([n, r]) => n + ' · ' + r)
                .join('<br>') || 'Standard circuit'
        }</p>
        <span class="info-label">CONTROLS</span><p>Drag the center to aim. Release to launch. Flip below the marked line.</p></aside>
      <header>
        <button data-testid="pause" aria-label="Pause"><span class="pause-icon" aria-hidden="true"></span></button>
        <div class="tuner-readout">
          <div class="tuner-top">
            <span class="tuner-title">${st.title}</span>
            <span class="tuner-freq">${freqFor(st.id)} MHz</span>
          </div>
          <div class="tuner-ticks"><div class="tuner-needle" style="left:${needlePct}%"></div></div>
        </div>
        <div class="score-box">
          <span class="score-label">SCORE</span><b id="score">${save.score}</b>
          <small id="mult" class="${mult > 1 ? 'hot' : ''}">GOAL ${st.target}</small>
        </div>
      </header>
      <div class="strip">
        <div class="relay-leds" aria-label="Relay sequence">
          ${st.relay
            .map((r, i) => {
              const cls = i < save.mission ? 'live' : i === save.mission ? 'next' : '';
              return `<i class="${cls}">${r + 1}</i>`;
            })
            .join('')}
        </div>
        <b id="family-status">${familyStatusText(st)}</b>
        <div class="lives-pips" aria-label="${save.lives} lives left"><small>LIVES</small>${livesPips}</div>
      </div>
      <div class="playfield-well">
        <canvas class="plate" width="720" height="1140" aria-hidden="true"></canvas>
        <canvas id="table" width="720" height="1140" aria-label="Signal pinball table"></canvas>
      </div>
      <div class="flippers">
        <button data-action="flip-left" aria-label="Left flipper"><span class="arrow-icon left" aria-hidden="true"></span> Left</button>
        <button data-action="plunger" aria-label="Launch carrier">Launch<div class="power-bar"><div class="power-fill" id="power-fill"></div></div></button>
        <button data-action="flip-right" aria-label="Right flipper"><span class="arrow-icon" aria-hidden="true"></span> Right</button>
      </div>
      ${
        paused || save.ended
          ? `<section class="overlay" role="dialog" aria-modal="true" aria-labelledby="outcome"><div class="panel-top"><span>${st.title.toUpperCase()}</span><span>${freqFor(st.id)} MHz</span></div>
              <p class="micro ${save.ended === 'won' ? 'won-tag' : ''}">${
                save.ended === 'won'
                  ? 'BROADCAST RECEIVED'
                  : save.ended === 'lost'
                    ? 'CARRIER LOST'
                    : 'AIR HELD'
              }</p>
              <h2 id="outcome">${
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
              ${award ? `<p class="near-miss won-tag">FITTED · ${award.toUpperCase()} · ${circuits.find(([n]) => n === award)?.[1]}</p>` : ''}
              <div class="overlay-stats"><div class="stat-cell"><small>LIVES</small><b>${save.lives}</b></div>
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
      sound.tune(Math.floor(st.id / 7));
      run();
    } else {
      sound.stop(!save.ended);
    }
  }
  bind();
  if (previousStation !== undefined && !save.settings.reducedMotion) {
    app
      .querySelector('.freq i')
      ?.animate(
        [{ left: 4 + (previousStation / 41) * 90 + '%' }, { left: 4 + (selected / 41) * 90 + '%' }],
        { duration: 120, easing: 'ease-out' },
      );
  }
  if (screen === 'play' && (paused || save.ended)) {
    app.querySelectorAll<HTMLElement>('.game > :not(.overlay)').forEach((el) => {
      el.inert = true;
    });
    app.querySelector<HTMLButtonElement>('[data-testid=resume]')?.focus({ preventScroll: true });
  }
  window.scrollTo(0, 0);
}

function draw() {
  const canvas = app.querySelector<HTMLCanvasElement>('#table');
  if (canvas) cabinet.draw(canvas, !!aimDrag, !hasInteracted, save.settings.reducedMotion);
}
function tick(t: number) {
  if (paused || screen !== 'play' || save.ended) return;
  const d = Math.min(50, t - last);
  last = t;
  accumulated += d;

  cabinet.advance(d);
  while (accumulated >= 1000 / 60 && !save.ended) {
    const previous = save;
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
    if (drainedCount) {
      cabinet.drain();
      sound.play('drain');
    }
    if (previous.echo === 1 && previous.mission > save.mission) sound.play('echo');
    const ordered = save.relay.slice(previous.relay.length);
    let logged = 0;
    for (const e of events) {
      if (e.type === 'relay') {
        const ball = table.balls[e.carrier],
          pos = ball.position;
        const advances = ordered[logged] === e.relay;
        sound.play(advances ? (('note' + e.relay) as Cue) : 'rail1', pos.x, advances ? 0.68 : 0.36);
        if (advances) {
          logged++;
          cabinet.hit(pos.x, pos.y, '✓ ' + (e.relay + 1));
        }
      } else {
        const label = e.type === 'gate' ? 'gate:' + e.key : e.type;
        const p = table.sensors.find((b) => b.label === label)!.position;
        const changed =
          e.type === 'gate'
            ? !previous.gateKeys.includes(e.key)
            : e.type === 'storm' || !previous.branch;
        sound.play(
          changed ? (e.type === 'gate' ? 'gate' : e.type === 'storm' ? 'storm' : 'fork') : 'rail1',
          p.x,
        );
        cabinet.hit(p.x, p.y);
      }
    }
    if (logged && save.cleanChain >= 2) sound.play('chain', 180, 0.24);
    if (save.carrierHits.length === 2 && previous.carrierHits.length < 2) sound.play('dual');
    if (save.circuits.length > previous.circuits.length) award = save.circuits.at(-1)!;
  }

  if (save.ended) {
    sound.play(save.ended === 'won' ? 'won' : 'lost');
    persist();
    render();
    return;
  }

  draw();
  const st = stationFor(save);
  const mult = Math.max(1, save.streak);
  const newHud = [save.score, save.mission, mult, save.lives, familyStatusText(st)].join('|');
  if (newHud !== hudKey) {
    hudKey = newHud;
    const scoreEl = document.querySelector('#score');
    const multEl = document.querySelector('#mult');
    if (scoreEl) scoreEl.textContent = String(save.score);
    if (multEl) {
      multEl.textContent = `GOAL ${st.target}`;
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

    app.querySelector('.lives-pips')?.setAttribute('aria-label', save.lives + ' lives left');
  }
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
    if (a === 'flip-left' || a === 'flip-right') return;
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
        const previous = selected;
        selected = Math.max(0, Math.min(save.unlocked, selected + (a === 'next' ? 1 : -1)));
        sound.play('gate', 180, 0.42);
        render(previous);
        (
          app.querySelector<HTMLButtonElement>('[data-action="' + a + '"]:enabled') ??
          app.querySelector<HTMLButtonElement>('.dial button:enabled')
        )?.focus({ preventScroll: true });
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
        cancelAim();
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
          app
            .querySelector<HTMLButtonElement>('[data-testid=pause]')
            ?.focus({ preventScroll: true });
        }
      } else if (a === 'restart') begin(save.station, save.mode);
      else if (a === 'plunger' && !paused && !save.ended) launch();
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

  if (screen === 'play')
    cancelAim = attachControls(app, table, {
      active: () => !paused && !save.ended,
      touch: () => {
        sound.unlock();
        hasInteracted = true;
      },
      flip: (left) => {
        table.flip(left);
        cabinet.flip(left);
        sound.play(left ? 'coil0' : 'coil1', left ? 50 : 310);
        const b = app.querySelector('[data-action="flip-' + (left ? 'left' : 'right') + '"]')!;
        b.classList.add('pressed');
        setTimeout(() => b.classList.remove('pressed'), 70);
        draw();
      },
      launch,
      preview: (aim) => {
        aimDrag = aim;
        const button = app.querySelector<HTMLButtonElement>('[data-action=plunger]');
        button?.classList.toggle('pressed', !!aim);
        const power = app.querySelector<HTMLElement>('#power-fill');
        if (power) power.style.width = Math.min(100, (-table.getLaunch().y / 18) * 100) + '%';
        draw();
      },
    });
}
function launch() {
  hasInteracted = true;
  const eligible = table.balls.some((b) => b.position.y > 420);
  table.plunger();
  if (eligible) sound.play('spring');
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'play' && !save.ended) {
    paused = true;
    cancelAim();
    persist();
    render();
  }
});

(window as unknown as { __radio: { state: () => Save } }).__radio = {
  state: () => ({ ...structuredClone(save), physics: table.snapshot() }),
};

window.addEventListener('pagehide', () => {
  cancelAim();
  persist();
  sound.stop();
  cancelAnimationFrame(raf);
});

registerPWA();
render();
