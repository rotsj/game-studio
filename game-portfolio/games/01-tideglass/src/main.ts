import './style.css';
import {
  CHARTS,
  districts,
  turn,
  trace,
  stars,
  restore,
  suggestedTurn,
  neighbor,
  createTideglassHost,
  type Chart,
} from './game';
import {
  defaultAudio,
  readStored,
  writeStored,
  Sound,
  registerPWA,
  notice,
  type AudioSettings,
} from './platform';
import { coastArt, icon } from './art';

type Save = {
  version: 4;
  unlocked: number;
  medals: number[];
  records: number[];
  current: Chart | null;
  settings: AudioSettings;
  voyages: number;
  touched: boolean;
};
const blank = (): Save => ({
  version: 4,
  unlocked: 0,
  medals: Array(CHARTS).fill(0),
  records: Array(CHARTS).fill(0),
  current: null,
  settings: defaultAudio(),
  voyages: 0,
  touched: false,
});
function valid(v: unknown): v is Save {
  if (!v || typeof v !== 'object') return false;
  const s = v as Save;
  return (
    s.version === 4 &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= 0 &&
    s.unlocked < CHARTS &&
    Array.isArray(s.medals) &&
    s.medals.length === CHARTS &&
    s.medals.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
    Array.isArray(s.records) &&
    s.records.length === CHARTS &&
    s.records.every((n) => Number.isInteger(n) && n >= 0 && n < 10000000) &&
    Number.isInteger(s.voyages) &&
    s.voyages >= 0 &&
    typeof s.touched === 'boolean' &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    ) &&
    (s.current === null || restore(s.current) !== null)
  );
}
const save = readStored('tideglass-save', blank, valid, (v) => {
  if (!v || typeof v !== 'object') return v;
  const old = v as Save;
  if (![1, 2, 3].includes(old.version)) return v;
  notice('The waterworks have been renewed. Your chart medals are safe.');
  return {
    ...blank(),
    settings: old.settings ?? defaultAudio(),
    voyages: old.voyages ?? 0,
    unlocked: Math.max(0, Math.min(CHARTS - 1, old.unlocked ?? 0)),
    medals: Array.from({ length: CHARTS }, (_, i) => old.medals?.[i] ?? 0),
    touched: true,
  };
});
if (save.current) save.current = restore(save.current);
let host = save.current ? createTideglassHost({ chart: save.current }) : null;
const app = document.querySelector<HTMLDivElement>('#app')!;
const sound = new Sound(save.settings, [196, 293.66, 261.63, 220], 'sine');
type Screen = 'menu' | 'play' | 'pause' | 'settings' | 'credits' | 'atlas';
let screen: Screen = 'menu',
  back: Screen = 'menu',
  selected = save.unlocked,
  district = Math.floor(selected / 10);
let arrival: number[] = [],
  gesture = false,
  focusTile: number | null = null;
let suppressTileClick = false;
let revealTimer: ReturnType<typeof setTimeout> | undefined;
let press: { index: number; pointer: number; rect: DOMRect; preview: Chart } | null = null;
const persist = () => writeStored('tideglass-save', save);
const names = ['First light', 'The long way home', 'A little foresight'];
const stageName = (c: Chart) =>
  c.level < 3 && !c.daily ? names[c.level] : districts[Math.floor(c.level / 10)].name;
const pad = (n: number) => String(n).padStart(2, '0');
const smallButton = (action: string, label: string, pict: Parameters<typeof icon>[0]) =>
  `<button class="icon-button" data-testid="${action}" aria-label="${label}">${icon(pict)}</button>`;
const header = (playing = false) =>
  `<header>${playing ? smallButton('menu', 'Return to coast', 'back') : `<span class="edition">${icon('wave')} A SMALL WORLD</span>`}<span class="wordmark">${playing ? 'tideglass' : 'NO. 01'}</span>${smallButton(playing ? 'pause' : 'settings', playing ? 'Pause' : 'Settings', playing ? 'pause' : 'settings')}</header>`;

function pipePath(mask: number, reach: number) {
  const ends = [
    [0, -reach],
    [reach, 0],
    [0, reach],
    [-reach, 0],
  ].filter((_, d) => mask & (1 << d));
  if (ends.length === 2) return `M${ends[0]}Q0 0 ${ends[1]}`;
  return ends.map(([x, y]) => `M0 0L${x} ${y}`).join('');
}
function chartSvg(c: Chart, preview = false, pressed = -1) {
  const flow = trace(c),
    wet = new Set(flow.wet),
    step = 360 / c.size,
    reach = step / 2;
  const hint = gesture && c.status === 'playing' ? suggestedTurn(c) : -1;
  let svg = `<svg viewBox="0 0 384 384" ${preview ? 'aria-hidden="true"' : 'role="group" aria-label="Waterworks chart"'}><g class="chart-etch" fill="none"><path d="M0 24h384M0 360h384M24 0v384M360 0v384"/><circle cx="192" cy="192" r="181"/><circle cx="192" cy="192" r="177" stroke-dasharray="1 8"/></g>`;
  for (let i = 0; i < c.tiles.length; i++) {
    const x = 12 + ((i % c.size) + 0.5) * step,
      y = 12 + (Math.floor(i / c.size) + 0.5) * step;
    if (!c.tiles[i]) {
      svg += `<g class="empty-cell" transform="translate(${x} ${y})"><path d="M-3 0h6M0-3v6"/>${(i + c.level) % 4 === 1 ? '<path class="contour" d="M-18 6q14-19 31-4M-16 12q14-19 31-4M-12 18q14-19 29-4"/>' : ''}</g>`;
      continue;
    }
    const active = wet.has(i),
      pair = c.pairs.findIndex((p) => p.includes(i)),
      beacon = c.required.indexOf(i),
      terminal = c.ends.includes(i),
      source = c.source === i;
    const interactive = !c.locked[i] && c.status === 'playing';
    const channel = pipePath(c.tiles[i], reach);
    const pos = `x="${-reach + 3}" y="${-reach + 3}" width="${step - 6}" height="${step - 6}" rx="12"`;
    svg += `<g transform="translate(${x} ${y})" ${!preview && interactive ? `data-tile="${i}" role="button" tabindex="0" aria-label="Rotate pipe ${i + 1}${pair >= 0 ? ', linked gear ' + String.fromCharCode(65 + pair) : ''}${c.valves[i] ? ', one-way valve' : ''}${beacon >= 0 ? ', island delivery' : ''}"` : ''} class="tile ${interactive ? 'rotatable' : 'fixed'} ${active ? 'wet' : ''} ${arrival.includes(i) && !preview ? 'arrival' : ''} ${i === hint ? 'hinted' : ''} ${i === pressed ? 'pressed' : ''}"><g class="tile-body">
      <rect ${pos} class="tile-shadow" transform="translate(0 3)"/><rect ${pos} class="ceramic ${source || terminal ? 'terminal-plate' : ''}"/>
      ${source || terminal ? '' : `<path class="ceramic-edge" d="M${-reach + 11} ${-reach + 5}H${reach - 11}"/>`}
      <path d="${channel}" class="pipe-rim"/><path d="${channel}" class="pipe-core"/>${active ? `<path d="${channel}" class="water"/>` : ''}
      ${source ? '<circle r="17" class="pump-rim"/><circle r="12" class="pump-water"/><path class="pump-blades" d="M-8-4q8-10 12 0M4-8q10 8 0 12M8 4q-8 10-12 0M-4 8q-10-8 0-12"/><circle r="3" class="pump-pin"/>' : terminal ? `<g class="lighthouse ${active ? 'lit' : ''}"><circle r="20"/><path d="m-7 13 3-20h8l3 20M-10 13h20M-5-7v-8H5v8ZM-8-15h16M-3-19h6"/><path class="light-rays" d="M-12-11h-7M12-11h7M-9-18l-4-4M9-18l4-4"/></g>` : c.valves[i] ? `<path class="valve" transform="rotate(${[1, 2, 4, 8].indexOf(c.valves[i]) * 90})" d="m-7 5 7-11 7 11Z"/>` : beacon >= 0 ? `<g class="delivery"><path d="m0-12 12 12L0 12-12 0Z"/><circle r="4"/></g>` : '<circle class="rivet" r="3"/>'}
      ${beacon >= 0 && c.valves[i] ? `<g class="delivery delivery-badge" transform="translate(${-reach + 13} ${-reach + 13})"><path d="m0-8 8 8L0 8-8 0Z"/><circle r="2.5"/></g>` : ''}
      ${c.locked[i] && !source && !terminal ? `<g class="fixed-bolts"><circle cx="${-reach + 10}" cy="${-reach + 10}" r="2"/><circle cx="${reach - 10}" cy="${reach - 10}" r="2"/></g>` : ''}
      ${
        active
          ? [0, 1, 2, 3]
              .map((d) => {
                const j = neighbor(i, d, c.size);
                return c.tiles[i] & (1 << d) && (j < 0 || !(c.tiles[j] & (1 << ((d + 2) % 4))))
                  ? `<circle class="open-port" cx="${[0, reach, 0, -reach][d]}" cy="${[-reach, 0, reach, 0][d]}" r="3"/>`
                  : '';
              })
              .join('')
          : ''
      }
      ${pair >= 0 ? `<g class="gear-tag" transform="translate(${reach - 12} ${-reach + 13})"><circle r="9"/><text y="4">${String.fromCharCode(65 + pair)}</text></g>` : ''}
      ${i === hint ? `<g class="turn-hint"><rect ${pos}/><path d="M-15-17a23 23 0 0 1 36 7l-7-2m7 2 2-7"/></g>` : ''}
      </g></g>`;
    if (i === hint && !preview)
      svg += `<g class="ghost-gesture" transform="translate(${x + 12} ${y + 16})" aria-hidden="true"><circle class="ghost-ring" r="15"/><path d="M-4 14V-5a4 4 0 0 1 8 0v9q10-3 13 4l-2 17H0l-9-11q-3-5 1-7Z"/></g>`;
  }
  return svg + '</svg>';
}
function start(level = selected, mode: 'campaign' | 'daily' | 'remix' = 'campaign', seed?: number) {
  const day = new Date();
  const dailySeed = day.getFullYear() * 10000 + (day.getMonth() + 1) * 100 + day.getDate();
  const resolvedSeed =
    seed ??
    (mode === 'daily' ? dailySeed : mode === 'remix' ? 7013 + save.voyages * 977 : undefined);
  host = createTideglassHost({
    level,
    seed: resolvedSeed,
    daily: mode !== 'campaign',
  });
  save.current = host.getState().entities;
  save.voyages++;
  selected = level;
  arrival = [];
  gesture = level === 0 && !save.touched;
  screen = 'play';
  sound.resume();
  persist();
  render();
}
function stageMarks(c: Chart) {
  const first = Math.floor(c.level / 10) * 10;
  return `<div class="stage-marks" aria-label="Chart ${c.level + 1} of ${CHARTS}">${Array.from({ length: 10 }, (_, n) => `<i class="${save.medals[first + n] ? 'done' : ''} ${first + n === c.level ? 'current' : ''}"></i>`).join('')}</div>`;
}
function result(c: Chart) {
  const won = c.status === 'won';
  const oneAway =
    !won &&
    c.tiles.some(
      (_, i) =>
        !c.locked[i] && turn({ ...c, status: 'playing', budget: c.budget + 1 }, i).status === 'won',
    );
  const finalFlow = trace(c);
  const missing = c.ends.length - finalFlow.supplied.length;
  const deliveries = c.required.length - finalFlow.delivered.length;
  return `<section class="result ${won ? 'won' : 'lost'}" role="dialog" aria-modal="true" aria-labelledby="result-title"><div class="result-symbol">${icon(won ? 'lighthouse' : 'wave')}</div><span class="eyebrow">${won ? 'THE COAST COMES ALIVE' : 'THE TIDE RAN OUT'}</span><h2 id="result-title">${won ? 'Beautifully connected.' : oneAway ? 'One turn away.' : 'So close to shore.'}</h2><p>${won ? `${c.budget - c.used} spare turns · ${c.bestCombo}× best surge` : oneAway ? 'One more turn would have lit the coast.' : missing ? `${missing} ${missing === 1 ? 'lighthouse is' : 'lighthouses are'} still waiting.` : deliveries ? `${deliveries} island ${deliveries === 1 ? 'delivery' : 'deliveries'} still waiting.` : `${finalFlow.leaks} open ${finalFlow.leaks === 1 ? 'channel' : 'channels'} left to seal.`}</p>${won ? `<div class="earned-stars" aria-label="${stars(c)} of 3 stars">${[1, 2, 3].map((n) => icon('star', n <= stars(c) ? 'earned' : '')).join('')}</div><div class="score-total"><strong>${c.score.toLocaleString()}</strong><span>CHART SCORE</span></div>${!c.daily && c.level < CHARTS - 1 ? '<button data-action="next" class="primary">Next lighthouse</button>' : '<button data-action="menu" class="primary">Back to the coast</button>'}<button data-testid="restart" class="text-button">Sail this chart again</button>` : `<button data-testid="restart" class="primary">${icon('retry')} Try again</button><button data-action="menu" class="text-button">Back to the coast</button>`}</section>`;
}
function render() {
  clearTimeout(revealTimer);
  press = null;
  app.className = save.settings.reducedMotion ? 'reduced' : '';
  if (screen === 'menu') {
    sound.stop();
    app.innerHTML = `<main class="home">${header()}<section class="title-copy"><p class="eyebrow">A COAST WAITING FOR LIGHT</p><h1>tideglass<span>™</span></h1><p class="tagline">Small turns. A little wonder.</p></section>${coastArt()}<section class="departure"><div class="departure-label"><span>YOUR NEXT LANDING</span><b>${pad((save.current?.status === 'playing' ? save.current.level : selected) + 1)} <span>/ ${CHARTS}</span></b></div><button data-testid="${save.current?.status === 'playing' ? 'continue' : 'new-game'}" class="primary">${save.current?.status === 'playing' ? 'Continue the voyage' : save.unlocked ? 'Return to the water' : 'Let it flow'} ${icon('wave')}</button><button data-action="atlas" class="atlas-link">The coastal charts <span>${save.medals.filter(Boolean).length} / ${CHARTS}</span></button></section><footer><span>MADE FOR A QUIET MOMENT</span><button data-testid="credits" aria-label="About Tideglass">About</button></footer></main>`;
  } else if (screen === 'atlas') {
    app.innerHTML = `<main class="atlas">${header()}<div class="section-heading"><span class="eyebrow">SIX WATERS. SIXTY LIGHTHOUSES.</span><h1>The coastal charts</h1></div><nav class="districts" aria-label="Districts">${districts.map((_, i) => `<button data-district="${i}" class="${i === district ? 'selected' : ''}" aria-label="District ${i + 1}">${pad(i + 1)}</button>`).join('')}</nav><div class="atlas-title"><span class="eyebrow">DISTRICT ${pad(district + 1)}</span><h2>${districts[district].name}</h2></div><div class="charts">${Array.from(
      { length: 10 },
      (_, n) => {
        const i = district * 10 + n;
        return `<button data-level="${i}" ${i > save.unlocked ? 'disabled' : ''} class="${selected === i ? 'chosen' : ''}" aria-label="Chart ${i + 1}"><span>${pad(i + 1)}</span>${i > save.unlocked ? icon('lock') : `<small>${[1, 2, 3].map((n) => icon('star', n <= save.medals[i] ? 'earned' : '')).join('')}</small>`}</button>`;
      },
    ).join(
      '',
    )}</div><button data-testid="new-game" class="primary" ${selected > save.unlocked || Math.floor(selected / 10) !== district ? 'disabled' : ''}>Sail chart ${pad(selected + 1)}</button><div class="extras"><button data-action="daily">Daily tide</button><button data-action="remix">Remix chart</button></div><button data-testid="back" class="text-button">Back to the coast</button></main>`;
  } else if (screen === 'settings' || screen === 'credits') {
    app.innerHTML = `<main class="sheet">${header()}<span class="eyebrow">${screen === 'settings' ? 'THE CONTROL ROOM' : 'AT THE EDGE OF THE SEA'}</span><h1>${screen === 'settings' ? 'Set the mood.' : 'A small world,<br>a living coast.'}</h1>${screen === 'settings' ? `<label>Sea tones<input data-testid="music" type="checkbox" ${save.settings.music ? 'checked' : ''}></label><label>Glass & brass<input data-testid="sfx" type="checkbox" ${save.settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input data-setting="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}></label>` : `<div class="about-art">${coastArt()}</div><p>Sixty little waterworks. Six stretches of coast. A quiet puzzle about making connections.</p><p>Original vector artwork and synthesized sound. Made to travel with you, even offline.</p>`}<button data-testid="back" class="primary">Back</button></main>`;
  } else {
    const c = save.current!,
      flow = trace(c);
    app.innerHTML = `<main class="play">${header(true)}${stageMarks(c)}<section class="chart-heading"><div><span class="eyebrow">${c.daily ? 'A FRESH TIDE' : `CHART ${pad(c.level + 1)} / ${CHARTS}`}</span><h1>${stageName(c)}</h1></div><span class="district-seal" aria-hidden="true">${icon('lighthouse')}</span></section><div class="instruments"><div class="turn-counter ${c.budget - c.used <= 3 ? 'low' : ''}"><strong data-testid="turns">${pad(c.budget - c.used)}</strong><span>TURNS LEFT</span></div><div class="destination-counter">${icon('lighthouse')}<strong>${flow.supplied.length}<span> / ${c.ends.length}</span></strong><span>LIGHTS</span>${c.required.length ? `<small class="delivery-count">◇ ${flow.delivered.length}/${c.required.length}</small>` : ''}</div><div class="score-counter"><strong data-testid="score">${String(c.score).padStart(3, '0')}</strong><span>SCORE</span></div></div><div class="board-surround"><span class="board-coordinate north">N</span><div data-testid="game-board" class="board"><div class="base-board">${chartSvg(c)}</div><div id="preview-layer"></div></div><div class="board-caption"><span>COASTAL WATER AUTHORITY</span><span>${pad(Math.floor(c.level / 10) + 1)} — ${pad((c.level % 10) + 1)}</span></div></div><section class="surge-meter ${c.combo > 1 ? 'active' : ''}" aria-label="Surge multiplier"><div class="surge-top"><span>${icon('wave')} SURGE</span><strong data-testid="combo">${Math.max(1, c.combo)}<small>×</small></strong></div><div class="surge-track">${Array.from({ length: 5 }, (_, i) => `<i class="${i < c.combo ? 'charged' : ''}"></i>`).join('')}</div><div class="surge-detail"><span role="status" id="flow-feedback">${c.lastGain > 0 ? `+${c.lastGain} · ${c.combo > 1 ? 'Connected in rhythm' : 'Water finds a way'}` : c.used ? 'A new connection awaits' : 'Every connection brings light'}</span><span id="preview-score"></span></div></section><div class="play-tools"><button data-action="restart" class="retry-control" aria-label="Restart chart">${icon('retry')}</button><div class="objective-strip">${icon('wave')}<span class="objective-line"></span>${icon('lighthouse')}</div><span class="charted">${c.valves.some(Boolean) ? 'ONE-WAY VALVES' : c.pairs.length ? 'LINKED GEARS' : c.required.length ? 'ISLAND DELIVERIES' : c.ends.length > 1 ? 'SPLIT SUPPLY' : 'FOLLOW THE WATER'}</span></div></main>`;
    if (screen === 'pause')
      overlay(
        `<section class="pause-sheet" role="dialog" aria-modal="true" aria-labelledby="pause-title"><span class="eyebrow">THE WATER CAN WAIT</span><h2 id="pause-title">Take a breather.</h2><button data-testid="resume" class="primary">Resume voyage</button><button data-testid="restart" class="secondary">Start this chart again</button><button data-testid="settings" class="secondary">Settings</button><button data-action="menu" class="text-button">Back to the coast</button></section>`,
      );
    else if (c.status !== 'playing') {
      if (c.status === 'won' && !save.settings.reducedMotion) {
        // Let the final water connection land before presenting the reward.
        revealTimer = setTimeout(() => {
          if (screen !== 'play' || save.current !== c) return;
          overlay(result(c));
          app.querySelector('main')?.setAttribute('inert', '');
          app
            .querySelector<HTMLButtonElement>('[role=dialog] button')
            ?.focus({ preventScroll: true });
        }, 420);
      } else overlay(result(c));
    }
  }
  if (focusTile !== null)
    app.querySelector<HTMLElement>(`[data-tile="${focusTile}"]`)?.focus({ preventScroll: true });
  const dialog = app.querySelector<HTMLElement>('[role=dialog]');
  if (dialog) {
    app.querySelector('main')?.setAttribute('inert', '');
    dialog.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  }
}
function overlay(content: string) {
  app.insertAdjacentHTML('beforeend', `<div class="veil">${content}</div>`);
}
function dismissGesture() {
  if (!gesture) return;
  gesture = false;
  save.touched = true;
  app.querySelectorAll('.ghost-gesture,.turn-hint').forEach((el) => el.remove());
  app.querySelectorAll('.hinted').forEach((el) => el.classList.remove('hinted'));
}
function clearPreview() {
  press = null;
  app.querySelector('#preview-layer')?.replaceChildren();
  app.querySelector('.board')?.classList.remove('previewing');
  app.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed'));
  const score = app.querySelector('#preview-score');
  if (score) score.textContent = '';
}
function commit(index: number) {
  if (screen !== 'play' || !save.current) return;
  const old = save.current;
  if (!host || host.getState().entities !== old) host = createTideglassHost({ chart: old });
  const next = host.dispatch({ type: 'TURN', payload: { index } }).snapshot.entities;
  if (next === old) return;
  const before = new Set(trace(old).wet);
  arrival = trace(next).wet.filter((i) => !before.has(i));
  save.current = next;
  sound.turn(next.combo, arrival.length);
  if (next.status === 'won') {
    if (!next.daily) {
      save.medals[next.level] = Math.max(save.medals[next.level], stars(next));
      save.records[next.level] = Math.max(save.records[next.level], next.score);
      save.unlocked = Math.max(save.unlocked, Math.min(CHARTS - 1, next.level + 1));
    }
    sound.tone(783.99, 0.42, 0.045);
  } else if (next.status === 'lost') sound.tone(146.83, 0.25, 0.035);
  persist();
  render();
}
app.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
  suppressTileClick = false;
  sound.unlock();
  dismissGesture();
  const target = (e.target as Element).closest<SVGElement>('[data-tile]');
  if (!target || screen !== 'play' || !save.current || press) return;
  e.preventDefault();
  suppressTileClick = true;
  const index = Number(target.dataset.tile),
    preview = turn(save.current, index);
  if (preview === save.current) return;
  focusTile = null;
  press = { index, pointer: e.pointerId, rect: target.getBoundingClientRect(), preview };
  app.setPointerCapture(e.pointerId);
  target.classList.add('pressed');
  app.querySelector('.board')?.classList.add('previewing');
  app.querySelector('#preview-layer')!.innerHTML = chartSvg(preview, true, index);
  const added = preview.score - save.current.score;
  app.querySelector('#preview-score')!.textContent =
    added > 0 ? `+${added} · ${Math.max(1, preview.combo)}×` : '↻ 90°';
});
app.addEventListener('pointermove', (e) => {
  if (!press || press.pointer !== e.pointerId) return;
  const { rect } = press;
  if (
    e.clientX < rect.left - 18 ||
    e.clientX > rect.right + 18 ||
    e.clientY < rect.top - 18 ||
    e.clientY > rect.bottom + 18
  )
    clearPreview();
});
app.addEventListener('pointerup', (e) => {
  if (!press || press.pointer !== e.pointerId) return;
  const { index } = press;
  clearPreview();
  commit(index);
});
app.addEventListener('pointercancel', clearPreview);
app.addEventListener('lostpointercapture', clearPreview);
app.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    clearPreview();
    if (screen === 'play' && save.current?.status === 'playing') {
      screen = 'pause';
      sound.stop();
      render();
    } else if (screen === 'pause') {
      screen = 'play';
      sound.resume();
      render();
    }
  }
  if (e.key === 'Tab') {
    const buttons = [...app.querySelectorAll<HTMLButtonElement>('[role=dialog] button')];
    if (buttons.length && e.shiftKey && document.activeElement === buttons[0]) {
      e.preventDefault();
      buttons.at(-1)!.focus();
    } else if (buttons.length && !e.shiftKey && document.activeElement === buttons.at(-1)) {
      e.preventDefault();
      buttons[0].focus();
    }
  }
  const tile = (e.target as Element).closest<SVGElement>('[data-tile]');
  if (tile && (e.key === ' ' || e.key === 'Enter')) {
    e.preventDefault();
    sound.unlock();
    dismissGesture();
    focusTile = Number(tile.dataset.tile);
    commit(focusTile);
  }
});
app.addEventListener('click', (e) => {
  // The pointerup may replace the board with a result panel. Consume that
  // gesture's compatibility click so it cannot activate a newly placed button.
  if (suppressTileClick && e.detail > 0) {
    suppressTileClick = false;
    e.preventDefault();
    return;
  }
  const button = (e.target as Element).closest<HTMLButtonElement>('button');
  if (!button || button.disabled) return;
  sound.unlock();
  focusTile = null;
  if (button.dataset.district !== undefined) {
    district = Number(button.dataset.district);
    selected = district * 10;
    render();
    return;
  }
  if (button.dataset.level !== undefined) {
    selected = Number(button.dataset.level);
    render();
    return;
  }
  const action = button.dataset.testid ?? button.dataset.action;
  if (action === 'new-game') start();
  else if (action === 'continue') {
    screen = 'play';
    sound.resume();
    render();
  } else if (action === 'next') start(Math.min(CHARTS - 1, save.current!.level + 1));
  else if (action === 'restart') {
    const c = save.current!;
    start(c.level, c.daily ? 'remix' : 'campaign', c.seed);
  } else if (action === 'daily') start(Math.min(save.unlocked, 50), 'daily');
  else if (action === 'remix') start(Math.min(selected, save.unlocked), 'remix');
  else if (action === 'atlas') {
    screen = 'atlas';
    district = Math.floor(selected / 10);
    render();
  } else if (action === 'settings' || action === 'credits') {
    if (screen === action) return;
    back = screen;
    screen = action;
    sound.stop();
    render();
  } else if (action === 'back') {
    screen = screen === 'atlas' ? 'menu' : back;
    render();
  } else if (action === 'menu') {
    screen = 'menu';
    selected = save.unlocked;
    sound.stop();
    render();
  } else if (action === 'pause') {
    screen = 'pause';
    sound.stop();
    persist();
    render();
  } else if (action === 'resume') {
    screen = 'play';
    sound.resume();
    render();
  }
});
app.addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  if (input.tagName !== 'INPUT') return;
  save.settings[(input.dataset.testid ?? input.dataset.setting) as keyof AudioSettings] =
    input.checked;
  sound.settings = save.settings;
  persist();
  app.className = save.settings.reducedMotion ? 'reduced' : '';
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearPreview();
    if (screen === 'play' && save.current?.status === 'playing') screen = 'pause';
    sound.stop();
    persist();
    render();
  }
});
window.addEventListener('pagehide', () => {
  sound.stop();
  persist();
});
window.addEventListener('beforeunload', () => sound.dispose());
registerPWA();
render();
