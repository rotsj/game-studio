import './style.css';
import {
  BUILDINGS,
  RESEARCH,
  SCENARIOS,
  nearMissSummary,
  objectiveStatus,
  researchCost,
  stats,
  validCity,
  type Action,
  type City,
  type Kind,
  type Mode,
} from './city';
import { createSunwardHost, toSunwardAction } from './sim/kernel';
import { CityView } from './city-view';
import { CanvasCityView } from './canvas-city-view';
import {
  Sound,
  defaultAudio,
  readStored,
  registerPWA,
  writeStored,
  type AudioSettings,
} from './platform';

type Save = {
  v: 3;
  city: City | null;
  kernel?: string;
  audio: AudioSettings;
  seen: boolean;
  cleared: boolean[];
  best: number[];
  recorded: boolean;
  months: number;
  losses: number;
  daily: Record<string, number>;
};

const valid = (v: unknown): v is Save => {
  const s = v as Save;
  return (
    !!s &&
    s.v === 3 &&
    (s.city === null || validCity(s.city)) &&
    (typeof s.kernel === 'undefined' || typeof s.kernel === 'string') &&
    !!s.audio &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.audio[k as keyof AudioSettings] === 'boolean',
    ) &&
    typeof s.seen === 'boolean' &&
    typeof s.recorded === 'boolean' &&
    Array.isArray(s.cleared) &&
    s.cleared.length === 36 &&
    s.cleared.every((x) => typeof x === 'boolean') &&
    Array.isArray(s.best) &&
    s.best.length === 36 &&
    s.best.every((n) => Number.isFinite(n) && n >= 0) &&
    Number.isInteger(s.months) &&
    s.months >= 0 &&
    Number.isInteger(s.losses) &&
    s.losses >= 0 &&
    !!s.daily &&
    Object.values(s.daily).every(Number.isFinite)
  );
};

const save = readStored<Save>(
  'sunward-city',
  () => ({
    v: 3,
    city: null,
    audio: defaultAudio(),
    seen: false,
    cleared: Array(36).fill(false),
    best: Array(36).fill(0),
    recorded: false,
    months: 0,
    losses: 0,
    daily: {},
  }),
  valid,
);

const app = document.getElementById('app')!,
  sound = new Sound(save.audio, [196, 246.94, 293.66, 392, 329.63, 293.66], 'sine'),
  host = createSunwardHost(save.city?.seed ?? 1);

if (save.kernel) {
  try {
    const restored = host.load(save.kernel);
    save.city = restored.entities.city;
  } catch {
    if (save.city) {
      host.boot(save.city.seed ?? 1);
      host.dispatch({ type: 'HYDRATE_CITY', payload: { city: save.city } });
    }
  }
} else if (save.city) {
  host.dispatch({ type: 'HYDRATE_CITY', payload: { city: save.city } });
}

let screen = 'menu',
  back = 'menu',
  view: CityView | CanvasCityView | undefined,
  kind: Kind = 'road',
  erase = false,
  selected = -1,
  category = 'all',
  message = '',
  touchedBoard = false,
  popQueue: { x: number; y: number; text: string } | null = null;

const persist = () => writeStored('sunward-city', save),
  btn = (label: string, a: string, attrs = '') =>
    `<button data-action="${a}" ${attrs}>${label}</button>`,
  esc = (s: string) =>
    s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const names: Record<Kind, string> = {
  road: 'Road',
  home: 'Cottage',
  shop: 'Shop',
  farm: 'Farm',
  factory: 'Workshop',
  solar: 'Solar',
  wind: 'Windmill',
  park: 'Park',
  clinic: 'Clinic',
  school: 'School',
  fire: 'Fire Stn',
  water: 'Water',
  recycle: 'Recycle',
  port: 'Harbor',
  hotel: 'Hotel',
  lab: 'Lab',
  police: 'Police',
  market: 'Market',
  library: 'Library',
  stadium: 'Stadium',
  tower: 'Towers',
  mine: 'Quarry',
  dam: 'Tidal Dam',
  shelter: 'Shelter',
};

const groups: Record<string, Kind[]> = {
  all: BUILDINGS.map((b) => b.kind),
  homes: ['home', 'tower', 'shop', 'market'],
  utilities: ['road', 'water', 'solar', 'wind', 'dam', 'farm'],
  civic: ['park', 'clinic', 'school', 'fire', 'police', 'library', 'shelter'],
  work: ['factory', 'mine', 'recycle', 'lab', 'port', 'hotel', 'stadium'],
};

const glyph = (k: Kind) =>
  `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M4 31L20 38 36 31 20 24Z" fill="#dff2f8" stroke="#16324f" stroke-width="1.2"/>${
    k === 'road'
      ? '<path d="M9 29L28 14 35 20 16 35Z" fill="#16324f"/><path d="M16 29L28 19" stroke="#f4b926" stroke-width="2.2"/>'
      : k === 'park' || k === 'farm'
        ? '<path d="M20 31V17" stroke="#16324f" stroke-width="3.2"/><circle cx="20" cy="14" r="10" fill="#f4b926" stroke="#16324f" stroke-width="1.5"/>'
        : k === 'water' || k === 'wind' || k === 'dam'
          ? '<path d="M15 32L18 13H24L27 32" fill="#fbf9f3" stroke="#16324f" stroke-width="1.4"/><ellipse cx="21" cy="12" rx="10" ry="7" fill="#dff2f8" stroke="#16324f" stroke-width="1.5"/>'
          : '<path d="M10 30V15L21 9 32 15V29L21 35Z" fill="#fbf9f3" stroke="#16324f" stroke-width="1.4"/><path d="M8 16L21 5 34 15 21 21Z" fill="#d9534f" stroke="#16324f" stroke-width="1.4"/><path d="M14 21V26M27 21V26" stroke="#16324f" stroke-width="2.5"/>'
  }</svg>`;

const cover = `<svg viewBox="0 0 400 220" aria-hidden="true"><rect width="400" height="220" rx="12" fill="#dff2f8"/><path d="M14 172L198 86 386 170 202 246Z" fill="#16324f"/><path d="M30 160L198 84 366 158 202 224Z" fill="#fbf9f3"/><path d="M84 156L238 90 256 99 102 165ZM146 98L286 160 268 168 128 107Z" fill="#16324f"/><path d="M106 142V82L144 62 180 82V139L144 158Z" fill="#fbf9f3" stroke="#16324f" stroke-width="2"/><path d="M98 84L144 52 188 83 144 106Z" fill="#d9534f" stroke="#16324f" stroke-width="2"/><path d="M118 104V119M134 112V127" stroke="#16324f" stroke-width="6"/><path d="M210 148V48L240 34 272 48V148L240 166Z" fill="#fbf9f3" stroke="#16324f" stroke-width="2"/><path d="M208 48L240 30 275 47 240 66Z" fill="#f4b926" stroke="#16324f" stroke-width="2"/><path d="M220 68V82M232 74V88M220 96V110M232 102V116" stroke="#16324f" stroke-width="5"/><circle cx="336" cy="40" r="22" fill="#f4b926"/></svg>`;

const ghostHandSvg = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M20 8v17l-4.5-4.5a3 3 0 0 0-4.2 4.2L21 35.5A7 7 0 0 0 26 38h8a7 7 0 0 0 7-7V21a3 3 0 0 0-6 0v-2a3 3 0 0 0-6 0v-2a3 3 0 0 0-6 0V8a3 3 0 0 0-6 0Z" fill="#fbf9f3" stroke="#16324f" stroke-width="2.5" stroke-linejoin="round"/></svg>`;

const iconSvg = {
  power: `<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M9 1L3 9h4l-1 6 7-8H9l0-6z" fill="currentColor"/></svg>`,
  water: `<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5C8 1.5 3 7 3 10.5a5 5 0 0 0 10 0C13 7 8 1.5 8 1.5Z" fill="currentColor"/></svg>`,
  food: `<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M13 3C7 3 3 7 3 13c6 0 10-4 10-10Z" fill="currentColor"/></svg>`,
  pause: `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2.5" width="3.5" height="11" rx="1" fill="currentColor"/><rect x="9.5" y="2.5" width="3.5" height="11" rx="1" fill="currentColor"/></svg>`,
  rotate: `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.5L13 6V2h-4l1.4 1.4A6.5 6.5 0 1 0 14.5 8H13Z" fill="currentColor"/></svg>`,
};

const day = () => Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));

function go(next: string) {
  screen = next;
  if (next === 'game') sound.resume();
  else sound.stop();
  render();
  scrollTo(0, 0);
}

function start(id = 0, mode: Mode = 'campaign') {
  const seed = mode === 'daily' ? day() : id === 0 ? 1 : id;
  host.boot(seed);
  const res = host.dispatch({ type: 'START_CITY', payload: { scenario: id, mode, seed } });
  save.city = res.snapshot.entities.city;
  save.kernel = host.save();
  save.recorded = false;
  save.seen = true;
  selected = -1;
  kind = 'road';
  erase = false;
  touchedBoard = false;
  message = 'Tap the glowing entrance to lay your first road.';
  persist();
  go('game');
}

function settle() {
  const c = save.city!;
  if (c.status === 'active' || save.recorded) return;
  save.recorded = true;
  if (c.status === 'won') {
    save.cleared[c.scenario] = true;
    save.best[c.scenario] = Math.max(save.best[c.scenario], stats(c).score);
    if (c.mode === 'daily') save.daily[String(c.seed)] = stats(c).score;
  } else save.losses++;
}

function action(a: Action) {
  if (!save.city || save.city.status !== 'active') return;
  const old = save.city,
    res = host.dispatch(toSunwardAction(a)),
    next = res.snapshot.entities.city;
  save.city = next;
  save.kernel = host.save();
  if (a.type === 'advance' && next.month > old.month) save.months++;
  message =
    next === old
      ? 'Needs suitable terrain, a connected road, and enough treasury.'
      : next.log[0];
  if (a.type === 'build' && next !== old && next.lastSynergy && view && a.index !== undefined) {
    const pt = view.project(a.index);
    if (typeof pt === 'object' && 'x' in pt) {
      popQueue = { x: pt.x, y: pt.y, text: next.lastSynergy };
    }
  }
  settle();
  persist();
  const comboStep = next.combo ?? 0;
  const freq =
    a.type === 'advance' ? 392 : 293.66 * Math.pow(2, Math.min(12, comboStep) / 12);
  sound.tone(freq, 0.13);
  render();
}

function pick(i: number) {
  if (screen !== 'game' || save.city?.status !== 'active') return;
  touchedBoard = true;
  selected = i;
  action(erase ? { type: 'demolish', index: i } : { type: 'build', index: i, kind });
}

function topHud(c: City) {
  const s = stats(c);
  const net = s.income - s.upkeep;
  const sc = SCENARIOS[c.scenario];
  const powerShort = s.power < s.homes;
  const waterShort = s.water < s.homes;
  const foodShort = s.food < s.homes;
  return `<div class="hud-top">
    <div class="hud-chips">
      <div class="chip ${c.cash < 10 ? 'short' : ''}">
        <b>¤${Math.floor(c.cash)}</b>
        <span class="chip-sub">${net >= 0 ? '+' : ''}${net}</span>
      </div>
      <div class="chip">
        <b>M${c.month}/${sc.days}</b>
        <span class="chip-sub">${c.mode === 'sandbox' ? 'Open' : sc.name.split(' ')[0]}</span>
      </div>
      <div class="chip ${powerShort || waterShort || foodShort ? 'short' : ''}">
        <b>${s.res}/${s.homes}</b>
        <span class="${powerShort ? 'short' : ''}" title="Power">${iconSvg.power}</span>
        <span class="${waterShort ? 'short' : ''}" title="Water">${iconSvg.water}</span>
        <span class="${foodShort ? 'short' : ''}" title="Food">${iconSvg.food}</span>
      </div>
    </div>
    <div class="hud-actions-top">
      ${btn(iconSvg.rotate, 'rotate', 'class="icon-btn" aria-label="Rotate city"')}
      ${btn(iconSvg.pause, 'pause', 'class="icon-btn" data-testid="pause" aria-label="Pause"')}
    </div>
  </div>
  <div class="hud-sub">
    <div class="goals-pill">
      <div class="goals-row">${
        c.mode === 'sandbox'
          ? '<span>Sandbox · Keep utilities linked</span>'
          : objectiveStatus(c)
              .map(
                (o) =>
                  `<span class="${o.met ? 'met' : ''}">${o.met ? '✓' : '○'} ${o.label} ${Math.round(o.current)}/${o.target}</span>`,
              )
              .join('')
      }</div>
    </div>
    ${(c.combo ?? 0) > 0 ? `<div class="combo-pill">×${c.combo} SYNERGY</div>` : ''}
  </div>`;
}

function bottomHud(c: City) {
  return `<div class="hud-bottom">
    <div class="dispatch-pill" role="status">${esc(message || c.log[0])}</div>
    <div class="toolbar">
      ${btn('Advance →', 'advance', 'class="primary" data-testid="advance" ' + (c.status !== 'active' ? 'disabled' : ''))}
      ${btn(erase ? 'Clearing' : 'Clear', 'erase', `class="${erase ? 'danger-active' : ''}" aria-pressed="${erase}"`)}
      ${btn(`Policy ${c.research.length}/12`, 'policies')}
      ${btn(`Tax ${c.tax}%`, 'budget')}
    </div>
    <section class="dock">
      <div class="categories">${Object.keys(groups)
        .map((k) => btn(k, 'category:' + k, 'aria-pressed="' + (category === k) + '"'))
        .join('')}</div>
      <div class="buildings">${BUILDINGS.filter((b) => groups[category].includes(b.kind))
        .map((b) =>
          btn(
            `${glyph(b.kind)}<b>${names[b.kind]}</b><small>¤${b.cost}</small>`,
            'kind:' + b.kind,
            `data-kind="${b.kind}" aria-label="Build ${names[b.kind]}" aria-pressed="${kind === b.kind && !erase}"`,
          ),
        )
        .join('')}</div>
    </section>
  </div>`;
}

function resultModal(c: City) {
  if (c.status === 'active') return '';
  const won = c.status === 'won';
  const s = stats(c);
  const leftoverBonus = won ? Math.floor(c.cash * 0.5) : 0;
  return `<div class="result-overlay">
    <section class="result">
      <span class="eyebrow">${won ? 'A CITY WORTH CALLING HOME' : 'CHARTER ENDED'}</span>
      <h2>${won ? 'Charter fulfilled' : 'Treasury exhausted'}</h2>
      ${!won ? `<div class="near-miss">${esc(nearMissSummary(c))}</div>` : ''}
      <p class="mono">${c.month} months · ${s.res} residents · score ${s.score + leftoverBonus}</p>
      ${won ? btn('Next charter →', 'next', 'class="primary"') : ''}
      ${btn(won ? 'Replay charter' : 'Instant retry →', 'restart', `class="${won ? '' : 'primary'}" data-testid="restart"`)}
      ${btn('Choose a city challenge', 'atlas')}
      ${btn('Back to the coast', 'home')}
    </section>
  </div>`;
}

function updateGhostHand(c: City) {
  document.querySelectorAll('.ghost-hand').forEach((el) => el.remove());
  if (
    screen !== 'game' ||
    touchedBoard ||
    c.month > 0 ||
    c.cells.some((x) => x.kind) ||
    !view
  )
    return;
  const pt = view.project(SCENARIOS[c.scenario].entrance);
  if (typeof pt === 'object' && 'x' in pt && pt.x > 0 && pt.y > 0) {
    const hand = document.createElement('div');
    hand.className = 'ghost-hand';
    hand.style.left = `${pt.x}px`;
    hand.style.top = `${pt.y}px`;
    hand.innerHTML = ghostHandSvg;
    app.querySelector('.game')?.append(hand);
  }
}

function flushPop() {
  if (!popQueue) return;
  const { x, y, text } = popQueue;
  popQueue = null;
  const el = document.createElement('div');
  el.className = 'pop-float';
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.textContent = text;
  app.querySelector('.game')?.append(el);
  setTimeout(() => el.remove(), 1100);
}

function render() {
  const c = save.city;
  if (screen === 'game' && c) {
    if (!view || !app.querySelector('canvas')) {
      view?.dispose();
      app.innerHTML =
        '<main class="game"><div class="city-window" data-testid="game-board"><canvas data-testid="city-canvas" aria-label="Three dimensional city. Tap a parcel to build the selected structure."></canvas></div><div id="hud-top"></div><div id="hud-bottom"></div><div id="hud-result"></div></main>';
      try {
        view = new CityView(app.querySelector('canvas')!, pick);
      } catch {
        view = new CanvasCityView(app.querySelector('canvas')!, pick);
      }
    }
    app.querySelector('#hud-top')!.innerHTML = topHud(c);
    app.querySelector('#hud-bottom')!.innerHTML = bottomHud(c);
    app.querySelector('#hud-result')!.innerHTML = resultModal(c);
    view.update(c, selected, kind, erase);
    updateGhostHand(c);
    flushPop();
    wire();
    return;
  }
  view?.dispose();
  view = undefined;
  app.innerHTML = `<main class="${screen === 'menu' ? 'menu' : 'sheet'}">${
    screen === 'menu'
      ? `<p class="eyebrow">THIRTY-SIX COASTAL CHARTERS</p><h1>SUNWARD<br><span>CITY</span></h1><div class="cover">${cover}</div><p class="tagline">Shape limestone islands, link roads &amp; utilities, and spark district synergies.</p>${c ? btn('Continue your city', 'continue', 'class="primary" data-testid="continue"') : ''}${btn('Build a new city', 'new', 'class="gold" data-testid="new-game"')}<div class="duo">${btn('Choose a city challenge', 'atlas')}${btn('Daily coast', 'daily')}</div>${btn('Open a sandbox city', 'sandbox')}<div class="duo">${btn('Settings', 'settings', 'data-testid="settings"')}${btn('Credits', 'credits', 'data-testid="credits"')}</div><p class="fine">${save.cleared.filter(Boolean).length}/36 charters · 24 structures · offline ready</p>`
      : screen === 'atlas'
        ? `<span class="eyebrow">SIX CIVIC FAMILIES</span><h2>Find your<br>next horizon.</h2><p class="mono">${save.cleared.filter(Boolean).length}/36 completed · ${save.months} months · ${save.losses} retries</p><div class="charters">${SCENARIOS.map((s) => btn(`<span class="charter-no">${s.id + 1}</span><b>${s.name}</b><small>${s.terrain} · ${s.days} months</small><em>${save.cleared[s.id] ? '✓ score ' + save.best[s.id] : s.brief}</em>`, 'charter:' + s.id, `data-charter="${s.id}"`)).join('')}</div>${btn('Back to the coast', 'home', 'data-testid="back"')}`
        : screen === 'pause'
          ? `<div class="sheet-card"><span class="eyebrow">PLANNING PAUSED</span><h2>Your coast<br>can wait.</h2></div>${btn('Resume planning', 'continue', 'class="gold" data-testid="resume"')}${btn('Restart this charter', 'restart', 'data-testid="restart"')}${btn('Settings', 'settings', 'data-testid="settings"')}${btn('Return to the coast', 'home')}`
          : screen === 'settings'
            ? `<div class="sheet-card"><span class="eyebrow">SOUND &amp; COMFORT</span><h2>A little<br>peace and quiet.</h2>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label>${k === 'music' ? 'Sunny soundtrack' : k === 'sfx' ? 'Building sounds' : 'Reduced motion'}<input type="checkbox" data-setting="${k}" data-testid="${k}" ${save.audio[k] ? 'checked' : ''}></label>`).join('')}</div>${btn('Back', 'back', 'data-testid="back"')}`
            : screen === 'policies' && c
              ? `<div class="sheet-card"><span class="eyebrow">THE RESEARCH DESK</span><h2>Good ideas.<br>Real consequences.</h2><p>A connected research lab enables policies and lowers their cost.</p></div>${RESEARCH.map((p, i) => btn(`<b>${p} · ${c.research.includes(i) ? 'Adopted' : '¤' + researchCost(c, i)}</b><small>${['Solar generation +25%.', 'Industrial pollution reduced.', 'Allows apartment towers.', 'Extends clinic coverage.', 'Wind generation +30%.', 'Tourism income +50%.', 'Extends fire coverage.', 'Water capacity +30%.', 'Improves the road economy.', 'Food production +40%.', 'Strengthens storm resilience.', 'Income +12%.'][i]}</small>`, 'research:' + i, `data-research="${i}" ${c.research.includes(i) ? 'disabled' : ''}`)).join('')}${btn('Back to the city', 'continue', 'data-testid="back"')}`
              : screen === 'budget' && c
                ? `<div class="sheet-card"><span class="eyebrow">CIVIC BALANCE SHEET</span><h2>Make the<br>numbers work.</h2><div class="tax"><b class="mono">${c.tax}% tax</b>${btn('− Lower', 'tax:-1')}${btn('+ Raise', 'tax:1')}</div><p>Tax affects household happiness and migration.</p><dl>${Object.entries(stats(c))
                    .filter(([k]) => !['poll', 'res', 'served'].includes(k))
                    .map(
                      ([k, v]) =>
                        `<div><dt>${k}</dt><dd>${typeof v === 'number' ? Math.round(v * 10) / 10 : String(v)}</dd></div>`,
                    )
                    .join('')}</dl></div>${btn('Back to the city', 'continue', 'data-testid="back"')}`
                : `<div class="sheet-card"><span class="eyebrow">BUILT ON A SUNNY IDEA</span><h2>Sunward City</h2><div class="cover">${cover}</div><p>An original portrait architectural maquette simulation rendered in Three.js.</p><p>All 36 charters, daily coast, and sandbox work offline. Progress stays on your device.</p></div>${btn('Back to the coast', 'home', 'data-testid="back"')}`
  }</main>`;
  wire();
}

function wire() {
  app.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(
    (b) =>
      (b.onclick = () => {
        const a = b.dataset.action!;
        sound.unlock();
        if (a === 'new') start();
        else if (a === 'daily') start(day() % 36, 'daily');
        else if (a === 'sandbox') start(4, 'sandbox');
        else if (a.startsWith('charter:')) start(Number(a.slice(8)));
        else if (a === 'next') start(((save.city?.scenario ?? 0) + 1) % 36);
        else if (a === 'restart') start(save.city?.scenario ?? 0, save.city?.mode ?? 'campaign');
        else if (a === 'continue') go('game');
        else if (a === 'advance') action({ type: 'advance' });
        else if (a === 'erase') {
          erase = !erase;
          render();
        } else if (a === 'rotate') {
          view?.rotate();
          if (save.city) updateGhostHand(save.city);
        } else if (a.startsWith('kind:')) {
          kind = a.slice(5) as Kind;
          erase = false;
          message = `${names[kind]}: tap a glowing parcel.`;
          render();
        } else if (a.startsWith('category:')) {
          category = a.slice(9);
          render();
        } else if (a.startsWith('research:')) {
          action({ type: 'research', index: Number(a.slice(9)) });
          go('policies');
        } else if (a.startsWith('tax:')) {
          action({ type: 'tax', value: save.city!.tax + Number(a.slice(4)) });
          go('budget');
        } else if (a === 'home') go('menu');
        else if (a === 'settings') {
          back = screen;
          go('settings');
        } else if (a === 'back') go(back);
        else go(a);
      }),
  );
  app.querySelectorAll<HTMLInputElement>('[data-setting]').forEach(
    (i) =>
      (i.onchange = () => {
        save.audio[i.dataset.setting as keyof AudioSettings] = i.checked;
        sound.settings = save.audio;
        persist();
        sound.unlock();
        sound.tone(293.66);
      }),
  );
}

addEventListener('resize', () => {
  view?.resize();
  if (save.city && screen === 'game') updateGhostHand(save.city);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'game') {
    persist();
    go('pause');
  }
});

Object.assign(window, {
  __sunward: {
    state: () => structuredClone(save.city),
    project: (index: number) => view?.project(index),
  },
});

render();
registerPWA();
