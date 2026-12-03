import './style.css';
import rooms from './rooms.json';
import {
  WINGS,
  GUARDS,
  newGame,
  act,
  undo,
  validState,
  type State,
  type Room,
  type Action,
} from './rules';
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
    Object.values(s.daily).every(Number.isFinite)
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
const sound = new Sound(data.settings, [146.83, 174.61, 220, 164.81, 130.81, 174.61], 'triangle');
const app = document.getElementById('app')!;
let screen = 'menu',
  back = 'menu',
  lesson = false,
  bookMode: State['mode'] = 'campaign',
  view: HouseView | HousePlanView | undefined,
  hint = '',
  worker: Worker | undefined;
const button = (text: string, action: string, attrs = '') =>
  `<button data-action="${action}" ${attrs}>${text}</button>`;
const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const day = () => Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));
const persist = () => writeStored('clockwork-house-save', data);
const webglAvailable = () => {
  const canvas = document.createElement('canvas');
  try {
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
};
const cover = `<svg viewBox="0 0 380 350" aria-hidden="true"><path fill="#183a43" d="M40 332V90L190 9 340 90V332Z"/><path fill="#2d6870" d="M72 120H308V332H72Z"/><path fill="#102e37" d="M93 139H171V214H93ZM210 139H288V214H210ZM93 237H171V312H93ZM210 237H288V312H210Z"/><circle cx="191" cy="79" r="48" fill="#bd9343"/><circle cx="191" cy="79" r="37" fill="#153e48"/><path d="M191 51V79L215 93" fill="none" stroke="#ebcc77" stroke-width="6"/><path d="M58 226H321M181 123V330" fill="none" stroke="#bd9343" stroke-width="9"/><path fill="#d0aa3e" d="M222 312L232 268H250L264 312Z"/><circle cx="241" cy="261" r="12" fill="#dbba8e"/><path fill="#a84135" d="M229 268H252V277H229Z"/><path fill="#e8c356" d="M267 281H278V298H267Z"/><path fill="#a74938" d="M111 202V177L126 163 143 178V202Z"/><circle cx="127" cy="177" r="4" fill="#f8d36b"/><path fill="#c19240" d="M235 158H244V185H235ZM230 182H253V189H230Z"/></svg>`;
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
  const seed = mode === 'daily' ? day() : 73;
  data.run = newGame(rooms[mode === 'daily' ? seed % 60 : id] as Room, mode, seed);
  data.hints = 0;
  data.recorded = false;
  persist();
  sound.unlock();
  go(data.seen ? 'game' : 'tutorial');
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
  if (act(data.run, a)) {
    hint = '';
    settle();
    persist();
    sound.unlock();
    sound.tone(
      data.run.status === 'lost' ? 73.42 : data.run.status === 'won' ? 293.66 : 146.83,
      0.16,
    );
    render();
  }
}
function head(s: State) {
  return `<header><div><span class="eyebrow">${WINGS[s.room.wing]}</span><strong>ROOM ${String(s.room.id + 1).padStart(2, '0')} <small>/ 60</small></strong></div>${button('Ⅱ', 'pause', 'data-testid="pause" aria-label="Pause"')}</header><div class="room-status"><span>BEAT <b>${s.turn}</b></span><span class="${s.key ? 'found' : ''}">KEY ${s.key ? '◆' : '◇'}</span><span class="${s.relic ? 'found' : ''}">MEMORY ${s.relic ? '◆' : '◇'}</span></div>`;
}
function info(s: State) {
  return `<p class="objective">${s.mode === 'workshop' ? 'Recover the memory and key, then reach the door.' : 'Find the brass key. Reach the next door.'}</p><p class="dispatch" role="status">${esc(s.log)}</p>${s.room.guards.map((g) => `<p class="guard-note">${GUARDS[g.kind]}</p>`).join('')}<div class="legend"><span>▣ crate → brass plate</span><span>✦ switch → gate / lift</span><span>red floor → sightline</span></div>`;
}
function controls(s: State) {
  return s.status === 'active'
    ? `<div class="directions">${(['up', 'right', 'down', 'left'] as Action[]).map((a, i) => button(['↑', '→', '↓', '←'][i], `act:${a}`, `data-input="${a}" aria-label="Step ${a}"`)).join('')}</div><div class="mechanisms">${button('Wait', 'act:wait', 'data-input="wait"')}${button('Use / lift', 'act:interact', 'data-input="interact"')}${button(s.lamp ? 'Close lamp' : 'Open lamp', 'act:lamp', 'data-input="lamp"')}${button('Ring bell', 'act:chime', 'data-input="chime" ' + (s.room.bell < 0 || s.bell ? 'disabled' : ''))}</div><div class="duo tools">${button('↶ Rewind', 'undo', 'data-testid="undo" ' + (!s.history.length ? 'disabled' : ''))}${button('A whispered hint', 'hint')}</div><p class="hint">${hint || 'The house moves only when you do.'}</p>`
    : `<section class="result" data-testid="result"><span class="eyebrow">${s.status === 'won' ? 'A DOOR REMEMBERS YOU' : 'THE HOUSE HEARD YOU'}</span><h2>${s.status === 'won' ? (s.room.id === 59 ? 'The last door opens.' : 'One room quieter.') : 'Hold your breath.'}</h2><p>${s.status === 'won' ? `${s.turn} beats · ${s.relic ? 'memory recovered' : 'memory left behind'} · ${s.undos} rewinds` : 'Read the red sightline and the keeper’s next beat. Rewind to try another approach.'}</p>${s.status === 'won' && s.room.id < 59 ? button('Through the next door →', 'next', 'class="primary" data-testid="next-room"') : ''}${s.status === 'lost' ? button('Turn back one beat', 'undo', 'data-testid="undo" class="primary"') : ''}${button('Begin this room again', 'restart', 'data-testid="restart"')}${button('The house map', 'book')}${s.status === 'won' && s.room.id === 59 ? '<p class="epilogue">At dawn, the machinery stops listening. Sixty rooms keep the shape of your footsteps. You leave the lantern burning for whoever comes next.</p>' : ''}</section>`;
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
    wire();
    return;
  }
  view?.dispose();
  view = undefined;
  app.innerHTML = `<main class="${data.settings.reducedMotion ? 'quiet' : ''}">${
    screen === 'menu'
      ? `<section class="title"><p class="eyebrow">EVERY ROOM HAS A SECRET RHYTHM</p><h1>THE CLOCKWORK<br><span>HOUSE</span></h1><div class="cover">${cover}</div><p class="tagline">Move through guarded rooms one step at a time. Watch the patrols, use switches and reach the exit unseen.</p>${s ? button(`Continue · room ${s.room.id + 1}`, 'continue', 'data-testid="continue" class="primary"') : ''}${button('Start the first room', 'new', 'data-testid="new-game" class="gold"')}<div class="duo">${button('Daily room', 'daily')}${button('The house map', 'book')}</div>${button('Memory workshop', 'workshop')}<div class="duo">${button('Settings', 'settings', 'data-testid="settings"')}${button('Credits', 'credits', 'data-testid="credits"')}</div><p class="fine">60 rooms · 6 wings · no purchases</p></section>`
      : screen === 'tutorial'
        ? `<section class="paper"><span class="eyebrow">LISTEN BEFORE YOU STEP</span><h2>The house takes<br>one turn with you.</h2><p>Move one tile at a time. Push a crate onto its brass plate to hold a door open. Use a switch from the same or neighboring tile. Stand on a powered lift and use it to change floors.</p><div class="practice"><span>▣</span><span>${lesson ? '▣' : '◇'}</span><span>${lesson ? 'OPEN' : 'CLOSED'}</span></div>${button(lesson ? 'The plate holds. The door opens.' : 'Practice: push onto the brass plate', 'lesson', 'data-action="lesson"')}<p>Red tiles show a keeper’s sightline. Wait for its rhythm, close your lamp in shadows, or ring a bell to distract a Listener. Your lamp must be open to collect a key or memory.</p><p>Reach the door with the key. Rewind freely; a memory and an unassisted escape earn three stars.</p>${button('Keep the lantern low', 'tutorial', 'data-testid="tutorial-start" class="gold" ' + (lesson ? '' : 'disabled'))}</section>`
        : screen === 'pause'
          ? `<section class="paper"><span class="eyebrow">BETWEEN TWO TICKS</span><h2>Nothing moves<br>without you.</h2>${button('Return to the room', 'resume', 'data-testid="resume" class="gold"')}${button('Restart this room', 'restart', 'data-testid="restart"')}${button('Settings', 'settings', 'data-testid="settings"')}${button('Leave the house', 'home')}</section>`
          : screen === 'settings'
            ? `<section class="paper"><span class="eyebrow">THE QUIET CONTROLS</span><h2>Make room<br>for silence.</h2>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label class="toggle">${k === 'music' ? 'Clockwork lullaby' : k === 'sfx' ? 'Footsteps and mechanisms' : 'Reduced motion'}<input type="checkbox" data-setting="${k}" data-testid="${k}" ${data.settings[k] ? 'checked' : ''}></label>`).join('')}${button('Back', 'back', 'data-testid="back"')}</section>`
            : screen === 'book'
              ? `<section class="paper"><span class="eyebrow">${bookMode === 'workshop' ? 'THE MEMORY WORKSHOP' : 'SIX WINGS OF A WATCHFUL HOUSE'}</span><h2>${bookMode === 'workshop' ? 'Leave nothing<br>forgotten.' : 'Follow the<br>brass thread.'}</h2><p>${data.stars.reduce((a, b) => a + b, 0)}/180 stars · ${data.escapes} escapes · ${data.falls} captures</p>${bookMode === 'workshop' ? '<p>Workshop rules require both the key and the hidden memory before the door opens. Each memory changes the route.</p>' : ''}${WINGS.map(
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
              : `<section class="paper"><span class="eyebrow">ORIGINAL ROOMS. ORIGINAL SECRETS.</span><h2>The Clockwork House</h2><p>An original portrait puzzle adventure made with Babylon.js. Deep teal rooms, brass mechanisms, ember danger and a little yellow lantern follow the dollhouse readability of Very Little Nightmares.</p><p>All geometry, room layouts, character silhouettes, writing and music sequences were created for this game. No reference art, characters or levels are used.</p><p>Progress stays on this device. Offline after installation. No ads, purchases or accounts.</p>${button('Back', 'home', 'data-testid="back"')}</section>`
  }</main>`;
  wire();
}
function wire() {
  app.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(
    (b) =>
      (b.onclick = () => {
        const a = b.dataset.action!;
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
        else if (a === 'lesson') {
          lesson = true;
          render();
          sound.tone(220);
        } else if (a === 'tutorial') {
          data.seen = true;
          persist();
          go('game');
        } else if (a === 'settings') {
          back = screen;
          go('settings');
        } else if (a === 'back') go(back);
        else if (a === 'home') go('menu');
        else if (a === 'book' || a === 'workshop') {
          bookMode = a === 'workshop' ? 'workshop' : 'campaign';
          go('book');
        } else if (a === 'undo' && data.run) {
          if (undo(data.run)) {
            data.recorded = false;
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
              ? `Try ${e.data === 'interact' ? 'Use / lift' : e.data}. There is a complete route from this beat.`
              : 'No route found within the search budget. Rewind a few steps.';
            if (e.data) data.hints++;
            persist();
            render();
            worker?.terminate();
            worker = undefined;
          };
          worker.postMessage(data.run);
        } else go(a);
      }),
  );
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
