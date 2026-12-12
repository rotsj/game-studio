import './style.css';
import {
  BUILDINGS,
  RESEARCH,
  SCENARIOS,
  nearMissSummary,
  researchCost,
  validCity,
  type Action,
  type City,
  type Kind,
  type Mode,
} from './city';
import { createSunwardHost, toSunwardAction } from './sim/kernel';
import { CoastSound } from './coast-sound';
import {
  address,
  art,
  neighbors,
  network,
  seasonOf,
  seasons,
  spritePosition,
  summaryGoals as objectiveStatus,
  summaryStats as stats,
} from './maquette';
import { CityView } from './city-view';
import { CanvasCityView } from './canvas-city-view';
import { defaultAudio, readStored, registerPWA, writeStored, type AudioSettings } from './platform';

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
  sound = new CoastSound(save.audio),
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

let retainedGame: HTMLElement | undefined;
let screen = 'menu',
  back = 'menu',
  view: CityView | CanvasCityView | undefined,
  kind: Kind = 'road',
  erase = false,
  selected = -1,
  category = 'all',
  message = '',
  touchedBoard = false,
  advanceUntil = 0,
  unlockMonth: ReturnType<typeof setTimeout> | undefined;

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

const glyph = (k: Kind, size = 44) =>
  `<i class="kit-icon" aria-hidden="true" style="width:${size}px;height:${(size * 144) / 128}px;${spritePosition(k, size)}"></i>`;
const sign = (name: string, cls = '') => `<img class="sign ${cls}" src="${art(name + '.svg')}" alt="">`;
const cover = `<img src="${art('harbor-print.webp')}" alt="Terracotta rooftops and cypress trees above a sunlit Mediterranean harbor.">`;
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
  if (next === 'game' && save.city) {
    sound.coast(save.city);
    sound.cue('resume');
  } else {
    sound.stop();
    if (!document.hidden && (next === 'pause' || next === 'budget')) sound.cue(next);
  }
  render();
  scrollTo(0, 0);
}

function start(id = 0, mode: Mode = 'campaign') {
  if (retainedGame) {
    view?.dispose();
    view = undefined;
    retainedGame = undefined;
  }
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
  advanceUntil = 0;
  clearTimeout(unlockMonth);
  category = 'all';
  message = 'Lay the first road at the marked entrance.';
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
  const accepted =
    a.type === 'build'
      ? !old.cells[a.index!]?.kind && next.cells[a.index!].kind === a.kind
      : a.type === 'demolish'
        ? Boolean(old.cells[a.index!]?.kind && !next.cells[a.index!].kind)
        : a.type === 'research'
          ? next.research.length > old.research.length
          : a.type === 'advance'
            ? next.month > old.month
            : next.tax !== old.tax;
  message = accepted
    ? a.type === 'tax'
      ? `Tax rate set to ${next.tax}%.`
      : next.log[0]
    : next.log[0] !== old.log[0]
      ? next.log[0]
      : a.type === 'research'
        ? 'A connected lab and the listed funds are required.'
        : a.type === 'build' && old.cells[a.index!]?.kind
          ? 'This lot is occupied. Choose Clear to reclaim it.'
          : 'Choose an outlined parcel with suitable terrain and enough funds.';
  settle();
  persist();
  const cue = !accepted
    ? 'reject'
    : next.status !== old.status
      ? next.status
      : next.disaster && a.type === 'advance'
        ? 'flood'
        : a.type === 'advance'
          ? 'month'
          : a.type === 'build'
            ? a.kind!
            : a.type === 'research'
              ? 'policy'
              : a.type;
  sound.cue(cue);
  if (screen === 'game') sound.coast(next);
  if (a.type === 'advance' && accepted) advanceUntil = performance.now() + 500;
  render();
  if (a.type === 'advance' && accepted) {
    const board = app.querySelector('.city-window');
    board?.animate(
      [
        { filter: 'brightness(1)' },
        { filter: save.audio.reducedMotion ? 'brightness(.97)' : 'brightness(.66) sepia(.28)' },
        { filter: 'brightness(1)' },
      ],
      { duration: 500 },
    );
    clearTimeout(unlockMonth);
    unlockMonth = setTimeout(() => {
      if (screen === 'game') {
        const b = app.querySelector<HTMLButtonElement>('[data-action="advance"]');
        if (b) b.disabled = save.city?.status !== 'active';
      }
    }, 510);
  }
  if (a.index !== undefined && (a.type === 'build' || a.type === 'demolish') && accepted) {
    effect(a.index, a.type === 'demolish' ? 'dust' : 'spark', next.lastSynergy);
    if (a.type === 'build') traceConnections(a.index, next);
    if (a.type === 'build' && next.lastSynergy) sound.cue('crowd');
    if (a.type === 'build' && !stats(old).served && stats(next).served) sound.cue('utility');
  }
  if ((a.type === 'tax' || a.type === 'research') && accepted && !save.audio.reducedMotion) {
    app
      .querySelector(a.type === 'tax' ? '.tax' : `[data-research="${a.index}"]`)
      ?.animate([{ backgroundColor: '#dbc393' }, { backgroundColor: 'transparent' }], {
        duration: 420,
      });
  }
  if (a.type === 'advance' && next.disaster) effect(SCENARIOS[next.scenario].entrance, 'rain');
}

function pick(i: number) {
  if (screen !== 'game' || save.city?.status !== 'active') return;
  touchedBoard = true;
  selected = i;
  action(erase ? { type: 'demolish', index: i } : { type: 'build', index: i, kind });
}

const displayNumber = (n: number) => String(Math.round(n * 10) / 10);
const floodReport = (c: City) =>
  c.disaster ? esc(c.disaster.replace(/\d+\.\d+/g, (n) => displayNumber(Number(n)))) : '';

function services(c: City) {
  const s = stats(c);
  const service = (id: 'water' | 'power' | 'food') =>
    `<span class="${s[id] < s.homes ? 'short' : ''}">${sign(id)}${id} <b>${displayNumber(s[id])}</b>${s[id] < s.homes ? ' !' : ''}</span>`;
  return `<div class="services">${service('water')}${service('power')}${service('food')}</div>`;
}

function topHud(c: City) {
  const sc = SCENARIOS[c.scenario],
    s = stats(c),
    net = s.income - s.upkeep;
  const goals = objectiveStatus(c);
  const title = c.mode === 'sandbox' ? 'Sandbox coast' : sc.name;
  return `<header class="mast play-heading"><div class="mast-id">${sign('sun')}<div><span class="eyebrow">Sunward City</span><h1>${title}</h1></div></div><div class="hud-actions-top">${btn(iconSvg.rotate, 'rotate', 'class="icon-btn" aria-label="Rotate city"')}${btn(iconSvg.pause, 'pause', 'class="icon-btn" data-testid="pause" aria-label="Pause"')}</div></header>
    <div class="ledger"><div><span>Treasury</span><b>¤${Math.floor(c.cash)}</b><small>${net >= 0 ? '+' : ''}${net}/mo</small></div><div><span>Month</span><b>${c.month}${c.mode === 'sandbox' ? '' : ' / ' + sc.days}</b></div><div><span>Residents</span><b>${displayNumber(s.res)} / ${s.homes}</b></div></div>
    <div class="survey-row">${services(c)}<details class="objectives"><summary><span>${sign('shield')} Goals</span><b>${c.mode === 'sandbox' ? 'Open charter' : goals.filter((o) => o.met).length + ' / ' + goals.length}</b></summary><div>${sc.brief}${goals.map((o) => `<p>${o.met ? '✓' : '○'} ${o.label}<b>${Math.round(o.current)}/${o.target}</b></p>`).join('')}</div></details></div>`;
}

function bottomHud(c: City) {
  const district = SCENARIOS[c.scenario];
  const chosen = BUILDINGS.find((b) => b.kind === kind)!;
  const parcel = selected >= 0 ? c.cells[selected] : undefined;
  return `
    <div class="dispatch-pill" role="status">${esc(message || c.log[0])}</div>
    <div class="toolbar">${btn('Advance →', 'advance', 'class="primary" data-testid="advance" ' + (c.status !== 'active' || performance.now() < advanceUntil ? 'disabled' : ''))}${btn('Clear', 'erase', `aria-pressed="${erase}"`)}${btn('Policy', 'policies')}${btn('Tax ' + c.tax + '%', 'budget')}</div>
    <section class="dock"><div class="dock-heading"><h2>Build catalogue</h2><span>${kind === 'road' ? 'Infrastructure' : chosen.role}</span></div>
    <div class="categories">${Object.keys(groups)
      .map((k) => btn(k, 'category:' + k, `aria-pressed="${category === k}"`))
      .join('')}</div>
    <div class="buildings">${BUILDINGS.filter((b) => groups[category].includes(b.kind))
      .map((b) =>
        btn(
          `${glyph(b.kind)}<b>${names[b.kind]}</b><small>¤${b.cost}</small>`,
          'kind:' + b.kind,
          `data-kind="${b.kind}" aria-label="Build ${names[b.kind]}" aria-pressed="${kind === b.kind && !erase}"`,
        ),
      )
      .join('')}</div></section>
    ${c.disaster ? `<aside class="storm-report" role="status">${sign('shield')}<div><b>Flood response</b><p>${floodReport(c)}</p></div></aside>` : ''}
    <section class="inspector"><div>${sign(erase ? 'invalid' : 'select')}<span>${parcel ? 'Parcel ' + address(selected) + ' · ' + parcel.terrain : district.terrain.split(' /')[0]}</span></div><b>${parcel?.kind ? names[parcel.kind] : erase ? 'Clear parcel' : names[kind]}</b><p>${parcel?.kind ? BUILDINGS.find((b) => b.kind === parcel.kind)!.effect : erase ? 'Tap an occupied lot to recover 35% of its cost.' : chosen.effect}</p></section>`;
}
function resultModal(c: City) {
  if (c.status === 'active') return '';
  const won = c.status === 'won';
  const s = stats(c);
  const leftoverBonus = won ? Math.floor(c.cash * 0.5) : 0;
  return `<div class="result-overlay">
    <section class="result" style="background-image:url('${art('charter-' + SCENARIOS[c.scenario].family + '.webp')}')" role="dialog" aria-modal="true" aria-labelledby="result-title">
      <span class="eyebrow">${won ? 'A CITY WORTH CALLING HOME' : 'CHARTER ENDED'}</span>
      <h2 id="result-title">${won ? 'Charter fulfilled' : c.cash < 0 ? 'Treasury exhausted' : !stats(c).served ? 'Homes without services' : 'An empty settlement'}</h2>
      ${!won ? `<div class="near-miss">${esc(nearMissSummary(c))}</div>` : ''}
      <p class="mono">${c.month} months · ${displayNumber(s.res)} residents · score ${s.score + leftoverBonus}</p>
      ${won ? btn('Next charter →', 'next', 'class="primary"') : ''}
      ${btn(won ? 'Replay charter' : 'Instant retry →', 'restart', `class="${won ? '' : 'primary'}" data-testid="restart"`)}
      ${btn('Choose a city challenge', 'atlas')}
      ${btn('Back to the coast', 'home')}
    </section>
  </div>`;
}

function positionMarks(stage: HTMLElement) {
  const canvas = stage.querySelector('canvas');
  if (!view || !canvas) return;
  const rect = stage.getBoundingClientRect();
  const canvasRect = canvas.getBoundingClientRect();
  for (const mark of stage.querySelectorAll<HTMLElement>('.map-marks [data-parcel]')) {
    const p = view.project(Number(mark.dataset.parcel), canvasRect);
    mark.style.left = p.x - rect.x + 'px';
    mark.style.top = p.y - rect.y + 'px';
  }
}

function updateMarks(c: City) {
  const stage = app.querySelector<HTMLElement>('.city-window'),
    layer = stage?.querySelector('.map-marks');
  if (!view || !stage || !layer) return;
  const net = network(c, kind, erase);
  const fragment = document.createDocumentFragment();
  const append = (i: number, cls: string, label: string, text: string) => {
    const mark = document.createElement('span');
    mark.dataset.parcel = String(i);
    mark.className = cls;
    mark.textContent = text;
    mark.setAttribute('aria-label', label);
    mark.title = label;
    fragment.append(mark);
  };
  if (!touchedBoard && !c.cells[net.entrance].kind)
    append(net.entrance, 'ghost-hand', 'Road entrance', 'Entrance');
  c.cells.forEach((_, i) => {
    const m = net.mark(i);
    if (m)
      append(
        i,
        'placard ' + (m === '×' || m === '!' ? 'shortage' : ''),
        m === '×' ? 'Disconnected' : m === '!' ? 'Utility shortage' : 'Connected utility',
        m,
      );
  });
  const residentRoads = Array.from(net.roads);
  if (residentRoads.length >= 3) {
    const at = residentRoads[(c.month * 3 + 1) % residentRoads.length];
    append(at, 'citizen', 'Street activity', '');
    if (c.population && residentRoads.length >= 5)
      append(residentRoads[(c.month + 4) % residentRoads.length], 'streetcar', 'Service vehicle', '');
  }
  layer.replaceChildren(fragment);
  positionMarks(stage);
  stage.dataset.season = String(seasonOf(c));
  const inspection = stage.querySelector<HTMLElement>('.map-parcel');
  if (inspection) {
    inspection.hidden = selected < 0;
    inspection.textContent =
      selected < 0
        ? ''
        : address(selected) +
          ' · ' +
          (c.cells[selected].kind ? names[c.cells[selected].kind!] : c.cells[selected].terrain);
  }
  const target = stage.querySelector('.map-goal');
  if (target) {
    const remaining = objectiveStatus(c).filter((o) => !o.met);
    const next = remaining.find((o) => o.label !== 'Charter days') ?? remaining[0];
    target.textContent =
      c.mode === 'sandbox'
        ? 'Sandbox'
        : next
          ? `${next.label === 'Connected utilities' ? 'Linked utilities' : next.label === 'Charter days' ? 'Charter months' : next.label} ${Math.round(next.current)}/${next.target}`
          : 'Goals met';
  }
  const season = stage.querySelector('.map-season');
  if (season)
    season.textContent = seasons[seasonOf(c)] + ' · ' + SCENARIOS[c.scenario].terrain.split(' /')[0];
  const combo = stage.querySelector<HTMLElement>('.combo-pill');
  if (combo) {
    combo.hidden = !c.combo;
    combo.textContent = '×' + c.combo + ' synergy';
  }
}
function preview(i: number) {
  const el = app.querySelector<HTMLElement>('.preview-label');
  if (!el || !save.city) return;
  el.hidden = i < 0;
  if (i < 0) return;
  const c = save.city,
    net = network(c, kind, erase),
    valid = net.legal.has(i);
  el.classList.toggle('invalid', !valid);
  el.textContent =
    address(i) +
    ' · ' +
    (valid
      ? erase
        ? 'Clear lot'
        : names[kind] + ' ¤' + BUILDINGS.find((b) => b.kind === kind)!.cost
      : c.cells[i].kind
        ? 'Occupied'
        : 'Unavailable') +
    (valid && net.linked(i) ? ' · Road linked' : '');
}
function traceConnections(index: number, city: City) {
  const stage = app.querySelector<HTMLElement>('.city-window');
  if (!stage || !view || save.audio.reducedMotion) return;
  const rect = stage.getBoundingClientRect(),
    from = view.project(index),
    net = network(city, kind, erase);
  const links = neighbors(index).filter((i) => city.cells[i].kind && net.linked(i));
  if (!links.length) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'network-trace');
  svg.setAttribute('aria-hidden', 'true');
  for (const i of links) {
    const to = view.project(i),
      line = document.createElementNS(svg.namespaceURI, 'line');
    for (const [key, value] of Object.entries({
      x1: from.x - rect.x,
      y1: from.y - rect.y,
      x2: to.x - rect.x,
      y2: to.y - rect.y,
      pathLength: 1,
    }))
      line.setAttribute(key, String(value));
    svg.append(line);
  }
  stage.append(svg);
  setTimeout(() => svg.remove(), 210);
}
function effect(i: number, name: string, text?: string) {
  const stage = app.querySelector<HTMLElement>('.city-window');
  if (!view || !stage) return;
  const p = view.project(i),
    rect = stage.getBoundingClientRect(),
    el = document.createElement('i');
  el.className = 'effect ' + name;
  el.style.left = p.x - rect.x + 'px';
  el.style.top = p.y - rect.y + 'px';
  stage.append(el);
  if (text && !save.audio.reducedMotion) {
    const tag = document.createElement('span');
    tag.textContent = text;
    tag.className = 'synergy-tag';
    el.append(tag);
  }
  setTimeout(() => el.remove(), 720);
}
function render() {
  document.body.classList.toggle('quiet', save.audio.reducedMotion);
  const c = save.city;
  if (screen === 'game' && c) {
    if (retainedGame) {
      app.replaceChildren(retainedGame);
      retainedGame = undefined;
    }
    if (!view || !app.querySelector('canvas')) {
      view?.dispose();
      app.innerHTML =
        '<main class="game"><div id="hud-top"></div><section class="city-window" data-testid="game-board"><canvas data-testid="city-canvas" aria-label="Coastal city. Hold a parcel to preview, then release to build."></canvas><div class="map-marks"></div><div class="map-season"></div><div class="map-parcel" hidden></div><div class="map-goal"></div><div class="preview-label" hidden></div><div class="combo-pill" hidden></div></section><div id="hud-bottom"></div><div id="hud-result"></div></main>';
      const canvas = app.querySelector('canvas')!;
      try {
        view = new CityView(canvas, pick, preview, () => save.audio.reducedMotion);
      } catch {
        const fallback = canvas.cloneNode(false) as HTMLCanvasElement;
        canvas.replaceWith(fallback);
        view = new CanvasCityView(fallback, pick, preview, () => save.audio.reducedMotion);
      }
    }
    const catalogueScroll = app.querySelector('.buildings')?.scrollLeft ?? 0;
    const catalogueY = app.querySelector('.buildings')?.scrollTop ?? 0;
    const lastFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement.dataset.action : undefined;
    const goalsOpen = app.querySelector<HTMLDetailsElement>('.objectives')?.open ?? false;
    app.querySelector('#hud-top')!.innerHTML = topHud(c);
    app.querySelector('#hud-bottom')!.innerHTML = bottomHud(c);
    app.querySelector('#hud-result')!.innerHTML = resultModal(c);
    app.querySelector<HTMLDetailsElement>('.objectives')!.open = goalsOpen;
    app.querySelector('.buildings')!.scrollTo(catalogueScroll, catalogueY);
    if (lastFocus)
      app.querySelector<HTMLElement>(`[data-action="${lastFocus}"]`)?.focus({ preventScroll: true });
    view.resize();
    view.update(c, selected, kind, erase);
    updateMarks(c);
    wire();
    return;
  }
  if (['pause', 'policies', 'budget', 'settings'].includes(screen) && view) {
    retainedGame = app.querySelector<HTMLElement>('.game') ?? retainedGame;
    retainedGame?.querySelector('canvas')?.dispatchEvent(new PointerEvent('pointercancel'));
  } else {
    view?.dispose();
    view = undefined;
    retainedGame = undefined;
  }
  app.innerHTML = `<main class="${screen === 'menu' ? 'menu' : 'sheet'}">${
    screen === 'menu'
      ? `<section class="postcard cover-art"><div class="cover">${cover}</div><div class="post-title"><span class="eyebrow">${sign('sun')} Coastal charters</span><h1>Sunward<br>City</h1></div></section><section class="arrival"><span class="eyebrow">Municipal planning office</span><h2>Welcome to the coast.</h2><p class="tagline">Lay the roads, bring water to the cottages, and grow a town along the shore.</p>${c ? btn('Continue your city →', 'continue', 'class="primary" data-testid="continue"') : ''}${btn('Build a new city →', 'new', `class="${c ? '' : 'primary'}" data-testid="new-game"`)}<div class="duo">${btn('Choose a city challenge', 'atlas')}${btn('Daily coast', 'daily')}</div>${btn('Open a sandbox city', 'sandbox')}<footer><span>${save.cleared.filter(Boolean).length} / 36 charters</span>${btn('Settings', 'settings', 'data-testid="settings"')}${btn('Credits', 'credits', 'data-testid="credits"')}</footer></section>`
      : screen === 'atlas'
        ? `<span class="eyebrow">SIX CIVIC FAMILIES</span><h2>Find your<br>next horizon.</h2><p class="mono">${save.cleared.filter(Boolean).length}/36 completed · ${save.months} months · ${save.losses} retries</p><div class="charters">${SCENARIOS.map((s) => btn(`<span class="charter-no">Charter ${String(s.id + 1).padStart(2, '0')}</span><b>${s.name}</b><small>${s.terrain} · ${s.days} months</small><em>${save.cleared[s.id] ? '✓ score ' + save.best[s.id] : s.brief}</em>`, 'charter:' + s.id, `data-charter="${s.id}" style="background-image:url('${art('charter-' + s.family + '.webp')}')"`)).join('')}</div>${btn('Back to the coast', 'home', 'data-testid="back"')}`
        : screen === 'pause'
          ? `<div class="sheet-card"><span class="eyebrow">PLANNING PAUSED</span><h2>Your coast<br>can wait.</h2></div>${btn('Resume planning', 'continue', 'class="gold" data-testid="resume"')}${btn('Restart this charter', 'restart', 'data-testid="restart"')}${btn('Settings', 'settings', 'data-testid="settings"')}${btn('Return to the coast', 'home')}`
          : screen === 'settings'
            ? `<div class="sheet-card"><span class="eyebrow">SOUND &amp; COMFORT</span><h2>A little<br>peace and quiet.</h2>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label>${k === 'music' ? 'Sunny soundtrack' : k === 'sfx' ? 'Building sounds' : 'Reduced motion'}<input type="checkbox" data-setting="${k}" data-testid="${k}" ${save.audio[k] ? 'checked' : ''}></label>`).join('')}</div>${btn('Back', 'back', 'data-testid="back"')}`
            : screen === 'policies' && c
              ? `<div class="sheet-card"><span class="eyebrow">THE RESEARCH DESK</span><h2>Good ideas.<br>Real consequences.</h2><p>A connected research lab enables policies and lowers their cost.</p><p role="status">${esc(message)}</p></div>${RESEARCH.map((p, i) => btn(`<img class="seal" alt="" src="${art('seal-' + i + '.svg')}"><b>${p} · ${c.research.includes(i) ? 'Adopted' : '¤' + researchCost(c, i)}</b><small>${['Solar generation +25%.', 'Industrial pollution reduced.', 'Allows apartment towers.', 'Extends clinic coverage.', 'Wind generation +30%.', 'Tourism income +50%.', 'Extends fire coverage.', 'Water capacity +30%.', 'Improves the road economy.', 'Food production +40%.', 'Strengthens storm resilience.', 'Income +12%.'][i]}</small>`, 'research:' + i, `data-research="${i}" ${c.research.includes(i) ? 'disabled' : ''}`)).join('')}${btn('Back to the city', 'continue', 'data-testid="back"')}`
              : screen === 'budget' && c
                ? `<div class="sheet-card"><span class="eyebrow">CIVIC BALANCE SHEET</span><h2>Make the<br>numbers work.</h2><div class="tax"><b class="mono">${c.tax}% tax</b>${btn('− Lower', 'tax:-1')}${btn('+ Raise', 'tax:1')}</div><p>Tax affects household happiness and migration.</p><dl>${Object.entries(
                    stats(c),
                  )
                    .filter(([k]) => !['poll', 'res', 'served'].includes(k))
                    .map(
                      ([k, v]) =>
                        `<div><dt>${k}</dt><dd>${typeof v === 'number' ? Math.round(v * 10) / 10 : String(v)}</dd></div>`,
                    )
                    .join('')}</dl></div>${btn('Back to the city', 'continue', 'data-testid="back"')}`
                : `<div class="sheet-card"><span class="eyebrow">BUILT ON A SUNNY IDEA</span><h2>Sunward City</h2><div class="cover">${cover}</div><p>Original coastal miniatures, cartography, music and sound by Small Worlds Arcade. Work Sans and IBM Plex Mono are distributed under the SIL Open Font License.</p><p>All 36 charters, daily coast, and sandbox work offline. Progress stays on your device.</p></div>${btn('Back to the coast', 'home', 'data-testid="back"')}`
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
        else if (a === 'advance') {
          if (performance.now() >= advanceUntil) action({ type: 'advance' });
        } else if (a === 'erase') {
          sound.cue('clear');
          erase = !erase;
          render();
        } else if (a === 'rotate') {
          sound.cue('rotate');
          view?.rotate();
          const stage = app.querySelector<HTMLElement>('.city-window');
          if (stage) positionMarks(stage);
        } else if (a.startsWith('kind:')) {
          sound.cue('select');
          kind = a.slice(5) as Kind;
          erase = false;
          message = BUILDINGS.find((b) => b.kind === kind)!.effect;
          render();
          if (innerWidth <= 760) scrollTo(0, 0);
        } else if (a.startsWith('category:')) {
          if (category !== a.slice(9)) {
            category = a.slice(9);
            render();
          }
        } else if (a.startsWith('research:')) {
          action({ type: 'research', index: Number(a.slice(9)) });
        } else if (a.startsWith('tax:')) {
          action({ type: 'tax', value: save.city!.tax + Number(a.slice(4)) });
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
        document.body.classList.toggle('quiet', save.audio.reducedMotion);
        sound.cue('select');
      }),
  );
}

addEventListener('resize', () => {
  view?.resize();
  const stage = app.querySelector<HTMLElement>('.city-window');
  if (stage) positionMarks(stage);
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
