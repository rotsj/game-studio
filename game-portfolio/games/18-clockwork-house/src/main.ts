import './style.css';
import rooms from './rooms.json';
import {
  WINGS,
  validState,
  previewAction,
  firstSafeDirection,
  distanceToGoal,
  sightlineTiles,
  type State,
  type Room,
  type Action,
  type Direction,
} from './rules';
import {
  DEFAULT_CLOCKWORK_SEED,
  createClockworkHost,
  pickDailyRoomIndex,
} from './sim/kernel';
import { HouseView } from './house-view';
import { HousePlanView } from './house-plan-view';
import {
  Sound,
  defaultAudio,
  readStored,
  writeStored,
  registerPWA,
  type AudioSettings,
} from './platform';

type Save = {
  version: 1;
  run: State | null;
  stars: number[];
  best: number[];
  unlocked: number;
  settings: AudioSettings;
  seen: boolean;
  hints: number;
  recorded: boolean;
  escapes: number;
  falls: number;
  daily: Record<string, number>;
  kernelCheckpoint?: string;
};

const valid = (v: unknown): v is Save => {
  const s = v as Save;
  return (
    !!s &&
    s.version === 1 &&
    (s.run === null || validState(s.run)) &&
    Array.isArray(s.stars) &&
    s.stars.length === 60 &&
    s.stars.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
    Array.isArray(s.best) &&
    s.best.length === 60 &&
    s.best.every((n) => Number.isInteger(n) && n >= 0) &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= 0 &&
    s.unlocked < 60 &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    ) &&
    ['seen', 'recorded'].every((k) => typeof s[k as keyof Save] === 'boolean') &&
    ['hints', 'escapes', 'falls'].every(
      (k) => Number.isInteger(s[k as keyof Save]) && Number(s[k as keyof Save]) >= 0,
    ) &&
    !!s.daily &&
    Object.values(s.daily).every(Number.isFinite) &&
    (s.kernelCheckpoint === undefined || typeof s.kernelCheckpoint === 'string')
  );
};

const data = readStored<Save>(
  'clockwork-house-save',
  () => ({
    version: 1,
    run: null,
    stars: Array(60).fill(0),
    best: Array(60).fill(0),
    unlocked: 0,
    settings: defaultAudio(),
    seen: false,
    hints: 0,
    recorded: false,
    escapes: 0,
    falls: 0,
    daily: {},
  }),
  valid,
);

const host = createClockworkHost(data.run?.seed ?? DEFAULT_CLOCKWORK_SEED);
if (data.kernelCheckpoint) {
  try {
    const restored = host.load(data.kernelCheckpoint);
    if (restored.entities.run && validState(restored.entities.run)) {
      data.run = restored.entities.run;
    } else if (data.run) {
      host.boot(data.run.seed);
      host.dispatch({ type: 'HYDRATE_RUN', payload: { state: data.run } });
    }
  } catch {
    if (data.run) {
      host.boot(data.run.seed);
      host.dispatch({ type: 'HYDRATE_RUN', payload: { state: data.run } });
    }
  }
} else if (data.run) {
  host.boot(data.run.seed);
  host.dispatch({ type: 'HYDRATE_RUN', payload: { state: data.run } });
}

const sound = new Sound(data.settings, [146.83, 174.61, 220, 164.81, 130.81, 174.61], 'triangle');
const app = document.getElementById('app')!;

let screen = 'menu';
let back = 'menu';
let bookMode: State['mode'] = 'campaign';
let view: HouseView | HousePlanView | undefined;
let hint = '';
let worker: Worker | undefined;
let streak = 0;
let combo = 1;
let roomScore = 0;
let flashCue = '';

const button = (text: string, action: string, attrs = '') =>
  `<button type="button" data-action="${action}" ${attrs}>${text}</button>`;

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const day = () => Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));
const persist = () => {
  data.kernelCheckpoint = data.run ? host.save() : undefined;
  writeStored('clockwork-house-save', data);
};

const webglAvailable = () => {
  const canvas = document.createElement('canvas');
  try {
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
};

// Strict 5-color LUT cover illustration (#141d1c, #212f2d, #f2e7d0, #d49a3a, #c94438)
const cover = `<svg viewBox="0 0 380 300" aria-hidden="true">
  <path fill="#212f2d" d="M44 286V86L190 12 336 86V286Z" stroke="#d49a3a" stroke-opacity="0.35" stroke-width="1.5"/>
  <path fill="#141d1c" d="M74 114H306V286H74Z"/>
  <path fill="#212f2d" d="M94 132H170V198H94ZM210 132H286V198H210ZM94 214H170V274H94ZM210 214H286V274H210Z"/>
  <circle cx="190" cy="74" r="42" fill="#212f2d" stroke="#d49a3a" stroke-width="2.5"/>
  <circle cx="190" cy="74" r="33" fill="#141d1c" stroke="#d49a3a" stroke-opacity="0.4" stroke-width="1" stroke-dasharray="2 5"/>
  <path d="M190 49V74L211 86" fill="none" stroke="#f2e7d0" stroke-width="4" stroke-linecap="round"/>
  <path d="M62 206H318M190 114V284" fill="none" stroke="#d49a3a" stroke-opacity="0.45" stroke-width="4"/>
  <path fill="#d49a3a" d="M225 274L234 236H248L259 274Z"/>
  <circle cx="241" cy="229" r="10" fill="#f2e7d0"/>
  <path fill="#c94438" d="M231 236H251V243H231Z"/>
  <circle cx="268" cy="252" r="6" fill="#f2e7d0"/>
  <path fill="#c94438" d="M113 188V166L127 154 142 167V188Z"/>
  <circle cx="127" cy="166" r="4" fill="#d49a3a"/>
  <circle cx="248" cy="165" r="11" fill="none" stroke="#d49a3a" stroke-width="3"/>
  <path d="M248 176V190M248 184H256" stroke="#d49a3a" stroke-width="3" stroke-linecap="round"/>
</svg>`;

const dialTicksSvg = `<svg class="dial-ticks" viewBox="0 0 220 220" aria-hidden="true">
  <circle cx="110" cy="110" r="103" fill="none" stroke="#d49a3a" stroke-opacity="0.35" stroke-width="1.2"/>
  <circle cx="110" cy="110" r="95" fill="none" stroke="#d49a3a" stroke-opacity="0.28" stroke-width="4" stroke-dasharray="1.5 10.9"/>
  <circle cx="110" cy="110" r="56" fill="none" stroke="#d49a3a" stroke-opacity="0.22" stroke-width="1"/>
</svg>`;

const ghostHandSvg = `<span class="ghost-hand" aria-hidden="true"><svg viewBox="0 0 32 32" width="26" height="26"><circle cx="16" cy="12" r="7" fill="#f2e7d0" fill-opacity="0.9"/><path d="M16 19v8M11 23l5-4 5 4" stroke="#d49a3a" stroke-width="2" fill="none" stroke-linecap="round"/></svg></span>`;

function resetCombo() {
  streak = 0;
  combo = 1;
  roomScore = 0;
  flashCue = '';
}

function go(to: string) {
  screen = to;
  hint = '';
  worker?.terminate();
  worker = undefined;
  if (to === 'game') sound.resume();
  else sound.stop();
  render();
  window.scrollTo(0, 0);
}

function start(id = 0, mode: State['mode'] = 'campaign') {
  const seed = mode === 'daily' ? day() : DEFAULT_CLOCKWORK_SEED;
  const roomIndex = mode === 'daily' ? pickDailyRoomIndex(seed, rooms.length) : id;
  host.boot(seed);
  const result = host.dispatch({
    type: 'START_RUN',
    payload: { room: rooms[roomIndex] as Room, mode, seed },
  });
  data.run = result.snapshot.entities.run;
  data.hints = 0;
  data.recorded = false;
  resetCombo();
  persist();
  sound.unlock();
  go('game');
}

function settle() {
  const s = data.run!;
  if (s.status === 'active' || data.recorded) return;
  data.recorded = true;
  if (s.status === 'won') {
    const stars = 1 + (s.relic ? 1 : 0) + (s.undos === 0 && data.hints === 0 ? 1 : 0);
    data.stars[s.room.id] = Math.max(stars, data.stars[s.room.id]);
    data.best[s.room.id] = data.best[s.room.id] ? Math.min(data.best[s.room.id], s.turn) : s.turn;
    data.unlocked = Math.max(data.unlocked, Math.min(59, s.room.id + 1));
    data.escapes++;
    if (s.mode === 'daily') data.daily[String(s.seed)] = stars;
  } else data.falls++;
}

function input(a: Action) {
  if (!data.run || screen !== 'game') return;
  worker?.terminate();
  worker = undefined;
  const prevKey = data.run.key;
  const prevRelic = data.run.relic;
  const preview = previewAction(data.run, a);
  const result = host.dispatch({ type: 'STEP', payload: { action: a } });
  if (result.events.length > 0 && result.snapshot.entities.run) {
    data.run = result.snapshot.entities.run;
    if (!data.seen) data.seen = true;
    hint = '';
    flashCue = '';
    if (data.run.status === 'active') {
      streak++;
      const gainedKey = !prevKey && data.run.key;
      const gainedRelic = !prevRelic && data.run.relic;
      if (preview.closeShave || gainedKey || gainedRelic) {
        combo = Math.min(4, combo + 1);
        flashCue = gainedRelic
          ? `MEMORY · ×${combo}`
          : gainedKey
            ? `KEY · ×${combo}`
            : `CLOSE SHAVE · ×${combo}`;
      } else {
        combo = Math.min(4, 1 + Math.floor(streak / 3));
      }
      roomScore += 25 * combo;
    }
    settle();
    persist();
    sound.unlock();
    if (data.run.status === 'lost') {
      sound.tone(73.42, 0.22, 0.09);
    } else if (data.run.status === 'won') {
      sound.chime(combo + 4, 246.94);
    } else {
      sound.chime(streak % 12, 196);
    }
    render();
  }
}

function head(s: State) {
  const sight = sightlineTiles(s);
  const inAlert =
    s.status === 'lost' ||
    s.guards.some((g) => g.alert > 0) ||
    [0, 1, 2, 3].some((d) => {
      const x = (s.at % 7) + [0, 1, 0, -1][d];
      const y = Math.floor((s.at % 63) / 7) + [-1, 0, 1, 0][d];
      return x >= 0 && x < 7 && y >= 0 && y < 9 && sight.has(Math.floor(s.at / 63) * 63 + y * 7 + x);
    });
  const tempoLabel = flashCue || (inAlert ? 'WATCHED' : combo > 1 ? `TEMPO ×${combo}` : 'CALM');
  return `<header class="escapement-bar">
    <div class="room-id">
      <span class="eyebrow">${WINGS[s.room.wing].toUpperCase()}</span>
      <strong>${String(s.room.id + 1).padStart(2, '0')}<small> / 60</small></strong>
    </div>
    <div class="escapement-pills">
      <span class="beat-pill">BEAT <b>${String(s.turn).padStart(2, '0')}</b><small>/${s.room.par}</small></span>
      <span class="alert-pill ${inAlert ? 'is-alert' : combo > 1 ? 'is-combo' : ''}">${tempoLabel}</span>
      <span class="pip-pill ${s.key ? 'found' : ''}" aria-label="Key">${s.key ? '◆' : '◇'}</span>
      <span class="pip-pill ${s.relic ? 'found' : ''}" aria-label="Memory">${s.relic ? '✦' : '✧'}</span>
    </div>
    ${button('Ⅱ', 'pause', 'class="dial-mini" data-testid="pause" aria-label="Pause"')}
  </header>`;
}

function info(s: State) {
  const text = hint || s.log;
  return `<p class="dispatch" role="status">${esc(text)}</p>`;
}

function controls(s: State) {
  if (s.status !== 'active') {
    const parDiff = Math.max(0, s.room.par - s.turn);
    const parBonus = s.status === 'won' ? (s.turn <= s.room.par ? 100 + parDiff * 40 : 25) : 0;
    const totalScore = roomScore + parBonus;
    const nearDist = distanceToGoal(s);
    const nearText =
      nearDist <= 2
        ? `Just ${nearDist} ${nearDist === 1 ? 'step' : 'steps'} from the ${s.key ? 'door' : 'key'}.`
        : `Caught on beat ${s.turn} · ${s.key ? 'Key held' : 'Key uncollected'}.`;
    return `<section class="result milled-panel" data-testid="result">
      <span class="eyebrow">${s.status === 'won' ? 'ESCAPEMENT SEALED' : 'ALARM TRIPPED'}</span>
      <h2>${s.status === 'won' ? (s.room.id === 59 ? 'The last door opens.' : 'One room quieter.') : 'Hold your breath.'}</h2>
      <p class="result-meta">${
        s.status === 'won'
          ? `Beat ${s.turn} / Par ${s.room.par} · ${s.relic ? 'Memory recovered' : 'Memory left'} · Score ${totalScore}`
          : nearText
      }</p>
      <div class="result-actions">
        ${s.status === 'won' && s.room.id < 59 ? button('Through the next door →', 'next', 'class="primary" data-testid="next-room"') : ''}
        ${s.status === 'lost' ? button('↶ Turn back one beat', 'undo', 'data-testid="undo" class="primary"') : ''}
        ${button('Begin this room again', 'restart', 'data-testid="restart"')}
        ${button('The house map', 'book')}
      </div>
      ${s.status === 'won' && s.room.id === 59 ? '<p class="epilogue">At dawn, the machinery stops listening. Sixty rooms keep the shape of your footsteps.</p>' : ''}
    </section>`;
  }

  const showOnboarding = !data.seen && s.turn === 0;
  const firstDir: Direction | null = showOnboarding ? firstSafeDirection(s) : null;
  const dirBtn = (dir: Direction, label: string, cls: string) => {
    const isTarget = firstDir === dir;
    return button(
      `${label}${isTarget ? ghostHandSvg : ''}`,
      `act:${dir}`,
      `class="dial-dir ${cls}${isTarget ? ' onboarding-target' : ''}" data-input="${dir}" aria-label="Step ${dir}"`,
    );
  };

  return `<div class="cockpit">
    <div class="gadget-col">
      ${button('Use', 'act:interact', 'class="milled-btn" data-input="interact" aria-label="Use switch or lift"')}
      ${button(s.lamp ? 'Lamp ●' : 'Lamp ○', 'act:lamp', `class="milled-btn ${s.lamp ? 'is-lit' : ''}" data-input="lamp"`)}
      ${button('Bell', 'act:chime', 'class="milled-btn" data-input="chime" ' + (s.room.bell < 0 || s.bell ? 'disabled' : ''))}
    </div>
    <div class="watch-dial" role="group" aria-label="Pocket watch movement dial">
      ${dialTicksSvg}
      ${dirBtn('up', '↑', 'dir-n')}
      ${dirBtn('right', '→', 'dir-e')}
      ${dirBtn('down', '↓', 'dir-s')}
      ${dirBtn('left', '←', 'dir-w')}
      ${button('⏱', 'act:wait', 'class="dial-crown" data-input="wait" aria-label="Wait one beat"')}
    </div>
    <div class="gadget-col">
      ${button('↶ Beat', 'undo', 'class="milled-btn" data-testid="undo" ' + (!s.history.length ? 'disabled' : ''))}
      ${button('Hint', 'hint', 'class="milled-btn"')}
      <div class="score-chip milled-panel"><span>SCORE</span><strong>${roomScore}</strong></div>
    </div>
  </div>`;
}

function syncOnboardingCue(s: State) {
  if (!view) return;
  if (!data.seen && s.turn === 0 && s.status === 'active') {
    const dir = firstSafeDirection(s);
    if (dir) {
      const p = previewAction(s, dir);
      view.setOnboardingHint(p.valid ? p.target : -1);
      return;
    }
  }
  view.setOnboardingHint(-1);
}

function render() {
  const s = data.run;
  if (screen === 'game' && s) {
    if (!view || !app.querySelector('#house-canvas')) {
      view?.dispose();
      app.innerHTML =
        '<main class="game"><div id="game-head"></div><div class="dollhouse"><canvas id="house-canvas" data-testid="game-board" aria-label="Three dimensional clockwork room"></canvas></div><div id="game-info"></div><div id="game-controls"></div></main>';
      if (webglAvailable())
        try {
          view = new HouseView(app.querySelector('canvas')!);
        } catch {}
      if (!view) {
        const dollhouse = app.querySelector<HTMLElement>('.dollhouse')!;
        dollhouse.innerHTML =
          '<div id="house-plan" class="house-plan" data-testid="game-board"></div>';
        view = new HousePlanView(dollhouse.querySelector('#house-plan')!);
      }
    }
    app.querySelector('#game-head')!.innerHTML = head(s);
    app.querySelector('#game-info')!.innerHTML = info(s);
    app.querySelector('#game-controls')!.innerHTML = controls(s);
    view.update(s, data.settings.reducedMotion);
    syncOnboardingCue(s);
    wire();
    return;
  }
  view?.dispose();
  view = undefined;
  app.innerHTML = `<main class="${data.settings.reducedMotion ? 'quiet' : ''}">${
    screen === 'menu'
      ? `<section class="title">
          <p class="eyebrow">BRASS HOROLOGY · 60 WATCHFUL ROOMS</p>
          <h1>THE CLOCKWORK<br><span>HOUSE</span></h1>
          <div class="cover">${cover}</div>
          <p class="tagline">Step to the escapement’s rhythm. Slip past keepers, turn brass switches, and escape unseen.</p>
          ${s ? button(`Continue · Room ${s.room.id + 1}`, 'continue', 'data-testid="continue" class="primary"') : ''}
          ${button('Enter the first room', 'new', 'data-testid="new-game" class="gold"')}
          <div class="duo">${button('Daily room', 'daily')}${button('The house map', 'book')}</div>
          ${button('Memory workshop', 'workshop')}
          <div class="duo">${button('Settings', 'settings', 'data-testid="settings"')}${button('Credits', 'credits', 'data-testid="credits"')}</div>
          <p class="fine">60 rooms · 6 wings · offline PWA</p>
        </section>`
      : screen === 'pause'
        ? `<section class="paper milled-panel"><span class="eyebrow">BETWEEN TWO TICKS</span><h2>Nothing moves<br>without you.</h2>${button('Return to the room', 'resume', 'data-testid="resume" class="gold"')}${button('Restart this room', 'restart', 'data-testid="restart"')}${button('Settings', 'settings', 'data-testid="settings"')}${button('Leave the house', 'home')}</section>`
        : screen === 'settings'
          ? `<section class="paper milled-panel"><span class="eyebrow">THE QUIET CONTROLS</span><h2>Make room<br>for silence.</h2>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label class="toggle">${k === 'music' ? 'Clockwork lullaby' : k === 'sfx' ? 'Footsteps and mechanisms' : 'Reduced motion'}<input type="checkbox" data-setting="${k}" data-testid="${k}" ${data.settings[k] ? 'checked' : ''}></label>`).join('')}${button('Back', 'back', 'data-testid="back"')}</section>`
          : screen === 'book'
            ? `<section class="paper milled-panel"><span class="eyebrow">${bookMode === 'workshop' ? 'THE MEMORY WORKSHOP' : 'SIX WINGS OF A WATCHFUL HOUSE'}</span><h2>${bookMode === 'workshop' ? 'Leave nothing<br>forgotten.' : 'Follow the<br>brass thread.'}</h2><p>${data.stars.reduce((a, b) => a + b, 0)}/180 stars · ${data.escapes} escapes · ${data.falls} captures</p>${bookMode === 'workshop' ? '<p>Workshop rules require both the key and the hidden memory before the door opens.</p>' : ''}${WINGS.map(
                (name, w) =>
                  `<h3>${w + 1}. ${name}</h3><div class="room-grid">${rooms
                    .filter((r) => r.wing === w)
                    .map((r) =>
                      button(
                        `${r.id + 1}<small>${'★'.repeat(data.stars[r.id]) || '·'}</small>`,
                        `room:${r.id}`,
                        `data-room="${r.id}" ${r.id > data.unlocked ? 'disabled' : ''}`,
                      ),
                    )
                    .join('')}</div>`,
              ).join(
                '',
              )}<p>${Object.keys(data.daily).length} daily rooms recorded.</p>${button('Back to the threshold', 'home', 'data-testid="back"')}</section>`
            : `<section class="paper milled-panel"><span class="eyebrow">ORIGINAL ROOMS. ORIGINAL SECRETS.</span><h2>The Clockwork House</h2><p>An original portrait stealth puzzle made with Babylon.js. Brass horology, verdigris slate, and turn-based escapement stealth.</p><p>Progress stays on this device. Offline after installation. No ads, purchases or accounts.</p>${button('Back', 'home', 'data-testid="back"')}</section>`
  }</main>`;
  wire();
}

function wire() {
  app.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) => {
    const a = b.dataset.action!;
    if (a.startsWith('act:') && data.run && screen === 'game') {
      const actName = a.slice(4) as Action;
      const showPreview = () => {
        if (!data.run || !view) return;
        const p = previewAction(data.run, actName);
        if (p.valid) view.setPreview(p.target, p.dangerous, p.crateTarget);
      };
      const clearPreview = () => view?.setPreview(-1, false, -1);
      b.onpointerdown = showPreview;
      b.onpointerenter = showPreview;
      b.onpointerup = clearPreview;
      b.onpointerleave = clearPreview;
      b.onpointercancel = clearPreview;
    }
    b.onclick = () => {
      view?.setPreview(-1, false, -1);
      sound.unlock();
      if (a.startsWith('act:')) input(a.slice(4) as Action);
      else if (a.startsWith('room:')) start(Number(a.slice(5)), bookMode);
      else if (a === 'new') start();
      else if (a === 'daily') start(0, 'daily');
      else if (a === 'continue' || a === 'resume') go('game');
      else if (a === 'next')
        start(
          Math.min(59, data.run!.room.id + 1),
          data.run!.mode === 'workshop' ? 'workshop' : 'campaign',
        );
      else if (a === 'restart') start(data.run?.room.id ?? 0, data.run?.mode ?? 'campaign');
      else if (a === 'settings') {
        back = screen;
        go('settings');
      } else if (a === 'back') go(back);
      else if (a === 'home') go('menu');
      else if (a === 'book' || a === 'workshop') {
        bookMode = a === 'workshop' ? 'workshop' : 'campaign';
        go('book');
      } else if (a === 'undo' && data.run) {
        const result = host.dispatch({ type: 'UNDO', payload: {} });
        if (result.events.length > 0 && result.snapshot.entities.run) {
          data.run = result.snapshot.entities.run;
          data.recorded = false;
          streak = Math.max(0, streak - 1);
          combo = 1;
          flashCue = '';
          persist();
          render();
        }
      } else if (a === 'hint' && data.run) {
        hint = 'Listening for a way through…';
        render();
        worker?.terminate();
        worker = new Worker(new URL('./hints.ts', import.meta.url), { type: 'module' });
        worker.onmessage = (e) => {
          hint = e.data
            ? `Try ${e.data === 'interact' ? 'Use' : e.data}.`
            : 'No route found. Rewind a beat.';
          if (e.data) data.hints++;
          persist();
          render();
          worker?.terminate();
          worker = undefined;
        };
        worker.postMessage(data.run);
      } else go(a);
    };
  });

  app.querySelectorAll<HTMLInputElement>('[data-setting]').forEach(
    (i) =>
      (i.onchange = () => {
        data.settings[i.dataset.setting as keyof AudioSettings] = i.checked;
        sound.settings = data.settings;
        persist();
        sound.unlock();
        sound.tone(196);
      }),
  );
}

addEventListener('resize', () => view?.resize());
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'game') {
    persist();
    go('pause');
  }
});
document.addEventListener('keydown', (e) => {
  const keys: Record<string, Action> = {
    ArrowUp: 'up',
    ArrowRight: 'right',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ' ': 'wait',
    e: 'interact',
    l: 'lamp',
    b: 'chime',
  };
  if (screen === 'game' && keys[e.key]) {
    e.preventDefault();
    input(keys[e.key]);
  }
});

render();
registerPWA();
