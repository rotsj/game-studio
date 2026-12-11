import './style.css';
import { CHARTS, turn, trace, stars, restore, createTideglassHost, type Chart } from './game';
import {
  defaultAudio,
  readStored,
  writeStored,
  Sound,
  registerPWA,
  notice,
  type AudioSettings,
} from './platform';
import { chartSvg, portStop } from './chart-art';
import {
  atlasView,
  homeView,
  pauseView,
  pipeLabel,
  playView,
  resultView,
  sheetView,
  voyageMode,
  type Award,
  type Profile as Save,
} from './interface';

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
const sound = new Sound(save.settings);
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
let motion: { previous: Chart; moved: number } | undefined;
let award: Award = { district: false };
let tooltipTimer: ReturnType<typeof setTimeout> | undefined;
let tickTimers: ReturnType<typeof setTimeout>[] = [];
const reduced = () =>
  save.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  save.mode = mode;
  motion = undefined;
  award = { district: false };
  sound.beginChart();
  save.voyages++;
  selected = level;
  arrival = [];
  gesture = level === 0 && !save.touched;
  screen = 'play';
  sound.resume();
  persist();
  render();
}
function render() {
  clearTimeout(revealTimer);
  clearPreview();
  const paintedCoast = app.querySelector<HTMLImageElement>('.harbour-plate img');
  app.className = save.settings.reducedMotion ? 'reduced' : '';
  if (screen === 'menu') {
    sound.stop();
    app.innerHTML = homeView(save, selected);
  } else if (screen === 'atlas') {
    app.innerHTML = atlasView(save, district, selected);
  } else if (screen === 'settings' || screen === 'credits') {
    app.innerHTML = sheetView(save.settings, screen === 'credits');
  } else {
    const c = save.current!;
    const transition = motion;
    motion = undefined;
    app.innerHTML = playView(c, save, {
      arrival: transition ? arrival : [],
      gesture,
      ...transition,
    });
    if (screen === 'pause') overlay(pauseView());
    else if (c.status !== 'playing') {
      const showResult = () => {
        if (screen !== 'play' || save.current !== c) return;
        const mode = voyageMode(c, save.mode);
        if (transition && c.status === 'won') {
          sound.event('success', stars(c));
          if (award.medal) sound.event('medal', stars(c));
          if (award.district) sound.event('unlock');
          if (mode === 'daily') sound.event('daily');
        }
        overlay(resultView(c, mode, award));
        focusDialog();
      };
      if (transition && !reduced()) {
        revealTimer = setTimeout(showResult, c.status === 'won' ? 360 + arrival.length * 90 : 280);
      } else showResult();
    }
  }
  const nextCoast = app.querySelector<HTMLImageElement>('.harbour-plate img');
  if (paintedCoast && nextCoast?.src === paintedCoast.src) nextCoast.replaceWith(paintedCoast);
  const readout = app.querySelector('.telegraph')?.textContent?.trim() ?? '';
  const live = document.querySelector('#route-status')!;
  if (live.textContent !== readout) live.textContent = readout;
  if (focusTile !== null)
    app.querySelector<HTMLElement>(`[data-tile="${focusTile}"]`)?.focus({ preventScroll: true });
  focusDialog();
}
function focusDialog() {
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
  clearTimeout(tooltipTimer);
  tickTimers.forEach(clearTimeout);
  tickTimers = [];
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
  const flow = trace(next);
  const wet = new Set(flow.wet);
  arrival = flow.wet.filter((i) => !before.has(i));
  save.current = next;
  motion = { previous: old, moved: index };
  award = { district: false };
  sound.startMusic();
  sound.turn(next.combo, arrival.length);
  const variant = (next.used % 4) + 1;
  if (old.pairs.some((pair) => pair.includes(index))) sound.event('linked', variant);
  if (old.valves[index]) sound.event('valve');
  if (!flow.connected && flow.wet.some((i) => [0, 1, 2, 3].some((d) => portStop(next, wet, i, d))))
    sound.event('blocked', variant);
  if (next.budget === next.used) sound.event('bell');
  if (next.status === 'won') {
    if (!next.daily) {
      if (stars(next) > save.medals[next.level])
        award.medal = save.medals[next.level] ? 'improved' : 'earned';
      award.district =
        next.level % 10 === 9 && next.level < CHARTS - 1 && save.unlocked <= next.level;
      save.medals[next.level] = Math.max(save.medals[next.level], stars(next));
      save.records[next.level] = Math.max(save.records[next.level], next.score);
      save.unlocked = Math.max(save.unlocked, Math.min(CHARTS - 1, next.level + 1));
    }
  } else if (next.status === 'lost') sound.event('failure');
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
  app.querySelector('#preview-layer')!.innerHTML = chartSvg(preview, {
    preview: true,
    pressed: index,
    previous: save.current,
  });
  const sourceWater = new Set(trace(save.current).wet);
  const previewWater = trace(preview).wet.filter((i) => !sourceWater.has(i));
  for (let n = 0; n < Math.max(1, previewWater.length); n++)
    tickTimers.push(setTimeout(() => sound.event('preview'), 70 + n * 140));
  const added = preview.score - save.current.score;
  app.querySelector('#preview-score')!.textContent =
    added > 0 ? `Preview +${added} · Release for 1 turn` : 'Quarter turn · Release for 1 turn';
  showTooltip(target);
});
function showTooltip(tile: SVGElement) {
  clearTimeout(tooltipTimer);
  const i = Number(tile.dataset.tile);
  tooltipTimer = setTimeout(() => {
    const label = app.querySelector('#preview-score');
    if (label && save.current && screen === 'play')
      label.textContent =
        pipeLabel(press?.preview ?? save.current, i) +
        (press
          ? ' · ' +
            (press.preview.lastGain ? '+' + press.preview.lastGain + ' · ' : '') +
            'Release for 1 turn'
          : '');
  }, 300);
}
app.addEventListener('pointerover', (e) => {
  if (e.pointerType === 'touch') return;
  const tile = (e.target as Element).closest<SVGElement>('[data-tile]');
  if (tile && !tile.contains(e.relatedTarget as Node | null)) showTooltip(tile);
});
app.addEventListener('focusin', (e) => {
  const tile = (e.target as Element).closest<SVGElement>('[data-tile]');
  if (tile) showTooltip(tile);
});
function hideTooltip() {
  if (press) return;
  clearTimeout(tooltipTimer);
  const label = app.querySelector('#preview-score');
  if (label) label.textContent = '';
}
app.addEventListener('focusout', hideTooltip);
app.addEventListener('pointerout', (e) => {
  const tile = (e.target as Element).closest<SVGElement>('[data-tile]');
  if (tile && !tile.contains(e.relatedTarget as Node | null)) hideTooltip();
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
const cancelPointer = (e: PointerEvent) => {
  if (press?.pointer === e.pointerId) clearPreview();
};
app.addEventListener('pointercancel', cancelPointer);
app.addEventListener('lostpointercapture', cancelPointer);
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
  if (button.dataset.testid !== 'resume' || e.detail > 0) focusTile = null;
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
    if (save.current?.used) sound.startMusic();
    screen = 'play';
    sound.resume();
    render();
  } else if (action === 'next') start(Math.min(CHARTS - 1, save.current!.level + 1));
  else if (action === 'restart') {
    const c = save.current!;
    start(c.level, voyageMode(c, save.mode), c.seed);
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
    screen = screen === 'settings' ? back : 'menu';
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
matchMedia('(max-width: 360px)').addEventListener('change', () => {
  if (screen === 'play' && save.current?.size === 6) render();
});
registerPWA();
render();
