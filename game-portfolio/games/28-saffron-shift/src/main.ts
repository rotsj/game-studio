import './style.css';
import {
  RECIPES,
  SHIFTS,
  legalActions,
  isOpen,
  type State,
  type Action,
  type Station,
} from './rules';
import {
  KERNEL_STORAGE_KEY,
  createSaffronHost,
  tryLoadSaffronHost,
} from './sim/kernel';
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
import { Sound, registerPWA } from './platform';
import { dish, equipmentArt, shopArt, ghostHand } from './art';

const save = load(),
  root = document.querySelector<HTMLDivElement>('#app')!;
const sound = new Sound(save.settings, [196, 246.94, 293.66, 349.23, 293.66, 246.94], 'triangle');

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
const familyBadges: Record<string, string> = {
  normal: 'STEADY',
  rush: 'RUSH',
  delicate: 'DELICATE',
  allergy: 'ALLERGY',
  blackout: 'BLACKOUT',
  vip: 'VIP',
};

const recipe = (id: number) => RECIPES.find((r) => r.id === id)!;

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
  save.active = make(mode === 'daily' ? dailyShifts(today())[0] : id, mode);
  view = 'play';
  paused = false;
  selected = -1;
  guideDismissed = false;
  persistAll();
  render();
}

function score(g: State) {
  const base = g.score > 0 ? g.score : g.served * 100;
  return base + g.lives * 25 + Math.max(0, g.limit - g.turn) * 15;
}

function playSfx(action: Action, before: State, next: State) {
  sound.unlock();
  if (next.failed > before.failed) {
    sound.tone(146.83, 0.2, 0.09);
    return;
  }
  if (action.type === 'serve') {
    const semitones = Math.min(12, Math.max(0, next.combo - 1));
    const freq = 523.25 * Math.pow(2, semitones / 12);
    sound.tone(freq, 0.14, 0.08);
    if (next.lastBonus > 100 * next.combo) {
      setTimeout(() => sound.tone(freq * 1.25, 0.12, 0.05), 55);
    }
  } else if (action.type === 'start') {
    sound.tone(329.63, 0.09, 0.06);
  } else if (action.type === 'clean') {
    sound.tone(440, 0.09, 0.05);
  } else {
    sound.tone(220, 0.06, 0.04);
  }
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
  playSfx(action, before, next);
  render();
}

function claim() {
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
  if (playing && !paused && current().status === 'playing') sound.resume();
  else sound.stop();
  root.innerHTML = `<main class="shell ${playing ? 'service' : 'lobby'}">${
    view === 'home'
      ? homeScreen()
      : view === 'play' || view === 'lesson'
        ? kitchen(current(), view === 'lesson')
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
  bind();
}

function homeScreen() {
  return `<section class="cover">
    <div class="brand-bar"><span class="eyebrow">BISTRO PASS · 48 SHIFTS</span><span class="badge-pill">${save.cleared.length}/48</span></div>
    <h1>SAFFRON<br><span>SHIFT</span></h1>
    ${shopArt()}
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
    <small class="mono-foot">CLEARED ${save.cleared.length}/48 · STREAK ${save.endless}</small>
  </section>`;
}

function getOnboardingTarget(g: State, legal: Action[]): { type: 'cook' | 'serve' | 'wait'; station?: Station } | null {
  if (guideDismissed || g.served > 0 || (g.shift > 1 && view !== 'lesson') || g.turn > 4) return null;
  const serveAction = legal.find((a) => a.type === 'serve');
  if (serveAction && serveAction.type === 'serve') return { type: 'serve', station: serveAction.station };
  const startAction = legal.find((a) => a.type === 'start' && a.order === selected) ?? legal.find((a) => a.type === 'start');
  if (startAction && startAction.type === 'start') {
    const st = recipe(g.orders[startAction.order].recipe).station;
    return { type: 'cook', station: st };
  }
  if (Object.values(g.jobs).some((j) => j !== null)) return { type: 'wait' };
  return null;
}

function kitchen(g: State, lesson: boolean) {
  const choices = g.orders.filter((o) => o.state === 'waiting');
  if (!choices.some((o) => o.id === selected)) selected = choices[0]?.id ?? -1;
  const legal = legalActions(g),
    can = (a: Action) => legal.some((x) => JSON.stringify(x) === JSON.stringify(a));
  const active = save.active;
  const guide = getOnboardingTarget(g, legal);

  // Determine Pass Bar targets
  const readyStations = stations.filter((st) => can({ type: 'serve', station: st }));
  readyStations.sort((a, b) => g.jobs[a]!.burnAt - g.jobs[b]!.burnAt);
  const nextServe = readyStations[0];

  const dirtyStations = stations.filter((st) => can({ type: 'clean', station: st }));
  const nextClean = dirtyStations[0];

  const selectedOrder = selected >= 0 ? g.orders.find((o) => o.id === selected) : undefined;
  const selectedRecipe = selectedOrder ? recipe(selectedOrder.recipe) : undefined;

  const livesPips = Array.from({ length: 3 }, (_, i) =>
    `<span class="pip ${i < g.lives ? 'on' : 'off'}" aria-hidden="true"></span>`
  ).join('');

  const nearMissMsg =
    g.status === 'lost'
      ? g.required - g.served === 1
        ? '1 dish short of target!'
        : g.lives === 0
          ? '3 missed tickets ended service.'
          : `${g.required - g.served} dishes short at closing beat.`
      : '';

  return `<header class="top-bar">
    <button class="icon-btn" data-a="pause" aria-label="Pause">Ⅱ</button>
    <div class="shift-meta">
      <b>${lesson ? 'FIRST SERVICE' : (SHIFTS[g.shift - 1]?.title ?? 'ENDLESS')}</b>
      <small>${lesson ? 'TRAINING' : active?.mode === 'daily' ? `DAILY ${active.index + 1}/3` : active?.mode === 'endless' ? `STREAK ${active.chain}` : `SHIFT ${g.shift}/48`} · <span class="mod-tag ${g.family}">${familyBadges[g.family] ?? g.family.toUpperCase()}</span></small>
    </div>
    <button class="icon-btn" data-nav="home" aria-label="Café home">⌂</button>
  </header>

  <div class="hud">
    <div class="hud-cell"><span class="lbl">BEAT</span><b class="mono">${g.turn}/${g.limit}</b></div>
    <div class="hud-cell"><span class="lbl">SERVED</span><b class="mono">${g.served}/${g.required}</b></div>
    <div class="hud-cell"><span class="lbl">SCORE</span><b class="mono">${g.score}${g.combo > 1 ? ` <em class="combo-pill">${g.combo}x</em>` : ''}</b></div>
    <div class="hud-cell"><span class="lbl">PASS</span><div class="pips" aria-label="${g.lives} chances">${livesPips}</div></div>
  </div>

  <div class="tickets" role="region" aria-label="Active tickets" tabindex="0">
    ${choices
      .map((o) => {
        const rec = recipe(o.recipe);
        const left = Math.max(0, o.deadline - g.turn);
        const urgent = left <= 6;
        const isSel = selected === o.id;
        return `<button data-order="${o.id}" class="ticket ${isSel ? 'selected' : ''} ${urgent ? 'urgent' : ''} ${o.vip ? 'vip' : ''}" ${paused ? 'disabled' : ''}>
          <span class="ticket-top"><span>${rec.station.toUpperCase()}</span><span class="mono">${left}B</span></span>
          ${dish(o.recipe, 44)}
          <b>${rec.name}</b>
          ${o.vip || o.allergy ? `<span class="ticket-flags">${o.vip ? 'VIP' : ''}${o.vip && o.allergy ? ' · ' : ''}${o.allergy ? 'CLEAN' : ''}</span>` : ''}
        </button>`;
      })
      .join('')}
    ${
      !choices.length
        ? `<div class="no-ticket">${
            g.orders.some((o) => o.state === 'upcoming')
              ? `NEXT TICKET IN <span class="mono">${Math.max(0, Math.min(...g.orders.filter((o) => o.state === 'upcoming').map((o) => o.release)) - g.turn)}B</span>`
              : 'ALL TICKETS ON LINE'
          }</div>`
        : ''
    }
  </div>

  <div class="stations">
    ${stations
      .map((station, i) => {
        const job = g.jobs[station],
          o = job ? g.orders.find((x) => x.id === job.order) : undefined;
        const ready = Boolean(job && g.turn >= job.readyAt);
        const burnUrgent = Boolean(ready && job && job.burnAt - g.turn <= 1);
        const action: Action = job ? { type: 'serve', station } : { type: 'start', order: selected };
        const startAllowed = Boolean(!job && selectedRecipe && selectedRecipe.station === station);
        const canAct = !paused && g.status === 'playing' && (job ? true : startAllowed) && can(action);
        const canClean = !paused && g.status === 'playing' && can({ type: 'clean', station });
        const open = isOpen(g, station);
        const isGuideCook = guide?.type === 'cook' && guide.station === station;
        const isGuideServe = guide?.type === 'serve' && guide.station === station;

        const cookLeft = job ? Math.max(0, job.readyAt - g.turn) : 0;
        const burnLeft = job ? Math.max(0, job.burnAt - g.turn) : 0;
        const showPreview = !job && startAllowed && canAct && selectedOrder;

        return `<article class="station ${ready ? 'ready' : ''} ${job && !ready ? 'cooking' : ''} ${burnUrgent ? 'burn-urgent' : ''} ${!open && !job ? 'blackout' : ''} ${showPreview ? 'preview-target' : ''} ${isGuideCook || isGuideServe ? 'guide-target' : ''}">
          <div class="st-head">
            <b>${station.toUpperCase()}</b>
            <span class="st-dot ${g.dirty[station] ? 'dirty' : 'clean'}" title="${g.dirty[station] ? 'Needs clean' : 'Clean'}">${g.dirty[station] ? 'USED' : 'OK'}</span>
          </div>
          <div class="st-body">
            ${
              job && o
                ? `${dish(o.recipe, 44)}
                   <span class="st-dish">${recipe(o.recipe).name}</span>
                   <span class="st-timer mono ${ready ? 'ready-txt' : ''}">${ready ? `READY · ${burnLeft}B` : `COOK · ${cookLeft}B`}</span>`
                : showPreview && selectedRecipe
                  ? `<div class="preview-dish">${dish(selectedOrder.recipe, 40)}</div>
                     <span class="st-dish">${selectedRecipe.name}</span>
                     <span class="st-timer mono accent-txt">${Math.max(1, selectedRecipe.duration - (g.loadout.includes('sharp') ? 1 : 0))}B COOK</span>`
                  : `<div class="machine">${equipmentArt(i, Boolean(job), ready)}</div>
                     <span class="st-dish muted">${!open ? 'POWER OFF' : g.dirty[station] ? 'CLEAN PAN' : 'IDLE'}</span>`
            }
          </div>
          <div class="station-buttons">
            <button class="st-btn ${ready ? 'serve-btn' : startAllowed && canAct ? 'cook-btn' : ''}" data-kitchen="${station}" ${!canAct ? 'disabled' : ''}>
              ${job ? 'SERVE' : 'COOK'}
              ${isGuideCook || isGuideServe ? ghostHand() : ''}
            </button>
            ${canClean ? `<button class="clean clean-ready" data-clean="${station}" aria-label="Clean ${station}">CLEAN</button>` : ''}
          </div>
        </article>`;
      })
      .join('')}
  </div>

  <div class="pass-status" role="status">
    <span class="log-line">${g.log.at(-1) ?? 'PASS OPEN'}</span>
    ${g.lastBonus > 0 ? `<span class="bonus-pop mono">+${g.lastBonus}</span>` : ''}
  </div>

  <div class="pass-bar">
    <button class="pass-serve ${nextServe ? 'active' : ''}" data-pass="serve" ${paused || !nextServe ? 'disabled' : ''}>SERVE</button>
    <button class="pass-clean ${nextClean ? 'active' : ''}" data-pass="clean" ${paused || !nextClean ? 'disabled' : ''}>CLEAN</button>
    <button class="wait ${guide?.type === 'wait' ? 'guide-target' : ''}" data-a="wait" ${paused || g.status !== 'playing' ? 'disabled' : ''}>
      WAIT <span class="mono">+1B</span>
      ${guide?.type === 'wait' ? ghostHand() : ''}
    </button>
  </div>

  ${lesson && g.served >= 1 ? '<button class="primary graduate" data-a="graduate">START SHIFT 1 →</button>' : ''}

  ${
    paused || g.status !== 'playing'
      ? `<section class="overlay" role="dialog" aria-modal="true">
          <div class="modal-card">
            <p class="eyebrow">${paused ? 'SERVICE PAUSED' : g.status === 'won' ? 'FULL HOUSE' : 'SERVICE ENDED'}</p>
            <h2>${paused ? 'TAKE A BREATH' : g.status === 'won' ? 'COMPLIMENTS<br>TO THE CHEF' : 'SHIFT MISSED'}</h2>
            ${nearMissMsg ? `<p class="near-miss">${nearMissMsg}</p>` : ''}
            <div class="score-breakdown">
              <div><span>SERVED</span><b class="mono">${g.served}/${g.required}</b></div>
              <div><span>MAX COMBO</span><b class="mono">${g.maxCombo}x</b></div>
              <div><span>BEAT BONUS</span><b class="mono">+${Math.max(0, g.limit - g.turn) * 15}</b></div>
              <div><span>TOTAL</span><b class="mono accent-txt">${score(g)}</b></div>
            </div>
            <button class="primary" data-a="${paused ? 'resume' : lesson ? 'graduate' : g.status === 'won' ? 'claim' : 'retry'}">${paused ? 'RESUME' : lesson ? 'START CAREER' : g.status === 'won' ? 'NEXT SHIFT →' : 'INSTANT RETRY'}</button>
            <button data-nav="home">CAFÉ PASS</button>
          </div>
        </section>`
      : ''
  }`;
}

function mapScreen() {
  return `${home}<p class="eyebrow">6 DISTRICTS · 48 SERVICES</p><h2>THE CITY MENU</h2><div class="shift-map">${SHIFTS.map((s, i) => `<button class="${i <= save.unlocked ? 'unlocked' : ''} ${save.cleared.includes(i) ? 'cleared' : ''}" data-shift="${i}" ${i > save.unlocked ? 'disabled' : ''}><b class="mono">${i + 1}</b><small>${s.family.toUpperCase()}</small><span class="mono">${save.best[i] ? save.best[i] : '—'}</span></button>`).join('')}</div>`;
}

function gearScreen() {
  return `${home}<p class="eyebrow">2 COUNTER SLOTS · ${save.equipped.length}/2</p><h2>KITCHEN KIT</h2><p>Earn kit after 8, 16, 24 and 32 unique shifts. Daily uses standard kit.</p>${GEAR.map((g, i) => `<article class="kit"><h3>${gearNames[g]}</h3><p>${gearTips[g]}</p><button data-gear="${g}" ${!save.owned.includes(g) ? 'disabled' : ''}>${save.equipped.includes(g) ? 'UNEQUIP' : save.owned.includes(g) ? 'EQUIP TO PASS' : `CLEAR ${(i + 1) * 8} SHIFTS`}</button></article>`).join('')}`;
}

function bookScreen() {
  return `${home}<p class="eyebrow">12 HOUSE PLATES</p><h2>RECIPE BOOK</h2><p class="mono-stat">${save.recipes.reduce((a, b) => a + b, 0)} SERVED · ${save.cleared.length}/48 SHIFTS</p><div class="recipe-book">${RECIPES.map((r) => `<article>${dish(r.id, 52)}<h3>${r.name}</h3><p class="mono">${r.station.toUpperCase()} · ${r.duration}B</p><small class="mono">${save.recipes[r.id]} served</small></article>`).join('')}</div>`;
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
  return `${home}${shopArt()}<h2>SAFFRON SHIFT</h2><p>Bistro Stainless & Saffron Copper edition. Original SVG dishes, kitchen appliances, and pitch-escalating WebAudio.</p><p>Small Worlds · Game 28 · Offline PWA.</p>`;
}

function bind() {
  root.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach(
    (b) =>
      (b.onclick = () => {
        view = b.dataset.nav!;
        paused = false;
        persist(save);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-order]').forEach(
    (b) =>
      (b.onclick = () => {
        selected = Number(b.dataset.order);
        sound.unlock();
        sound.tone(392, 0.04, 0.03);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-kitchen]').forEach(
    (b) =>
      (b.onclick = () => {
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
          const dirty = stations.filter((st) => legal.some((a) => a.type === 'clean' && a.station === st));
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
      structuredClone({ view, paused, selected, practice: practiceHost?.getState().entities, save }),
  },
});
registerPWA();
render();
