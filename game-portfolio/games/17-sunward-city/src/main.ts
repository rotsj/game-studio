import './style.css';
import {
  BUILDINGS,
  RESEARCH,
  SCENARIOS,
  act as actCity,
  fresh,
  stats,
  validCity,
  objectiveStatus,
  researchCost,
  type City,
  type Kind,
  type Mode,
  type Action,
} from './city';
import { CityView } from './city-view';
import { CanvasCityView } from './canvas-city-view';
import {
  Sound,
  defaultAudio,
  readStored,
  writeStored,
  registerPWA,
  type AudioSettings,
} from './platform';
type Save = {
  v: 3;
  city: City | null;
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
  sound = new Sound(save.audio, [196, 246.94, 293.66, 392, 329.63, 293.66], 'sine');
let screen = 'menu',
  back = 'menu',
  view: CityView | CanvasCityView | undefined,
  kind: Kind = 'road',
  erase = false,
  selected = -1,
  category = 'all',
  message = '',
  lesson = false;
const persist = () => writeStored('sunward-city', save),
  btn = (label: string, a: string, attrs = '') =>
    `<button data-action="${a}" ${attrs}>${label}</button>`,
  esc = (s: string) =>
    s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const names: Record<Kind, string> = {
  road: 'Road',
  home: 'Cottage',
  shop: 'Corner shop',
  farm: 'Farm',
  factory: 'Workshop',
  solar: 'Solar garden',
  wind: 'Wind turbine',
  park: 'Pocket park',
  clinic: 'Clinic',
  school: 'School',
  fire: 'Fire station',
  water: 'Water tower',
  recycle: 'Recycling',
  port: 'Harbor',
  hotel: 'Hotel',
  lab: 'Research lab',
  police: 'Police station',
  market: 'Food market',
  library: 'Library',
  stadium: 'Stadium',
  tower: 'Apartments',
  mine: 'Quarry',
  dam: 'Tidal dam',
  shelter: 'Storm shelter',
};
const groups: Record<string, Kind[]> = {
  all: BUILDINGS.map((b) => b.kind),
  homes: ['home', 'tower', 'shop', 'market'],
  utilities: ['road', 'water', 'solar', 'wind', 'dam', 'farm'],
  civic: ['park', 'clinic', 'school', 'fire', 'police', 'library', 'shelter'],
  work: ['factory', 'mine', 'recycle', 'lab', 'port', 'hotel', 'stadium'],
};
const glyph = (k: Kind) =>
  `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M4 32L20 39 37 31 20 24Z" fill="#76bd87"/>${k === 'road' ? '<path d="M9 29L28 14 35 20 16 35Z" fill="#456d7b"/><path d="M16 29L28 19" stroke="#ffda68" stroke-width="2"/>' : k === 'park' || k === 'farm' ? '<path d="M19 31V16" stroke="#916442" stroke-width="4"/><circle cx="20" cy="15" r="11" fill="#2c9e67"/>' : k === 'water' || k === 'wind' ? '<path d="M14 32L17 12H25L29 32" fill="#d6edf0"/><ellipse cx="21" cy="12" rx="12" ry="9" fill="#4cbbd2"/>' : '<path d="M10 30V14L22 8 33 14V29L22 35Z" fill="#f9cf65"/><path d="M7 15L21 4 36 14 22 21Z" fill="#f17c53"/><path d="M22 21V35L33 29V17Z" fill="#ddad4e"/><path d="M13 21V26M18 24V29" stroke="#4d93a5" stroke-width="3"/>'}</svg>`;
const cover = `<svg viewBox="0 0 400 250" aria-hidden="true"><path d="M0 199L195 103 400 195 207 284Z" fill="#3ab8d3"/><path d="M31 179L191 104 359 181 207 249Z" fill="#f1db95"/><path d="M44 168L191 100 346 174 207 231Z" fill="#85cd78"/><path d="M78 176L240 104 258 113 96 185ZM142 112L288 180 269 188 123 121Z" fill="#547b82"/><path d="M104 157V91L143 71 180 91V154L143 174Z" fill="#ffd273"/><path d="M98 92L141 60 185 91 143 115Z" fill="#ee7953"/><path d="M143 115V174L180 154V98Z" fill="#e4b252"/><path d="M115 117V132M131 126V141" stroke="#4b9caf" stroke-width="8"/><path d="M207 164V57L238 41 271 57V164L238 184Z" fill="#f3eee1"/><path d="M238 73V184L271 164V57Z" fill="#b9dcda"/><path d="M214 76V91M227 83V98M214 106V121M227 113V128M214 136V151M227 143V158" stroke="#5baec7" stroke-width="6"/><path d="M208 57L238 39 274 56 240 75Z" fill="#f5cc59"/><path d="M302 184V132" stroke="#9b7145" stroke-width="9"/><circle cx="301" cy="126" r="25" fill="#349e60"/><path d="M56 169V129" stroke="#9b7145" stroke-width="7"/><circle cx="55" cy="125" r="19" fill="#439b5d"/><circle cx="339" cy="36" r="22" fill="#ffd55f"/><path d="M10 233Q51 218 82 234M286 234Q331 218 374 235" fill="none" stroke="#96e5e9" stroke-width="5"/></svg>`;
const day = () => Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));
function go(next: string) {
  screen = next;
  if (next === 'game') sound.resume();
  else sound.stop();
  render();
  scrollTo(0, 0);
}
function start(id = 0, mode: Mode = 'campaign') {
  save.city = fresh(id, mode);
  save.city.seed = mode === 'daily' ? day() : id;
  save.recorded = false;
  selected = -1;
  kind = 'road';
  erase = false;
  message = 'Begin at the golden entrance. Extend roads before placing services.';
  persist();
  go(save.seen ? 'game' : 'tutorial');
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
    next = actCity(old, a);
  save.city = next;
  if (a.type === 'advance' && next.month > old.month) save.months++;
  message =
    next === old
      ? 'That parcel needs suitable terrain, a connected road and enough treasury.'
      : next.log[0];
  settle();
  persist();
  sound.tone(a.type === 'advance' ? 392 : 293.66, 0.12);
  render();
}
function pick(i: number) {
  if (screen !== 'game' || save.city?.status !== 'active') return;
  selected = i;
  action(erase ? { type: 'demolish', index: i } : { type: 'build', index: i, kind });
}
function header(c: City) {
  const s = stats(c);
  return `<header><div><span class="eyebrow">${c.mode === 'sandbox' ? 'OPEN CITY' : c.mode === 'daily' ? 'TODAY’S CHARTER' : SCENARIOS[c.scenario].name}</span><strong>SUNWARD CITY</strong></div>${btn('Ⅱ', 'pause', 'data-testid="pause" aria-label="Pause"')}</header><div class="treasury"><b>¤ ${Math.floor(c.cash)}</b><span>Month <b>${c.month}</b></span><span><b>${s.res}</b> residents</span><span>${Math.round(c.happiness ?? 50)}% happy</span></div>`;
}
function dashboard(c: City) {
  const s = stats(c);
  return `<div class="supply"><span class="${s.power < s.homes ? 'short' : ''}">⚡ <b>${Math.round(s.power)}</b> power</span><span class="${s.water < s.homes ? 'short' : ''}">◒ <b>${Math.round(s.water)}</b> water</span><span class="${s.food < s.homes ? 'short' : ''}">✿ <b>${Math.round(s.food)}</b> food</span><span><b>${s.pollution}</b> haze</span></div><div class="monthly"><span>Income <b>+${s.income}</b> · upkeep <b>−${s.upkeep}</b></span><span>Capacity ${s.homes} · jobs ${s.jobs}</span></div><div class="toolbar">${btn('Advance month →', 'advance', 'class="primary" data-testid="advance" ' + (c.status !== 'active' ? 'disabled' : ''))}${btn('↻ View', 'rotate', 'aria-label="Rotate city"')}${btn(erase ? 'Clearing' : 'Clear', 'erase', 'aria-pressed="' + erase + '"')}</div><div class="goals">${
    c.mode === 'sandbox'
      ? '<b>Your city, your pace.</b><small>Keep services connected and the treasury solvent. Sandbox continues beyond charter targets.</small>'
      : objectiveStatus(c)
          .map(
            (o) =>
              `<span class="${o.met ? 'met' : ''}">${o.met ? '✓' : '○'} ${o.label}<b>${Math.round(o.current)}/${o.target}</b></span>`,
          )
          .join('')
  }</div><p class="dispatch" role="status">${esc(message || c.log[0])}</p>`;
}
function tools(c: City) {
  if (c.status !== 'active')
    return `<section class="result"><span class="eyebrow">${c.status === 'won' ? 'A CITY WORTH CALLING HOME' : 'A CHARTER TO LEARN FROM'}</span><h2>${c.status === 'won' ? 'Charter fulfilled' : 'Treasury exhausted'}</h2><p>${c.month} months · ${stats(c).res} residents · civic score ${stats(c).score}</p>${c.status === 'won' ? btn('Next charter →', 'next', 'class="primary"') : ''}${btn('Plan this charter again', 'restart', 'data-testid="restart"')}${btn('Choose a city challenge', 'atlas')}${btn('Back to the coast', 'home')}</section>`;
  return `<section class="planning"><div class="categories">${Object.keys(groups)
    .map((k) => btn(k, 'category:' + k, 'aria-pressed="' + (category === k) + '"'))
    .join('')}</div><div class="buildings">${BUILDINGS.filter((b) =>
    groups[category].includes(b.kind),
  )
    .map((b) =>
      btn(
        `${glyph(b.kind)}<b>${names[b.kind]}</b><small>¤${b.cost}</small>`,
        'kind:' + b.kind,
        `data-kind="${b.kind}" aria-label="Build ${names[b.kind]}" aria-pressed="${kind === b.kind && !erase}"`,
      ),
    )
    .join(
      '',
    )}</div><p class="tool-detail"><b>${erase ? 'Clear a parcel' : names[kind]}</b> · ${erase ? 'Recover some materials. Removing a road may disconnect districts.' : BUILDINGS.find((b) => b.kind === kind)!.effect}</p><div class="planning-links">${btn('Policies · ' + c.research.length + '/12', 'policies')}${btn('Budget & services', 'budget')}</div></section>`;
}
function render() {
  const c = save.city;
  if (screen === 'game' && c) {
    if (!view || !app.querySelector('canvas')) {
      view?.dispose();
      app.innerHTML =
        '<main class="game"><div id="game-head"></div><div class="city-window" data-testid="game-board"><canvas data-testid="city-canvas" aria-label="Three dimensional city. Tap a parcel to build the selected structure."></canvas><span class="map-label">GOLD = ENTRANCE · TAP A PARCEL</span></div><div id="dashboard"></div><div id="planning"></div></main>';
      try {
        view = new CityView(app.querySelector('canvas')!, pick);
      } catch {
        view = new CanvasCityView(app.querySelector('canvas')!, pick);
      }
    }
    app.querySelector('#game-head')!.innerHTML = header(c);
    app.querySelector('#dashboard')!.innerHTML = dashboard(c);
    app.querySelector('#planning')!.innerHTML = tools(c);
    view.update(c, selected);
    wire();
    return;
  }
  view?.dispose();
  view = undefined;
  app.innerHTML = `<main class="${screen === 'menu' ? 'menu' : 'sheet'}">${
    screen === 'menu'
      ? `<p class="eyebrow">THIRTY-SIX PLACES TO BEGIN</p><h1>SUNWARD<br><span>CITY</span></h1><div class="cover">${cover}</div><p class="tagline">Build roads, homes and services to meet your city’s goals. Keep the power on and stay within budget.</p>${c ? btn('Continue your city', 'continue', 'class="primary" data-testid="continue"') : ''}${btn('Build a new city', 'new', 'class="gold" data-testid="new-game"')}<div class="duo">${btn('Choose a city challenge', 'atlas')}${btn('Daily coast', 'daily')}</div>${btn('Open a sandbox city', 'sandbox')}<div class="duo">${btn('Settings', 'settings', 'data-testid="settings"')}${btn('Credits', 'credits', 'data-testid="credits"')}</div><p class="fine">${save.cleared.filter(Boolean).length}/36 charters · 24 buildings · no purchases</p>`
      : screen === 'tutorial'
        ? `<span class="eyebrow">YOUR FIRST PLANNING MEETING</span><h2>Everything begins<br>with a connection.</h2><p>Extend roads from the golden entrance. Every building needs an adjacent connected road. Water, health and safety also depend on service coverage.</p><div class="lesson"><span>ENTRANCE</span><i>${lesson ? '━ ━ ━' : '· · ·'}</i><span>${lesson ? 'CONNECTED' : 'COTTAGE'}</span></div>${btn(lesson ? 'The road reaches your neighborhood.' : 'Practice: connect the road', 'lesson', 'data-action="lesson"')}<p>Give homes power, water and food before advancing a month. Residents move in when they are happy. High tax raises the rate but can reduce growth and income.</p><p>Different terrain supports different districts. Check your charter objectives and build a research lab to adopt policies.</p>${btn('Open planning table', 'tutorial', 'class="gold" data-testid="tutorial-start" ' + (lesson ? '' : 'disabled'))}`
        : screen === 'atlas'
          ? `<span class="eyebrow">SIX DIFFERENT CIVIC AMBITIONS</span><h2>Find your<br>next horizon.</h2><p>${save.cleared.filter(Boolean).length}/36 completed · ${save.months} months managed · ${save.losses} learning experiences</p><div class="charters">${SCENARIOS.map((s) => btn(`<span class="charter-no">${s.id + 1}</span><b>${s.name}</b><small>${s.terrain} · ${s.days} months</small><em>${save.cleared[s.id] ? '✓ score ' + save.best[s.id] : s.brief}</em>`, 'charter:' + s.id, `data-charter="${s.id}"`)).join('')}</div>${btn('Back to the coast', 'home', 'data-testid="back"')}`
          : screen === 'pause'
            ? `<span class="eyebrow">PLANNING TAKES A BREATH</span><h2>Your coast<br>can wait.</h2>${btn('Resume planning', 'continue', 'class="gold" data-testid="resume"')}${btn('Restart this charter', 'restart', 'data-testid="restart"')}${btn('Settings', 'settings', 'data-testid="settings"')}${btn('Return to the coast', 'home')}`
            : screen === 'settings'
              ? `<span class="eyebrow">SOUND & COMFORT</span><h2>A little<br>peace and quiet.</h2>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label>${k === 'music' ? 'Sunny soundtrack' : k === 'sfx' ? 'Building sounds' : 'Reduced motion'}<input type="checkbox" data-setting="${k}" data-testid="${k}" ${save.audio[k] ? 'checked' : ''}></label>`).join('')}${btn('Back', 'back', 'data-testid="back"')}`
              : screen === 'policies' && c
                ? `<span class="eyebrow">THE RESEARCH DESK</span><h2>Good ideas.<br>Real consequences.</h2><p>A connected research lab enables policies and reduces their cost. Each policy can be adopted once per city.</p>${RESEARCH.map((p, i) => btn(`<b>${p} · ${c.research.includes(i) ? 'Adopted' : '$' + researchCost(c, i)}</b><small>${['Solar generation +25%.', 'Industrial pollution reduced.', 'Allows apartment towers.', 'Extends clinic coverage.', 'Wind generation +30%.', 'Tourism income +50%.', 'Extends fire coverage.', 'Water capacity +30%.', 'Improves the road economy.', 'Food production +40%.', 'Strengthens storm resilience.', 'Income +12%.'][i]}</small>`, 'research:' + i, `data-research="${i}" ${c.research.includes(i) ? 'disabled' : ''}`)).join('')}${btn('Back to the city', 'continue', 'data-testid="back"')}`
                : screen === 'budget' && c
                  ? `<span class="eyebrow">YOUR CIVIC BALANCE SHEET</span><h2>Make the<br>numbers work.</h2><div class="tax"><b>${c.tax}% tax</b>${btn('− Lower', 'tax:-1')}${btn('+ Raise', 'tax:1')}</div><p>Tax affects household happiness and migration. A happy, populated city supports a stronger economy.</p><dl>${Object.entries(
                      stats(c),
                    )
                      .filter(([k]) => !['poll', 'res', 'served'].includes(k))
                      .map(
                        ([k, v]) =>
                          `<div><dt>${k}</dt><dd>${typeof v === 'number' ? Math.round(v * 10) / 10 : String(v)}</dd></div>`,
                      )
                      .join('')}</dl>${btn('Back to the city', 'continue', 'data-testid="back"')}`
                  : `<span class="eyebrow">BUILT ON A SUNNY IDEA</span><h2>Sunward City</h2><div class="cover">${cover}</div><p>An original portrait city simulation rendered in Three.js. Pocket City 2 informs its bright blue coast, green land, warm roofs and readable civic controls.</p><p>All buildings, terrain layouts, icons, writing and synthesized music are original. No reference game assets are included.</p><p>All36 charters, the daily bank and sandbox work offline after installation. Progress stays on this device. No ads, purchases or accounts.</p>${btn('Back to the coast', 'home', 'data-testid="back"')}`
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
        else if (a === 'lesson') {
          lesson = true;
          render();
        } else if (a === 'tutorial') {
          save.seen = true;
          persist();
          go('game');
        } else if (a === 'continue') go('game');
        else if (a === 'advance') action({ type: 'advance' });
        else if (a === 'erase') {
          erase = !erase;
          render();
        } else if (a === 'rotate') view?.rotate();
        else if (a.startsWith('kind:')) {
          kind = a.slice(5) as Kind;
          erase = false;
          message = names[kind] + ': tap a suitable parcel next to your road.';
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
addEventListener('resize', () => view?.resize());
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
