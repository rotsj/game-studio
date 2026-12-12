import './style.css';
import rooms from './rooms.json';
import {
  WINGS,
  validState,
  previewAction,
  firstSafeDirection,
  distanceToGoal,
  visibleThreatTiles,
  clone,
  act,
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
import type { HouseView } from './house-view';
import { HousePlanView } from './house-plan-view';
import { HouseSound } from './house-sound';
import {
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
    ['seen', 'recorded'].every(
      (k) => typeof s[k as keyof Save] === 'boolean',
    ) &&
    ['hints', 'escapes', 'falls'].every(
      (k) =>
        Number.isInteger(s[k as keyof Save]) && Number(s[k as keyof Save]) >= 0,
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

const sound = new HouseSound(data.settings);
const app = document.getElementById('app')!;

let screen = 'menu';
let back = 'menu';
let bookMode: State['mode'] = 'campaign';
let view: HouseView | undefined;
let plan: HousePlanView | undefined;
let planSelected = false;
let overrideLog = '';
let hint = '';
let worker: Worker | undefined;
let streak = 0;
let combo = 1;
let roomScore = 0;
let flashCue = '';

const button = (text: string, action: string, attrs = '') =>
  `<button type="button" data-action="${action}" ${attrs}>${text}</button>`;

const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!,
  );

const day = () =>
  Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));
const persist = () => {
  data.kernelCheckpoint = data.run ? host.save() : undefined;
  writeStored('clockwork-house-save', data);
};

const symbol = (kind: string, label = '') =>
  `<img class="instrument-icon" src="./atelier/${kind}.svg" alt="${label}">`;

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
  overrideLog = '';
  if (to === 'game' && data.run) sound.resume(data.run.room.wing);
  else sound.stop();
  render();
  window.scrollTo(0, 0);
}

function start(id = 0, mode: State['mode'] = 'campaign') {
  const seed = mode === 'daily' ? day() : DEFAULT_CLOCKWORK_SEED;
  const roomIndex =
    mode === 'daily' ? pickDailyRoomIndex(seed, rooms.length) : id;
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
    const stars =
      1 + (s.relic ? 1 : 0) + (s.undos === 0 && data.hints === 0 ? 1 : 0);
    data.stars[s.room.id] = Math.max(stars, data.stars[s.room.id]);
    data.best[s.room.id] = data.best[s.room.id]
      ? Math.min(data.best[s.room.id], s.turn)
      : s.turn;
    data.unlocked = Math.max(data.unlocked, Math.min(59, s.room.id + 1));
    data.escapes++;
    if (s.mode === 'daily') data.daily[String(s.seed)] = stars;
  } else data.falls++;
}

function input(a: Action) {
  if (!data.run || screen !== 'game') return;
  worker?.terminate();
  worker = undefined;
  const previous = data.run;
  overrideLog = '';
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
    sound.change(previous, data.run, a);
    render();
  } else {
    overrideLog =
      a === 'interact'
        ? 'Use beside a lever, or on a powered lift.'
        : a === 'chime'
          ? 'The bell is out of reach.'
          : 'The way is blocked. No beat passed.';
    app.querySelector('#game-info')!.innerHTML = info(previous);
    sound.confirm();
  }
}

function head(s: State) {
  const sight = visibleThreatTiles(s);
  const inAlert =
    s.status === 'lost' ||
    s.guards.some((g) => g.alert > 0) ||
    [0, 1, 2, 3].some((d) => {
      const x = (s.at % 7) + [0, 1, 0, -1][d];
      const y = Math.floor((s.at % 63) / 7) + [-1, 0, 1, 0][d];
      return (
        x >= 0 &&
        x < 7 &&
        y >= 0 &&
        y < 9 &&
        sight.has(Math.floor(s.at / 63) * 63 + y * 7 + x)
      );
    });
  const tempoLabel =
    flashCue || (inAlert ? 'WATCHED' : combo > 1 ? `TEMPO ×${combo}` : 'CALM');
  const objective =
    s.mode === 'workshop'
      ? 'Memory workshop'
      : s.mode === 'daily'
        ? 'Daily room'
        : 'Campaign';
  return `<header class="escapement-bar">
    <div class="room-id"><span class="eyebrow">${objective} · Room ${String(s.room.id + 1).padStart(2, '0')} / 60</span><h1>${WINGS[s.room.wing]}</h1></div>
    <div class="escapement-pills">
      <span class="beat-pill">Beat <b>${String(s.turn).padStart(2, '0')}</b><small>/ ${s.room.par}</small></span>
      <span class="alert-pill ${inAlert ? 'is-alert' : combo > 1 ? 'is-combo' : ''}">${tempoLabel}</span>
      <span class="pip-pill ${s.key ? 'found' : ''}" aria-label="Key ${s.key ? 'held' : 'missing'}">${symbol('key')}</span>
      <span class="pip-pill ${s.relic ? 'found' : ''}" aria-label="Memory ${s.relic ? 'held' : 'missing'}">${symbol('memory')}</span>
    </div>
    ${button('<i class="pause-icon" aria-hidden="true"></i>', 'pause', 'class="dial-mini" data-testid="pause" aria-label="Pause"')}
  </header>`;
}

function info(s: State) {
  const text = hint || overrideLog || s.log;
  return `<p class="dispatch" role="status">${esc(text)}</p>`;
}

function controls(s: State) {
  if (s.status !== 'active') {
    const parDiff = Math.max(0, s.room.par - s.turn);
    const parBonus =
      s.status === 'won' ? (s.turn <= s.room.par ? 100 + parDiff * 40 : 25) : 0;
    const totalScore = roomScore + parBonus;
    const nearDist = distanceToGoal(s);
    const nearText =
      nearDist <= 2
        ? `Just ${nearDist} ${nearDist === 1 ? 'step' : 'steps'} from the ${s.key ? 'door' : 'key'}.`
        : `Caught on beat ${s.turn} · ${s.key ? 'Key held' : 'Key uncollected'}.`;
    return `<section class="result milled-panel" data-testid="result">
      <span class="eyebrow">${s.status === 'won' ? 'Door unlocked' : 'Alarm tripped'}</span>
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
  const firstDir: Direction | null = showOnboarding
    ? firstSafeDirection(s)
    : null;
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
      ${button(s.lamp ? 'Lamp lit' : 'Lamp off', 'act:lamp', `class="milled-btn ${s.lamp ? 'is-lit' : ''}" data-input="lamp"`)}
      ${button('Bell', 'act:chime', 'class="milled-btn" data-input="chime" ' + (s.room.bell < 0 || s.bell ? 'disabled' : ''))}
    </div>
    <div class="watch-dial" role="group" aria-label="Pocket watch movement dial">
      ${dialTicksSvg}
      ${dirBtn('up', '↑', 'dir-n')}
      ${dirBtn('right', '→', 'dir-e')}
      ${dirBtn('down', '↓', 'dir-s')}
      ${dirBtn('left', '←', 'dir-w')}
      ${button('Wait', 'act:wait', 'class="dial-crown" data-input="wait" aria-label="Wait one beat"')}
    </div>
    <div class="gadget-col">
      ${button('Rewind', 'undo', 'class="milled-btn" data-testid="undo" ' + (!s.history.length ? 'disabled' : ''))}
      ${button('Hint', 'hint', 'class="milled-btn"')}
      <div class="score-chip milled-panel"><span>SCORE</span><strong>${roomScore}</strong></div>
    </div>
  </div>`;
}

function updateControls(s: State) {
  const dock = app.querySelector<HTMLElement>('#game-controls')!;
  const layout = [s.room.id, s.status, Number(!data.seen && s.turn === 0)].join(
    '/',
  );
  if (dock.dataset.layout !== layout || s.status !== 'active') {
    dock.innerHTML = controls(s);
    dock.dataset.layout = layout;
    return;
  }
  const lamp = dock.querySelector<HTMLButtonElement>('[data-input=lamp]')!;
  lamp.classList.toggle('is-lit', s.lamp);
  const label = s.lamp ? 'Lamp lit' : 'Lamp off';
  if (lamp.textContent !== label) lamp.textContent = label;
  dock.querySelector<HTMLButtonElement>('[data-input=chime]')!.disabled =
    s.room.bell < 0 || s.bell > 0;
  dock.querySelector<HTMLButtonElement>('[data-action=undo]')!.disabled =
    !s.history.length;
  dock.querySelector('.score-chip strong')!.textContent = String(roomScore);
}

function clearPreview() {
  view?.setPreview(-1);
  plan?.setPreview(-1);
}

function placePlanBesideCase(shell: HTMLElement) {
  const drawing = shell.querySelector<HTMLElement>('#house-plan')!;
  shell.querySelector('.display-case')!.after(drawing);
  shell.classList.remove('warming');
  return drawing;
}

async function openCabinet(canvas: HTMLCanvasElement) {
  try {
    const { HouseView } = await import('./house-view');
    if (!canvas.isConnected || !data.run) return;
    const options = { antialias: true, stencil: false, alpha: true };
    if (
      !canvas.getContext('webgl2', options) &&
      !canvas.getContext('webgl', options)
    ) {
      fallback();
      return;
    }
    view = new HouseView(canvas, fallback, () => {
      if (!canvas.isConnected) return;
      const shell = canvas.closest<HTMLElement>('.game')!;
      const drawing = placePlanBesideCase(shell);
      if (planSelected) drawing.dataset.testid = 'game-board';
      else {
        delete drawing.dataset.testid;
        canvas.dataset.testid = 'game-board';
      }
      shell.querySelector('.case-title')!.textContent = planSelected
        ? 'Floor plan'
        : 'The dollhouse';
      view?.resize();
    });
    view.update(data.run, data.settings.reducedMotion);
    if (!data.seen && data.run.turn === 0) {
      const dir = firstSafeDirection(data.run);
      if (dir) view.setOnboardingHint(previewAction(data.run, dir).target);
    }
  } catch {
    if (canvas.isConnected) fallback();
  }
}

function fallback() {
  const shell = app.querySelector<HTMLElement>('.game');
  if (!shell) return;
  view?.dispose();
  view = undefined;
  const canvas = app.querySelector('canvas');
  canvas?.remove();
  shell.classList.add('fallback');
  const element = placePlanBesideCase(shell);
  element.dataset.testid = 'game-board';
  shell.querySelector('.view-choice')?.remove();
}

function render() {
  const s = data.run;
  if (screen === 'game' && s) {
    const keyboardFocus = document.activeElement?.matches(':focus-visible');
    const focus = (
      document.activeElement as HTMLElement
    )?.closest<HTMLButtonElement>('[data-action]')?.dataset.action;
    if (!plan) {
      app.innerHTML = `<main class="game warming">
        <div id="game-head"></div>
        <section class="display-case"><div class="case-heading"><span class="case-title">The dollhouse</span><button class="view-choice" type="button" data-action="view">Floor plan</button></div>
          <div class="dollhouse"><canvas id="house-canvas" aria-label="Three dimensional clockwork room"></canvas></div>
          <p class="objective"></p></section>
        <aside id="house-plan" data-testid="game-board" class="house-plan" aria-label="Architectural plan"></aside>
        <div id="game-info"></div><div id="game-controls"></div>
      </main>`;
      const drawing = app.querySelector<HTMLElement>('#house-plan')!;
      plan = new HousePlanView(drawing);
      const canvas = app.querySelector('canvas')!;
      if (!planSelected) canvas.before(drawing);
      requestAnimationFrame(() => {
        if (canvas.isConnected) void openCabinet(canvas);
      });
    }
    const game = app.querySelector<HTMLElement>('.game')!;
    game.classList.toggle('quiet', data.settings.reducedMotion);
    game.classList.toggle('plan-selected', planSelected);
    if (view && !game.classList.contains('warming')) {
      const canvas = game.querySelector<HTMLCanvasElement>('#house-canvas')!;
      const drawing = game.querySelector<HTMLElement>('#house-plan')!;
      const [primary, secondary] = planSelected
        ? [drawing, canvas]
        : [canvas, drawing];
      primary.dataset.testid = 'game-board';
      delete secondary.dataset.testid;
    }
    game.dataset.status = s.status;
    const toggle = game.querySelector<HTMLButtonElement>('.view-choice');
    if (toggle) {
      toggle.textContent = planSelected ? 'Dollhouse' : 'Floor plan';
      toggle.setAttribute('aria-pressed', String(planSelected));
    }
    game.querySelector('.case-title')!.textContent =
      !view || game.classList.contains('warming') || planSelected
        ? 'Floor plan'
        : 'The dollhouse';
    game.querySelector('.objective')!.textContent =
      s.status === 'won'
        ? 'Room escaped'
        : s.status === 'lost'
          ? 'The alarm has sounded'
          : s.key
            ? s.mode === 'workshop' && !s.relic
              ? 'Collect the memory'
              : 'Reach the open door'
            : s.mode === 'workshop'
              ? 'Find the key and memory'
              : 'Find the brass key';
    app.querySelector('#game-head')!.innerHTML = head(s);
    app.querySelector('#game-info')!.innerHTML = info(s);
    updateControls(s);
    view?.update(s, data.settings.reducedMotion);
    plan.update(s);
    const dir =
      !data.seen && s.turn === 0 && s.status === 'active'
        ? firstSafeDirection(s)
        : null;
    const first = dir ? previewAction(s, dir).target : -1;
    view?.setOnboardingHint(first);
    plan.setOnboardingHint(first);
    wire();
    if (focus && keyboardFocus)
      app
        .querySelector<HTMLButtonElement>(`[data-action="${focus}"]`)
        ?.focus({ preventScroll: true });
    return;
  }
  plan?.dispose();
  plan = undefined;
  view?.dispose();
  view = undefined;
  app.innerHTML = `<main class="${data.settings.reducedMotion ? 'quiet' : ''}">${
    screen === 'menu'
      ? `<section class="title">
          <div class="cover"><img src="./atelier/elevation.svg" alt="The moonlit house, with a working clock above its lantern-lit windows."></div>
          <div class="title-page"><p class="eyebrow">A turn-based stealth puzzle</p>
          <h1>The Clockwork<br><span>House</span></h1>
          <p class="tagline">Wind your way through sixty rooms. Take the key and slip past the keepers, one beat at a time.</p>
          ${s ? button(`Continue · Room ${s.room.id + 1}`, 'continue', 'data-testid="continue" class="primary"') : ''}
          ${button('Enter the first room', 'new', 'data-testid="new-game" class="gold"')}
          <div class="duo">${button('Daily room', 'daily')}${button('The house map', 'book')}</div>
          ${button('Memory workshop', 'workshop')}
          <div class="duo quiet-links">${button('Settings', 'settings', 'data-testid="settings"')}${button('Credits', 'credits', 'data-testid="credits"')}</div>
          </div></section>`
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
            : `<section class="paper milled-panel"><span class="eyebrow">ORIGINAL ROOMS. ORIGINAL SECRETS.</span><h2>The Clockwork House</h2><p>An original portrait stealth puzzle made with Babylon.js. Original walnut miniatures, porcelain automata and chamber waltzes.</p><p>Progress stays on this device. Offline after installation. No ads, purchases or accounts.</p>${button('Back', 'home', 'data-testid="back"')}</section>`
  }</main>`;
  wire();
}

function wire() {
  app.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) => {
    if (b.onclick) return;
    const a = b.dataset.action!;
    if (a.startsWith('act:') && data.run && screen === 'game') {
      const actName = a.slice(4) as Action;
      const showPreview = () => {
        if (!data.run || !plan) return;
        const p = previewAction(data.run, actName);
        if (p.valid) {
          const projected = clone(data.run);
          act(projected, actName, false);
          const sight = visibleThreatTiles(projected);
          const danger = projected.status === 'lost';
          view?.setPreview(p.target, danger, p.crateTarget, sight);
          plan.setPreview(p.target, danger, p.crateTarget, sight);
        }
      };
      b.onfocus = showPreview;
      b.onblur = clearPreview;
      b.onpointerdown = showPreview;
      b.onpointerenter = showPreview;
      b.onpointerup = clearPreview;
      b.onpointerleave = clearPreview;
      b.onpointercancel = clearPreview;
    }
    b.onclick = () => {
      clearPreview();
      sound.unlock();
      if (a.startsWith('act:')) input(a.slice(4) as Action);
      else if (a.startsWith('room:')) start(Number(a.slice(5)), bookMode);
      else if (a === 'view') {
        planSelected = !planSelected;
        render();
        view?.resize();
      } else if (a === 'new') start();
      else if (a === 'daily') start(0, 'daily');
      else if (a === 'continue' || a === 'resume') go('game');
      else if (a === 'next')
        start(
          Math.min(59, data.run!.room.id + 1),
          data.run!.mode === 'workshop' ? 'workshop' : 'campaign',
        );
      else if (a === 'restart')
        start(data.run?.room.id ?? 0, data.run?.mode ?? 'campaign');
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
          overrideLog = '';
          sound.rewind(data.run.turn);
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
        worker = new Worker(new URL('./hints.ts', import.meta.url), {
          type: 'module',
        });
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
        sound.confirm();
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
