import './style.css';
import { RECIPES, SHIFTS, legalActions, isOpen, type Action, type Station } from './rules';
import { KERNEL_STORAGE_KEY, createSaffronHost, tryLoadSaffronHost } from './sim/kernel';
import {
  load,
  persist,
  earn,
  equip,
  GEAR,
  daySeed,
  dailyShifts,
  type Active,
  type Gear,
} from './session';
import { registerPWA } from './platform';
import { Sound } from './audio';
import { service, actionCall, score, type Call } from './service';
import { patch } from './reconcile';
import { dish, shopArt, mark } from './art';

const save = load(),
  root = document.querySelector<HTMLDivElement>('#app')!;
const sound = new Sound(save.settings);
let call: Call | undefined;
let renderedView = '';

function readKernelCheckpoint(): string | null {
  try {
    return localStorage.getItem(KERNEL_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeKernelCheckpoint(serialized?: string) {
  try {
    if (serialized) localStorage.setItem(KERNEL_STORAGE_KEY, serialized);
    else localStorage.removeItem(KERNEL_STORAGE_KEY);
  } catch {
    /* Storage errors are already surfaced by persist(save). */
  }
}

const kernelHost = tryLoadSaffronHost(readKernelCheckpoint(), save.active?.game);
let practiceHost: ReturnType<typeof createSaffronHost> | undefined;

function persistAll() {
  persist(save);
  writeKernelCheckpoint(save.active ? kernelHost.save() : undefined);
}

let view = 'home',
  paused = false,
  selected = -1,
  guideDismissed = false,
  result = { day: '', score: 0 };

const stations: Station[] = ['grill', 'oven', 'pot'],
  today = () => new Date().toISOString().slice(0, 10),
  current = () => (view === 'lesson' ? practiceHost!.getState().entities : save.active!.game);

const gearNames: Record<Gear, string> = {
  warming: 'Warming Lamp',
  bell: 'Service Bell',
  sharp: 'Chef’s Knife',
  backup: 'Backup Burner',
};
const gearTips: Record<Gear, string> = {
  warming: '+2 beats before a ready dish burns.',
  bell: '+2 beats to every guest deadline.',
  sharp: '-1 beat cook time (min 1 beat).',
  backup: '1 free cook through a station blackout.',
};
function make(id: number, mode: Active['mode'], carry?: Active): Active {
  const day = carry?.day ?? today();
  const seed =
    mode === 'daily'
      ? daySeed(day) + id
      : mode === 'endless'
        ? daySeed(day) + (carry?.chain ?? 0) * 7919
        : id + 1;
  kernelHost.dispatch({
    type: 'START_SHIFT',
    payload: {
      shiftNumber: id + 1,
      seed,
      loadout: mode === 'daily' ? [] : save.equipped,
      mode: mode === 'endless' ? 'endless' : 'career',
    },
  });
  return {
    game: kernelHost.getState().entities,
    mode,
    day,
    index: carry?.index ?? 0,
    total: carry?.total ?? 0,
    chain: carry?.chain ?? 0,
    credited: false,
  };
}

function begin(mode: Active['mode'], id = 0) {
  sound.unlock();
  void sound.cue('open');
  call = undefined;
  save.active = make(mode === 'daily' ? dailyShifts(today())[0] : id, mode);
  view = 'play';
  paused = false;
  selected = -1;
  guideDismissed = false;
  persistAll();
  render();
}

function runAction(action: Action) {
  if (paused || current().status !== 'playing') return;
  const host = view === 'lesson' ? practiceHost! : kernelHost;
  const before = host.getState().entities;
  host.dispatch({ type: 'ACT', payload: { action } });
  const next = host.getState().entities;
  if (before === next) return;
  if (view !== 'lesson') {
    save.active!.game = next;
    for (const o of next.orders)
      if (o.state === 'served' && before.orders.find((b) => b.id === o.id)?.state !== 'served')
        save.recipes[o.recipe]++;
    persistAll();
  }
  if (action.type === 'serve' || next.turn > 1) guideDismissed = true;
  call = actionCall(action, before, next);
  installOffline();
  render();
  if (next.status !== 'playing') {
    if (next.failed > before.failed) void sound.cue('loss');
    void sound.cue(next.status === 'won' ? 'win' : 'close');
  } else {
    const appliance =
      action.type === 'start' ? RECIPES[next.orders[action.order].recipe].station : undefined;
    void sound.cue(
      appliance ?? (action.type === 'clean' ? 'scrub' : action.type === 'serve' ? 'serve' : 'wait'),
      before.combo + 1,
    );
    if (next.failed > before.failed)
      void sound.cue(Object.keys(call.scorched ?? {}).length ? 'burn' : 'loss');
    else if (next.orders.some((o) => o.state === 'ready' && before.orders[o.id].state !== 'ready'))
      void sound.cue('ready');
    if (
      next.backupUsed !== before.backupUsed ||
      (next.family === 'blackout' && stations.some((st) => isOpen(before, st) && !isOpen(next, st)))
    )
      void sound.cue('blackout');
  }
}

function claim() {
  call = undefined;
  const a = save.active!;
  if (a.game.status !== 'won' || a.credited) return;
  a.credited = true;
  const value = score(a.game);
  if (a.mode === 'career') {
    earn(save, a.game.shift - 1, value);
    if (a.game.shift === 48) {
      save.active = undefined;
      view = 'ending';
    } else save.active = make(a.game.shift, 'career');
  } else if (a.mode === 'daily') {
    a.total += value;
    a.index++;
    if (a.index === 3) {
      result = { day: a.day, score: a.total };
      save.daily[a.day] = Math.max(save.daily[a.day] ?? 0, a.total);
      save.active = undefined;
      view = 'daily-result';
    } else save.active = make(dailyShifts(a.day)[a.index], 'daily', a);
  } else {
    a.chain++;
    save.endless = Math.max(save.endless, a.chain);
    save.active = make((a.game.shift + 10) % 48, 'endless', a);
  }
  selected = -1;
  persistAll();
  render();
}

const home = '<button class="back" data-nav="home">← CAFÉ PASS</button>';

function render() {
  const playing = view === 'play' || view === 'lesson';
  document.documentElement.dataset.motion = save.settings.reducedMotion ? 'reduced' : 'full';
  if (playing && !paused && current().status === 'playing') sound.service(current());
  else sound.stop(!playing || paused);
  const wasDialog = !!root.querySelector('.overlay');
  const focusOrder = (document.activeElement as HTMLElement | null)?.dataset.order;
  if (playing) {
    const waiting = current().orders.filter((o) => o.state === 'waiting');
    if (!waiting.some((o) => o.id === selected)) selected = waiting[0]?.id ?? -1;
  }
  const markup = `<main class="shell ${playing ? 'service' : 'lobby'}">${
    view === 'home'
      ? homeScreen()
      : view === 'play' || view === 'lesson'
        ? service(
            current(),
            view === 'lesson',
            paused,
            selected,
            save.active,
            !guideDismissed &&
              current().served === 0 &&
              (view === 'lesson' || current().shift === 1),
            call,
            view === 'play' && save.active?.mode === 'career' ? save.best[current().shift - 1] : 0,
          )
        : view === 'map'
          ? mapScreen()
          : view === 'gear'
            ? gearScreen()
            : view === 'book'
              ? bookScreen()
              : view === 'settings'
                ? settingsScreen()
                : view === 'credits'
                  ? creditsScreen()
                  : view === 'daily-result'
                    ? `<section class="result-card">${home}<p class="eyebrow">${result.day} · 3 SERVICES</p><h1>SERVICE<br>COMPLETE</h1>${shopArt()}<p class="mono-stat">${result.score} PTS · BEST ${save.daily[result.day]}</p><button class="primary" data-a="daily">REPLAY TODAY</button></section>`
                    : `<section class="result-card">${home}<p class="eyebrow">48 SHIFTS · CITY SERVED</p><h1>HOUSE<br>FAVOURITE</h1>${shopArt()}<p>Every district served. Refit your kit or keep the pass open for Endless Service.</p><button class="primary" data-a="endless">ENDLESS SERVICE</button></section>`
  }</main>`;
  if (renderedView === view && root.firstElementChild) {
    const template = document.createElement('template');
    template.innerHTML = markup;
    patch(root.firstElementChild, template.content.firstElementChild!);
  } else root.innerHTML = markup;
  renderedView = view;
  bind();
  const dialog = root.querySelector<HTMLElement>('.overlay');
  if (dialog && !wasDialog)
    dialog.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  else if (!dialog && wasDialog)
    root.querySelector<HTMLButtonElement>('[data-a=pause]')?.focus({ preventScroll: true });
  else if (focusOrder && document.activeElement === document.body)
    root
      .querySelector<HTMLButtonElement>(`[data-order="${selected}"]`)
      ?.focus({ preventScroll: true });
}

function homeScreen() {
  return `<section class="cover">
    <div class="cover-scene">${shopArt()}</div><div class="cover-menu">
    <p class="eyebrow">The evening bistro</p>
    <h1>Saffron<br> <i>Shift</i></h1>
    <p class="cover-intro">Three stations, one dinner service. Keep the tickets moving before the kitchen closes.</p>
    <div class="cover-actions">
      <button class="primary" data-a="new">${save.cleared.length ? 'PRACTICE SERVICE' : 'START FIRST SHIFT'}</button>
      ${save.active ? `<button class="accent-btn" data-a="continue">CONTINUE · ${save.active.mode === 'daily' ? save.active.day : save.active.mode === 'endless' ? 'ENDLESS #' + (save.active.chain + 1) : 'SHIFT ' + save.active.game.shift}</button>` : ''}
    </div>
    <div class="menu">
      <button data-nav="map">CITY MAP</button>
      <button data-nav="gear">KITCHEN KIT</button>
      <button data-a="daily">DAILY SPECIAL</button>
      <button data-a="endless">ENDLESS</button>
      <button data-nav="book">RECIPES</button>
      <button data-nav="settings">SETTINGS</button>
      <button data-nav="credits">CREDITS</button>
    </div>
    <small class="mono-foot">CLEARED ${save.cleared.length}/48 · STREAK ${save.endless}</small></div>
  </section>`;
}

function mapScreen() {
  return `${home}<p class="eyebrow">6 DISTRICTS · 48 SERVICES</p><h2>THE CITY MENU</h2><div class="shift-map">${SHIFTS.map((s, i) => `<button class="${i <= save.unlocked ? 'unlocked' : ''} ${save.cleared.includes(i) ? 'cleared' : ''}" data-shift="${i}" ${i > save.unlocked ? 'disabled' : ''}><b class="mono">${i + 1}</b><small>${s.family.toUpperCase()}</small><span class="mono">${save.best[i] ? save.best[i] : '—'}</span></button>`).join('')}</div>`;
}

function gearScreen() {
  const slots = [0, 1]
    .map((index) => {
      const gear = save.equipped[index];
      return `<li>${gear ? mark(gear) : ''}<small>Slot ${index + 1}</small><b>${gear ? gearNames[gear] : 'Empty'}</b></li>`;
    })
    .join('');
  return `${home}<p class="eyebrow">2 COUNTER SLOTS · ${save.equipped.length}/2</p><h2>KITCHEN KIT</h2><p>Earn kit after 8, 16, 24 and 32 unique shifts. Daily uses standard kit.</p><ol class="kit-slots" aria-label="Equipped kitchen kit">${slots}</ol>${GEAR.map((g, i) => `<article class="kit">${mark(g)}<h3>${gearNames[g]}</h3><p>${gearTips[g]}</p><button data-gear="${g}" ${!save.owned.includes(g) ? 'disabled' : ''}>${save.equipped.includes(g) ? 'UNEQUIP' : save.owned.includes(g) ? 'EQUIP TO PASS' : `CLEAR ${(i + 1) * 8} SHIFTS`}</button></article>`).join('')}`;
}

function bookScreen() {
  return `${home}<p class="eyebrow">12 HOUSE PLATES</p><h2>RECIPE BOOK</h2><p class="mono-stat">${save.recipes.reduce((a, b) => a + b, 0)} SERVED · ${save.cleared.length}/48 SHIFTS</p><div class="recipe-book">${RECIPES.map((r) => `<article>${dish(r.id, 'book')}<h3>${r.name}</h3><p class="mono">${r.station.toUpperCase()} · ${r.duration}B</p><small class="mono">${save.recipes[r.id]} served</small></article>`).join('')}</div>`;
}

function settingsScreen() {
  return `${home}<p class="eyebrow">KITCHEN AUDIO & MOTION</p><h2>HOUSE SETTINGS</h2><div class="settings">${[
    ['music', 'Café music'],
    ['sfx', 'Kitchen sounds'],
    ['reducedMotion', 'Reduced motion'],
  ]
    .map(
      ([key, title]) =>
        `<button data-setting="${key}" aria-pressed="${save.settings[key as keyof typeof save.settings]}">${title} · <span class="mono">${save.settings[key as keyof typeof save.settings] ? 'ON' : 'OFF'}</span></button>`,
    )
    .join('')}</div><p>Turn-based clock: advances only on Cook, Serve, Clean, or Wait.</p>`;
}

function creditsScreen() {
  return `${home}${shopArt()}<h2>SAFFRON SHIFT</h2><p>The Evening Bistro edition. Original illustrated plates, copper cookware and a three-part instrumental score.</p><p>Small Worlds · Game 28 · Offline PWA.</p>`;
}

function selectTicket(button: HTMLButtonElement) {
  const g = current();
  const id = Number(button.dataset.order);
  const order = g.orders[id];
  if (paused || g.status !== 'playing' || order?.state !== 'waiting') return;
  const old = g.orders[selected];
  const rec = RECIPES[order.recipe];
  const busy = !!g.jobs[rec.station];
  sound.unlock();
  void sound.cue('ticket');
  selected = id;
  call = {
    text: `Nº ${String(id + 1).padStart(2, '0')} · ${rec.name}. ${busy ? 'The ' + rec.station + ' is busy.' : 'Selected for the ' + rec.station + '.'}`,
  };
  // A busy appliance continues showing the guest already on it. Switching between
  // those tickets only changes the two paper clips and the call at the pass.
  if (!busy || !old || !g.jobs[RECIPES[old.recipe].station]) {
    render();
    return;
  }
  const previous = root.querySelector<HTMLButtonElement>('.ticket.selected');
  previous?.classList.remove('selected');
  previous?.setAttribute('aria-pressed', 'false');
  button.classList.add('selected');
  button.setAttribute('aria-pressed', 'true');
  root.querySelector<HTMLElement>('.log-line')!.textContent = call.text;
  root.querySelector('.pass-status small')?.remove();
}

function bind() {
  root.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach(
    (b) =>
      (b.onclick = () => {
        call = undefined;
        view = b.dataset.nav!;
        paused = false;
        persist(save);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-order]').forEach((button) => {
    button.onclick = () => selectTicket(button);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-kitchen]').forEach(
    (b) =>
      (b.onclick = () => {
        if (paused || current().status !== 'playing') return;
        if (b.getAttribute('aria-disabled') === 'true') {
          call = { text: b.dataset.reason! };
          void sound.cue('denied');
          render();
          return;
        }
        const station = b.dataset.kitchen as Station;
        runAction(
          current().jobs[station] ? { type: 'serve', station } : { type: 'start', order: selected },
        );
      }),
  );
  root
    .querySelectorAll<HTMLButtonElement>('[data-clean]')
    .forEach(
      (b) => (b.onclick = () => runAction({ type: 'clean', station: b.dataset.clean as Station })),
    );
  root.querySelectorAll<HTMLButtonElement>('[data-pass]').forEach(
    (b) =>
      (b.onclick = () => {
        const g = current();
        const legal = legalActions(g);
        if (b.dataset.pass === 'serve') {
          const ready = stations
            .filter((st) => legal.some((a) => a.type === 'serve' && a.station === st))
            .sort((a, b2) => g.jobs[a]!.burnAt - g.jobs[b2]!.burnAt);
          if (ready[0]) runAction({ type: 'serve', station: ready[0] });
        } else if (b.dataset.pass === 'clean') {
          const dirty = stations.filter((st) =>
            legal.some((a) => a.type === 'clean' && a.station === st),
          );
          if (dirty[0]) runAction({ type: 'clean', station: dirty[0] });
        }
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-shift]').forEach(
    (b) =>
      (b.onclick = () => {
        const id = Number(b.dataset.shift);
        if (id <= save.unlocked) begin('career', id);
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-setting]').forEach(
    (b) =>
      (b.onclick = () => {
        const k = b.dataset.setting as keyof typeof save.settings;
        save.settings[k] = !save.settings[k];
        sound.settings = save.settings;
        persist(save);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-gear]').forEach(
    (b) =>
      (b.onclick = () => {
        equip(save, b.dataset.gear as Gear);
        persist(save);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-a]').forEach(
    (b) =>
      (b.onclick = () => {
        sound.unlock();
        switch (b.dataset.a) {
          case 'new':
            call = undefined;
            void sound.cue('open');
            practiceHost = createSaffronHost(1);
            practiceHost.dispatch({
              type: 'START_SHIFT',
              payload: { shiftNumber: 1, seed: 1, loadout: [], mode: 'career' },
            });
            view = 'lesson';
            selected = -1;
            paused = false;
            guideDismissed = false;
            break;
          case 'graduate':
            begin('career');
            return;
          case 'continue':
            call = undefined;
            if (save.active) {
              view = 'play';
              paused = false;
            }
            break;
          case 'daily':
            begin('daily');
            return;
          case 'endless':
            begin('endless');
            return;
          case 'pause':
            paused = true;
            break;
          case 'resume':
            paused = false;
            break;
          case 'wait':
            runAction({ type: 'wait' });
            return;
          case 'claim':
            claim();
            return;
          case 'retry': {
            call = undefined;
            const a = save.active!;
            if (a.mode === 'endless') begin('endless');
            else {
              save.active = make(a.game.shift - 1, a.mode, a);
              paused = false;
              selected = -1;
              guideDismissed = false;
              persistAll();
            }
            break;
          }
        }
        render();
      }),
  );
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && (view === 'play' || view === 'lesson')) {
    paused = true;
    persistAll();
    render();
  }
});
addEventListener('pagehide', () => {
  persistAll();
  sound.stop();
});
Object.assign(window as unknown as Record<string, unknown>, {
  __saffron: {
    state: () =>
      structuredClone({
        view,
        paused,
        selected,
        practice: practiceHost?.getState().entities,
        save,
      }),
  },
});
const installOffline = registerPWA();
render();
