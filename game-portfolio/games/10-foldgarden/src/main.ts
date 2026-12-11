import './style.css';
import {
  GARDENS,
  chapters,
  follow,
  medal,
  restoreGarden,
  findHintMove,
  createFoldGardenHost,
  type Garden,
} from './sim';
import type { GardenView } from './garden-view';
import { marks, glaze, symbol, roman, compass } from './terraces';
import {
  Sound,
  defaultAudio,
  readStored,
  writeStored,
  registerPWA,
  notice,
  type AudioSettings,
} from './platform';

type Save = {
  version: 3;
  unlocked: number;
  medals: number[];
  garden: Garden | null;
  settings: AudioSettings;
  lowQuality: boolean;
  tutorial: boolean;
  remixes: number;
  bestScore?: number;
  kernelCheckpoint?: string;
  arrangement?: 'daily' | 'remix';
};

const blank = (): Save => ({
  version: 3,
  unlocked: 0,
  medals: Array(GARDENS).fill(0),
  garden: null,
  settings: defaultAudio(),
  lowQuality: false,
  tutorial: false,
  remixes: 0,
  bestScore: 0,
});

function valid(v: unknown): v is Save {
  if (!v || typeof v !== 'object') return false;
  const s = v as Save;
  return (
    s.version === 3 &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= 0 &&
    s.unlocked < GARDENS &&
    Array.isArray(s.medals) &&
    s.medals.length === GARDENS &&
    s.medals.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
    (s.garden === null || restoreGarden(s.garden) !== null) &&
    typeof s.lowQuality === 'boolean' &&
    typeof s.tutorial === 'boolean' &&
    Number.isInteger(s.remixes) &&
    s.remixes >= 0 &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    )
  );
}

const save = readStored('foldgarden-save', blank, valid, (v) => {
  if (v && typeof v === 'object' && [1, 2].includes((v as Save).version)) {
    const old = v as Save;
    notice(
      'New constellations have arrived. Your records and preferences remain; the old arrangement has been retired.',
    );
    return {
      ...blank(),
      settings: old.settings ?? defaultAudio(),
      lowQuality: old.lowQuality ?? false,
      unlocked: Math.min(GARDENS - 1, old.unlocked ?? 0),
      medals: Array.from({ length: GARDENS }, (_, i) => old.medals?.[i] ?? 0),
    };
  }
  return v;
});
if (save.garden) save.garden = restoreGarden(save.garden);

const sound = new Sound(save.settings),
  app = document.querySelector<HTMLDivElement>('#app')!;

type Screen = 'menu' | 'play' | 'pause' | 'settings' | 'credits';

const host = createFoldGardenHost(save.garden?.seed);
if (save.kernelCheckpoint) {
  try {
    const loaded = host.load(save.kernelCheckpoint);
    if (!loaded.entities.garden && save.garden) {
      host.dispatch({ type: 'RESTORE_GARDEN', payload: { garden: save.garden } });
    }
  } catch {
    if (save.garden) {
      host.dispatch({ type: 'RESTORE_GARDEN', payload: { garden: save.garden } });
    }
  }
} else if (save.garden) {
  host.dispatch({ type: 'RESTORE_GARDEN', payload: { garden: save.garden } });
}

let screen: Screen = 'menu',
  back: Screen = 'menu',
  selected = 0,
  level = save.unlocked,
  chapter = Math.floor(level / 8),
  angle = 0,
  view: GardenView | null = null,
  combo = host.getState().entities.combo,
  bestCombo = host.getState().entities.bestCombo,
  score = host.getState().entities.score,
  undoDepth = 0,
  hintTarget: { tile: number; kind: 'turn' | 'lift' } | null = null,
  hasTouched = save.tutorial,
  message = host.getState().entities.lastMessage;

function syncFromHost() {
  const snap = host.getState();
  save.garden = snap.entities.garden;
  score = snap.entities.score;
  combo = snap.entities.combo;
  bestCombo = snap.entities.bestCombo;
  message = snap.entities.lastMessage;
  save.kernelCheckpoint = host.save();
}

const persist = () => writeStored('foldgarden-save', save);

let planOnly = false,
  graphicsFailed = false,
  viewKey = '',
  mount = 0;
let trace: {
  path: number[];
  step: number;
  sounded: number;
  start: number;
  elapsed: number;
  seal: boolean;
  chapter: boolean;
} | null = null;
let traceFrame = 0,
  stopTile: number | null = null,
  sealImproved = false,
  chapterOpened = false;
const reduced = () =>
  save.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
const webglAvailable = () => {
  const canvas = document.createElement('canvas');
  try {
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
};

let supports3D: boolean | undefined;
const chapterIndex = () => Math.floor((save.garden?.level ?? 0) / 8);
const wide = matchMedia('(min-width: 860px)');
const svgIcon = (path: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const settingsIcon = svgIcon(
  '<path d="M4 7h8m5 0h3M4 17h3m5 0h8"/><circle cx="14" cy="7" r="2.5"/><circle cx="9" cy="17" r="2.5"/>',
);
function menuHeader() {
  return `<header class="menu-header"><button class="wordmark" data-action="menu" aria-label="Foldgarden home">${symbol('tree')} Foldgarden</button><button data-testid="settings" class="circle-btn" aria-label="Settings">${settingsIcon}</button></header>`;
}
function ghostHandSvg() {
  return `<svg class="ghost-hand" data-testid="ghost-hand" viewBox="0 0 36 36" aria-hidden="true">
    <circle cx="18" cy="12" r="9" fill="none" stroke="#d65a47" stroke-width="2"/>
    <path d="M18 11 v15 M13 18 c0 -4 10 -4 10 0 v7 c0 4 -10 4 -10 0 Z" fill="#f6f1e7" stroke="#232621" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`;
}

function arrangement(g: Garden): 'campaign' | 'daily' | 'remix' {
  if (!g.daily) return 'campaign';
  if (save.arrangement === 'daily' || save.arrangement === 'remix') return save.arrangement;
  // Earlier profiles stored both seeded modes under the daily flag.
  return g.level === 40 && /^\d{8}$/.test(String(g.seed)) ? 'daily' : 'remix';
}

function start(l = level, mode: 'campaign' | 'daily' | 'remix' = 'campaign', seed?: number) {
  const resolvedSeed =
    seed ??
    (mode === 'daily'
      ? Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
      : mode === 'remix'
        ? 91033 + save.remixes++ * 709
        : undefined);
  host.dispatch({
    type: 'START_GARDEN',
    payload: {
      level: l,
      seed: resolvedSeed,
      daily: mode !== 'campaign',
    },
  });
  syncFromHost();
  save.arrangement = mode === 'campaign' ? undefined : mode;
  clearTrace();
  stopTile = null;
  sealImproved = false;
  chapterOpened = false;
  selected = save.garden!.start;
  undoDepth = 0;
  hintTarget = null;
  screen = 'play';
  sound.resume(chapterIndex());
  persist();
  render();
}

function clearTrace() {
  cancelAnimationFrame(traceFrame);
  traceFrame = 0;
  trace = null;
  view?.trace(null);
}
function select(i: number) {
  if (screen !== 'play' || save.garden?.status !== 'playing') return;
  hasTouched = true;
  save.tutorial = true;
  selected = i;
  sound.unlock();
  sound.play('select');
  render();
}
function finishTrace() {
  if (!trace) return;
  stopTile = trace.path.at(-1)!;
  const g = save.garden!;
  if (g.status === 'won') {
    sound.play(arrangement(g) === 'daily' ? 'daily' : 'win');
    if (trace.seal) sound.play('seal');
    if (trace.chapter) sound.play('chapter');
  } else sound.play(g.status === 'lost' ? 'exhausted' : 'stop');
  clearTrace();
  render();
}
function animateRoute(now: number) {
  traceFrame = 0;
  if (!trace || screen !== 'play') return;
  const g = save.garden!;
  let local = trace.elapsed + Math.max(0, now - trace.start);
  const dwell = (i: number) =>
    140 +
    (g.portals.some((pair) => pair.includes(i)) || g.gates.some(([gate]) => gate === i) ? 180 : 0);
  // A slow frame can lengthen the journey. It must never skip a terrace or a topology cue.
  if (trace.sounded === trace.step && local >= dwell(trace.path[trace.step])) {
    trace.step++;
    trace.elapsed = 0;
    trace.start = now;
    local = 0;
  }
  const index = trace.step;
  if (index >= trace.path.length) {
    finishTrace();
    return;
  }
  const at = trace.path[index];
  const token = app.querySelector<HTMLElement>('.route-readout');
  if (token?.dataset.tile !== String(at)) {
    app.querySelectorAll('.route-step').forEach((el) => el.classList.remove('route-step'));
    app.querySelectorAll(`[data-terrace="${at}"]`).forEach((el) => el.classList.add('route-step'));
    if (token) {
      token.textContent = `Seed · T${at + 1} · ${index + 1}/${trace.path.length}`;
      token.dataset.tile = String(at);
    }
  }
  if (trace.sounded !== index) {
    trace.sounded = index;
    const portal = g.portals.find((pair) => pair.includes(at)),
      gate = g.gates.find(([i]) => i === at),
      key = g.keys.find(([i]) => i === at);
    if (portal) sound.play(portal[0] === at ? 'portal-in' : 'portal-out');
    if (gate) sound.play('gate-' + gate[1]);
    if (key) sound.play('rune-' + key[1]);
    if (g.trees.includes(at)) sound.play('tree');
  }
  const fx = app.querySelector<HTMLElement>('.model-fx');
  if (fx) {
    const row = g.portals.some((pair) => pair.includes(at))
      ? 2
      : at === g.end
        ? 3
        : g.trees.includes(at)
          ? 1
          : 0;
    fx.hidden = row === 0;
    fx.dataset.tile = String(at);
    fx.style.backgroundPosition = `${(reduced() ? 0 : Math.min(4, Math.floor((local * 5) / dwell(at)))) * 25}% ${(row * 100) / 3}%`;
  }
  const next = trace.path[index + 1];
  const jump = g.portals.some(([a, b]) => a === at && b === next);
  const travel = Math.max(0, local - (dwell(at) - 140));
  view?.trace(at, jump ? null : (next ?? null), Math.min(1, travel / 140));
  traceFrame = requestAnimationFrame(animateRoute);
}
function planCells(g: Garden, visited: number[], hint: number | null, strip = false) {
  return g.directions
    .map((d, i) => {
      const info = marks(g, i),
        kind = glaze(g, i);
      const gate = g.gates.find(([id]) => id === i);
      const gateState = gate ? (follow(g).collected.includes(gate[1]) ? 'open' : 'closed') : '';
      const name = info.map((m) => m.label).join(' · ');
      const companions = info.filter((m) => m.id !== kind);
      const classes = [
        i === selected ? 'selected' : '',
        hint === i ? 'hint-pulse' : '',
        visited.includes(i) ? 'on-path' : '',
        stopTile === i ? 'route-stop' : '',
      ].join(' ');
      const ghost =
        (strip || wide.matches) && !hasTouched && hint === i && selected !== i
          ? ghostHandSvg()
          : '';
      return `<button data-terrace="${i}" class="${classes}" aria-pressed="${selected === i}" aria-label="Terrace ${i + 1}, height ${g.heights[i]}, ${compass[d]}, ${name || 'bridge'} ${gateState}">
      <span class="tile-index">${i + 1}</span>${strip ? '' : `<span class="elevation">H${g.heights[i]}</span>`}
      <span class="tile-mark">${symbol(kind)}</span>${g.locked[i] ? '' : `<span class="direction" style="--bearing:${d * 90}deg">${symbol('arrow')}</span>`}
      ${
        strip
          ? ''
          : `<small>${info
              .filter((m) => ['inlet', 'landing', 'gate', 'rune', 'hinge', 'lift'].includes(m.id))
              .map((m) => m.short)
              .join(
                '·',
              )}${gate ? (gateState === 'open' ? ' ✓' : ' ×') : ''}</small><span class="companions">${companions
              .filter((m) => m.id === 'tree' || m.id === 'seed' || m.id === 'home')
              .map((m) => symbol(m.id))
              .join('')}</span>`
      }${ghost}</button>`;
    })
    .join('');
}
function overlay(body: string, label: string) {
  app.querySelector('main')?.setAttribute('inert', '');
  app.insertAdjacentHTML(
    'beforeend',
    `<div class="veil"><section class="dialog" role="dialog" aria-modal="true" aria-label="${label}">${body}</section></div>`,
  );
}
function render() {
  const focused = document.activeElement as HTMLElement | null;
  const focusKey = focused?.dataset.testid
    ? `[data-testid="${focused.dataset.testid}"]`
    : focused?.dataset.action
      ? `[data-action="${focused.dataset.action}"]`
      : focused?.dataset.terrace
        ? `[data-terrace="${focused.dataset.terrace}"]`
        : null;
  const currentMount = ++mount;
  cancelAnimationFrame(traceFrame);
  traceFrame = 0;
  if (trace && screen !== 'play' && trace.start !== 0) {
    trace.elapsed += performance.now() - trace.start;
    trace.start = 0;
  }
  const g = save.garden;
  const inGarden = !!g && (screen === 'play' || screen === 'pause');
  const current = inGarden ? chapterIndex() : chapter;
  const key = inGarden && g ? `${g.seed}/${g.level}/${save.lowQuality}/${reduced()}` : '';
  if (viewKey !== key || !inGarden || graphicsFailed) {
    view?.dispose();
    view = null;
    viewKey = key;
  }
  const canvas = view?.canvas;
  const theme = chapters[current];
  app.className = reduced() ? 'reduced' : '';
  app.style.setProperty(
    '--landscape',
    `url("${new URL('./studio/sky-' + current + '.webp', document.baseURI).href}")`,
  );
  if (screen === 'menu') {
    clearTrace();
    sound.stop();
    app.innerHTML = `<main class="shell cover">${menuHeader()}<section class="cover-plate">
      <div class="cover-title"><p class="eyebrow">A ceramic spatial puzzle</p><h1>Foldgarden</h1></div>
      <img class="world-art" src="./studio/cover.webp" alt="Miniature glazed terraces with a water arch, seed bowl and clipped pines">
      <div class="cover-caption"><span>Garden collection</span><span>48 gardens</span></div></section>
      <section class="chapter"><nav class="chapter-tabs" aria-label="Chapters">${chapters.map((_, i) => `<button data-chapter="${i}" class="${chapter === i ? 'selected' : ''}" aria-label="Chapter ${i + 1}" aria-pressed="${chapter === i}">${roman[i]}</button>`).join('')}</nav>
      <p class="eyebrow">Chapter ${roman[chapter]}</p><h2>${theme.name}</h2><p class="chapter-rule">${theme.rule}</p>
      <div class="gardens">${Array.from({ length: 8 }, (_, j) => {
        const i = chapter * 8 + j;
        return `<button data-level="${i}" ${i > save.unlocked ? 'disabled' : ''} class="${level === i ? 'selected' : ''}" aria-label="Garden ${i + 1}">${String(i + 1).padStart(2, '0')}<small>${'•'.repeat(save.medals[i]) || '·'}</small></button>`;
      }).join('')}</div>
      <button data-testid="new-game" class="primary" ${level > save.unlocked ? 'disabled' : ''}>Play garden ${level + 1}<span>→</span></button>
      ${save.garden?.status === 'playing' ? '<button class="secondary" data-testid="continue">Return to arrangement</button>' : ''}
      <div class="links"><button data-action="daily">Daily</button><button data-action="remix">Remix</button><button data-testid="credits">About</button></div>
      <p class="collection-count">${symbol('seal')} ${save.medals.filter((n) => n > 0).length} / 48 restored ${save.bestScore ? ' · Best ' + save.bestScore : ''}</p></section></main>`;
  } else if (screen === 'settings' || screen === 'credits') {
    app.innerHTML = `<main class="shell sheet">${menuHeader()}<article><p class="eyebrow">Foldgarden studio</p><h1>${screen === 'settings' ? 'Preferences' : 'About the garden'}</h1>
      ${
        screen === 'settings'
          ? `<label>Garden music<input type="checkbox" data-testid="music" ${save.settings.music ? 'checked' : ''}></label><label>Ceramic & water sounds<input type="checkbox" data-testid="sfx" ${save.settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input type="checkbox" data-setting="reducedMotion" ${save.settings.reducedMotion ? 'checked' : ''}></label><label>Lower render resolution<input type="checkbox" data-setting="lowQuality" ${save.lowQuality ? 'checked' : ''}></label>`
          : `<img class="about-art" src="./studio/cover.webp" alt=""><p>Forty-eight miniature gardens in six chapters. Turn a bridge, raise a terrace and guide a seed through every tree to its home bowl.</p><p>Original ceramic models, landscape plates and glass and marimba arrangements. Lettering in Montagu Slab and Nunito.</p>`
      }
      <button data-testid="back" class="primary">Return</button></article></main>`;
  } else if (g) {
    const solved = follow(g),
      path = solved.path,
      awake = g.trees.filter((i) => path.includes(i)).length;
    const hint =
      g.status === 'playing' && !hasTouched && g.moves === 0 ? findHintMove(g) : hintTarget;
    const guided = !hasTouched && g.status === 'playing' && hint?.tile === selected;
    const special = marks(g, selected),
      features = special.map((m) => m.label).join(' · ');
    const gate = g.gates.find(([id]) => id === selected);
    const gateText = gate ? (solved.collected.includes(gate[1]) ? ' · open' : ' · closed') : '';
    const disabled = g.status !== 'playing' || g.moves >= g.budget;
    const fallback = graphicsFailed || planOnly || (supports3D ??= webglAvailable()) === false;
    const plan = `<div class="plan" style="--size:${g.size}" aria-label="Garden plan, north at top">${planCells(g, path, hint?.tile ?? null)}</div>`;
    app.innerHTML = `<main class="stage" data-screen="play"><header class="play-header"><div class="play-word">${symbol('tree')}<span>Foldgarden</span></div>
      <div class="metrics-row" aria-label="Garden status"><span><b>${g.budget - g.moves}</b> turns</span><span><b>${g.attempts}</b> seeds</span><span><b>${awake}/${g.trees.length}</b> trees</span></div>
      <div class="hud-tools"><button data-action="undo" class="circle-btn undo" aria-label="Undo move" ${undoDepth === 0 || g.status !== 'playing' ? 'disabled' : ''}>↶</button><button data-testid="pause" class="circle-btn" aria-label="Pause">${svgIcon('<path d="M9 5v14m6-14v14" stroke-width="3"/>')}</button></div></header>
      <section class="scene ${fallback ? 'in-plan' : ''}" ${fallback ? '' : 'data-testid="game-board"'}><div class="scene-heading"><p class="eyebrow">${g.daily ? (arrangement(g) === 'daily' ? 'Daily arrangement' : 'Chapter remix') : 'Chapter ' + roman[current]} <i></i> Garden ${String(g.level + 1).padStart(2, '0')}</p><h2>${theme.name}</h2></div>
      ${fallback ? `<div class="fallback" data-testid="game-board">${plan}</div>` : '<canvas aria-label="Ceramic garden, select a terrace"></canvas>'}
      ${!fallback && canvas?.dataset.ready !== 'true' ? `<div class="fallback loading-plan" aria-label="Garden plan while model loads">${plan}<span>Preparing ceramic model…</span></div>` : ''}
      ${fallback ? '' : `<span class="model-tag" aria-hidden="true">T${selected + 1} · H${g.heights[selected]}</span><span class="model-fx" hidden></span><span class="model-seed" hidden></span>`}
      <div class="viewbar">${!fallback ? `<div class="camera"><button data-action="camera-left" aria-label="Rotate view left">‹</button><span>View ${angle + 1}/4</span><button data-action="camera-right" aria-label="Rotate view right">›</button></div>` : '<span class="plan-north">↑ North</span>'}
      ${!graphicsFailed && supports3D ? `<button data-action="plan" class="mode">${fallback ? 'Model' : 'Plan'}</button>` : ''}</div></section>
      <section class="dock">${wide.matches && !fallback ? `<div class="desktop-plan"><div class="plan-title"><h3>Garden plan</h3><span>↑ North</span></div>${plan}</div>` : `<div class="terrace-strip" aria-label="Select a terrace">${planCells(g, path, hint?.tile ?? null, true)}</div>`}

      <div class="inspector"><div class="insignia">${symbol(glaze(g, selected))}</div><div class="selected-info"><p class="eyebrow">Selected terrace</p><strong>T${selected + 1} · H${g.heights[selected]} <span>· ${compass[g.directions[selected]]}</span></strong>
      <small>${features || 'Directional bridge'}${gateText}${g.locked[selected] ? ' · fixed' : ''}</small></div>
      ${combo >= 2 ? `<span class="combo-pill" data-testid="combo-badge">×${combo} flow</span>` : ''}</div>
      <div class="action-btns"><button data-action="turn" class="secondary" ${disabled || g.locked[selected] ? 'disabled' : ''}>↻ Turn${guided && hint?.kind === 'turn' ? ghostHandSvg() : ''}</button>
      ${g.lifts.includes(selected) ? `<button data-action="lift" class="secondary" ${disabled ? 'disabled' : ''}>↥ Raise${guided && hint?.kind === 'lift' ? ghostHandSvg() : ''}</button>` : ''}
      <button data-action="hint" class="secondary" aria-label="Show hint" ${g.status !== 'playing' ? 'disabled' : ''}>Hint</button></div>
      <button data-action="${trace && g.status !== 'playing' ? 'settle' : 'release'}" class="primary" ${g.status !== 'playing' && !trace ? 'disabled' : ''}>${symbol('seed')} <span>${trace && g.status !== 'playing' ? 'View result' : solved.won ? 'Release seed · Route ready' : 'Release seed'}</span><b>→</b></button>
      <p class="feedback" role="status">${trace ? '<span class="route-readout">Seed released</span>' : stopTile !== null ? `T${stopTile + 1} · ${solved.reason}` : g.moves >= g.budget ? 'Turn budget spent. Release the seed.' : solved.won ? 'Every tree is on the path. Release the seed.' : message}</p></section></main>`;
    if (!fallback) {
      const target = app.querySelector<HTMLCanvasElement>('canvas')!;
      if (view && canvas) {
        target.replaceWith(canvas);
        view.update(g, selected, angle, path, hint?.tile ?? null);
        view.freeze(screen === 'pause');
        if (stopTile !== null) view.trace(stopTile);
      } else {
        void import('./garden-view')
          .then(({ GardenView }) => {
            if (currentMount !== mount) return;
            const fail = () => {
              graphicsFailed = true;
              render();
            };
            try {
              view = new GardenView(target, g, angle, select, save.lowQuality, reduced(), fail);
              view.update(g, selected, angle, path, hint?.tile ?? null);
              if (stopTile !== null) view.trace(stopTile);
            } catch {
              fail();
            }
          })
          .catch(() => {
            if (currentMount === mount) {
              graphicsFailed = true;
              render();
            }
          });
      }
    } else if (view) {
      view.dispose();
      view = null;
    }
    if (screen === 'pause')
      overlay(
        `<div class="seal-emblem">${symbol('tree')}</div><p class="eyebrow">Garden ${String(g.level + 1).padStart(2, '0')}</p><h2>Garden paused</h2><button data-testid="resume" class="primary">Resume garden</button><button data-testid="restart" class="secondary">Reset arrangement</button><button data-testid="settings" class="secondary">Settings</button><button data-action="menu" class="text">Chapter map</button>`,
        'Garden paused',
      );
    else if (trace) {
      if (trace.start === 0) trace.start = performance.now();
      traceFrame = requestAnimationFrame(animateRoute);
    } else if (g.status !== 'playing') {
      const won = g.status === 'won';
      overlay(
        `<div class="seal-emblem ${won ? '' : 'empty'}">${symbol(won ? 'seal' : 'seed')}</div>
        <p class="eyebrow">${g.daily ? (arrangement(g) === 'daily' ? 'Daily result' : 'Remix result') : won ? 'Garden ' + String(g.level + 1).padStart(2, '0') : 'Seeds exhausted'}</p><h2>${won ? 'The garden awakens' : 'A seed at rest'}</h2>
        <p>${won ? `${g.trees.length} trees awake · ${g.budget - g.moves} turns to spare` : `T${path.at(-1)! + 1} · ${solved.reason}`}</p>
        ${won ? `<div class="seals" aria-label="${medal(g)} seals">${Array.from({ length: 3 }, (_, n) => symbol('seal', n < medal(g) ? 'earned' : 'unearned')).join('')}</div><p class="award">${chapterOpened ? 'Chapter ' + roman[current + 1] + ' unlocked' : sealImproved ? 'New seal record' : g.daily ? 'Arrangement restored' : 'Garden restored'}</p>` : ''}
        <div class="result-stats"><span>Score <b>${score}</b></span><span>Best flow <b>×${Math.max(1, bestCombo)}</b></span></div>
        ${won && g.level < GARDENS - 1 && !g.daily ? '<button data-action="next" class="primary">Next garden →</button>' : ''}
        <button data-testid="restart" class="${won ? 'secondary' : 'primary'}">${won ? 'Arrange again' : 'Retry garden'}</button><button data-action="menu" class="text">Chapter map</button>`,
        won ? 'Garden restored' : 'Seeds exhausted',
      );
    }
  }
  bind();
  const strip = app.querySelector<HTMLElement>('.terrace-strip'),
    tile =
      strip?.querySelector<HTMLElement>('.hint-pulse') ??
      strip?.querySelector<HTMLElement>('.selected');
  if (strip && tile)
    strip.scrollLeft =
      tile.offsetLeft - strip.offsetLeft - strip.clientWidth / 2 + tile.offsetWidth / 2;
  const dialog = app.querySelector('.dialog');
  const next =
    dialog?.querySelector<HTMLElement>('button') ??
    (focusKey
      ? Array.from(app.querySelectorAll<HTMLElement>(focusKey)).find((el) => el.offsetWidth > 0)
      : null);
  if (next) next.focus({ preventScroll: true });
}

function bind() {
  const loadingPlan = app.querySelector<HTMLElement>('.loading-plan');
  if (loadingPlan) {
    const held = new Map<number, Element>();
    loadingPlan.onpointerdown = (event) => {
      const terrace = (event.target as Element).closest('[data-terrace]');
      if (!terrace || !event.isPrimary || event.button !== 0) return;
      held.set(event.pointerId, terrace);
      loadingPlan.dataset.pressed = 'true';
    };
    const finish = () => {
      if (held.size) return;
      delete loadingPlan.dataset.pressed;
      view?.finishLoadingPlan();
    };
    const release = (event: PointerEvent) => {
      const terrace = held.get(event.pointerId);
      if (!terrace) return;
      held.delete(event.pointerId);
      // Touch browsers can deliver the native click several frames after pointerup.
      if (
        event.type === 'pointerup' &&
        terrace.contains(document.elementFromPoint(event.clientX, event.clientY))
      )
        return;
      finish();
    };
    loadingPlan.onpointerup = loadingPlan.onpointercancel = loadingPlan.onpointerleave = release;
    loadingPlan.onclick = finish;
  }
  app.querySelectorAll<HTMLButtonElement>('[data-chapter]').forEach(
    (b) =>
      (b.onclick = () => {
        chapter = Number(b.dataset.chapter);
        level = chapter * 8;
        render();
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-level]').forEach(
    (b) =>
      (b.onclick = () => {
        level = Number(b.dataset.level);
        render();
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-terrace]').forEach(
    (b) =>
      (b.onclick = () => {
        select(Number(b.dataset.terrace));
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('button[data-testid],button[data-action]').forEach(
    (b) =>
      (b.onclick = () => {
        sound.unlock();
        const a = b.dataset.testid ?? b.dataset.action;
        if (a === 'new-game' && level <= save.unlocked) start();
        else if (a === 'continue') {
          screen = 'play';
          selected = save.garden!.start;
          sound.resume(chapterIndex());
          render();
        } else if (a === 'daily') start(40, 'daily');
        else if (a === 'remix') start(Math.min(level, save.unlocked), 'remix');
        else if (a === 'settings') {
          back = screen === 'pause' ? 'pause' : 'menu';
          screen = 'settings';
          sound.stop();
          render();
        } else if (a === 'credits') {
          back = 'menu';
          screen = 'credits';
          render();
        } else if (a === 'back') {
          screen = back;
          render();
        } else if (a === 'pause') {
          screen = 'pause';
          sound.stop();
          persist();
          render();
        } else if (a === 'resume') {
          screen = 'play';
          sound.resume(chapterIndex());
          render();
        } else if (a === 'restart') {
          const g = save.garden!;
          start(g.level, arrangement(g), g.seed);
        } else if (a === 'menu') {
          screen = 'menu';
          render();
        } else if (a === 'next') {
          level = Math.min(GARDENS - 1, save.garden!.level + 1);
          chapter = Math.floor(level / 8);
          start();
        } else if (a === 'plan') {
          planOnly = !planOnly;
          render();
        } else if (a === 'settle') {
          finishTrace();
        } else if (a === 'camera-left' || a === 'camera-right') {
          angle = (angle + (a === 'camera-left' ? 3 : 1)) % 4;
          render();
        } else if (a === 'undo') {
          if (undoDepth > 0 && save.garden?.status === 'playing') {
            host.rewind(1);
            undoDepth--;
            syncFromHost();
            combo = 0;
            hintTarget = null;
            message = 'Fold undone.';
            clearTrace();
            stopTile = null;
            sound.play('undo');
            persist();
            render();
          }
        } else if (a === 'hint') {
          const g = save.garden!;
          hintTarget = findHintMove(g);
          if (hintTarget) {
            selected = hintTarget.tile;
            message = `Hint: ${hintTarget.kind === 'lift' ? 'Raise' : 'Turn'} Terrace ${hintTarget.tile + 1}.`;
            sound.play('hint');
          } else {
            message = 'Path is ready — release the seed!';
          }
          render();
        } else if (a === 'turn' || a === 'lift') {
          hasTouched = true;
          save.tutorial = true;
          hintTarget = null;
          clearTrace();
          stopTile = null;
          const res = host.dispatch({
            type: a === 'lift' ? 'LIFT_TERRACE' : 'TURN_TERRACE',
            payload: { tile: selected },
          });
          syncFromHost();
          const ev = res.events[0];
          if (!ev || ev.type === 'MOVE_REJECTED') {
            sound.play('stop');
          } else {
            undoDepth++;
            const data = ev.data as { extended?: boolean; combo?: number };
            sound.play(a);
            if (a === 'turn' && save.garden!.links.some((pair) => pair.includes(selected)))
              sound.play('hinge');
            if (data.extended) sound.play('flow');
          }
          persist();
          render();
        } else if (a === 'release') {
          hasTouched = true;
          save.tutorial = true;
          clearTrace();
          stopTile = null;
          host.dispatch({ type: 'RELEASE_SEED', payload: {} });
          syncFromHost();
          undoDepth = 0;
          const g = save.garden!;
          sealImproved = !g.daily && medal(g) > save.medals[g.level];
          chapterOpened =
            !g.daily &&
            g.status === 'won' &&
            g.level % 8 === 7 &&
            g.level + 1 < GARDENS &&
            save.unlocked <= g.level;
          if (g.status === 'won') {
            save.bestScore = Math.max(save.bestScore ?? 0, score);
            if (!g.daily) {
              save.medals[g.level] = Math.max(save.medals[g.level], medal(g));
              save.unlocked = Math.max(save.unlocked, Math.min(GARDENS - 1, g.level + 1));
            }
          }
          const route = follow(g);
          trace = {
            path: route.path,
            step: 0,
            sounded: -1,
            start: performance.now(),
            elapsed: 0,
            seal: sealImproved,
            chapter: chapterOpened,
          };
          sound.play('release');
          sound.play('route', 'music');
          persist();
          render();
        }
      }),
  );
  app.querySelectorAll<HTMLInputElement>('input').forEach(
    (el) =>
      (el.onchange = () => {
        const key = el.dataset.testid ?? el.dataset.setting;
        if (key === 'lowQuality') save.lowQuality = el.checked;
        else save.settings[key as keyof AudioSettings] = el.checked;
        sound.settings = save.settings;
        persist();
      }),
  );
}

wide.addEventListener('change', () => render());
window.addEventListener('resize', () => view?.resize());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (screen === 'play' && (save.garden?.status === 'playing' || trace)) screen = 'pause';
    sound.stop();
    persist();
    render();
  }
});
window.addEventListener('pagehide', () => {
  cancelAnimationFrame(traceFrame);
  sound.stop();
  persist();
  view?.dispose();
  view = null;
});
window.addEventListener('beforeunload', () => sound.dispose());
window.addEventListener('pageshow', (event) => {
  if (event.persisted) render();
});
registerPWA();
render();
