import './style.css';
import {
  GARDENS,
  chapters,
  createGarden,
  turnGarden,
  liftGarden,
  follow,
  releaseSeed,
  medal,
  restoreGarden,
  findHintMove,
  type Garden,
} from './game';
import { GardenView } from './garden-view';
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

const sound = new Sound(save.settings, [196, 220, 261.63, 329.63], 'triangle'),
  app = document.querySelector<HTMLDivElement>('#app')!;

type Screen = 'menu' | 'play' | 'pause' | 'settings' | 'credits';
type UndoEntry = { garden: Garden; score: number; combo: number };

let screen: Screen = 'menu',
  back: Screen = 'menu',
  selected = 0,
  level = save.unlocked,
  chapter = Math.floor(level / 8),
  angle = 0,
  view: GardenView | null = null,
  combo = 0,
  bestCombo = 0,
  score = 0,
  undoStack: UndoEntry[] = [],
  hintTarget: { tile: number; kind: 'turn' | 'lift' } | null = null,
  hasTouched = save.tutorial,
  message = '';

const persist = () => writeStored('foldgarden-save', save);

const webglAvailable = () => {
  const canvas = document.createElement('canvas');
  try {
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
};

function menuHeader() {
  return `<header class="menu-header"><button class="wordmark" data-action="menu" aria-label="Foldgarden home"><span class="hanko">印</span> FOLDGARDEN</button><button data-testid="settings" class="circle-btn" aria-label="Settings">☷</button></header>`;
}

function art() {
  return `<svg class="world-art" viewBox="0 0 420 240" aria-hidden="true">
    <rect x="0" y="0" width="420" height="240" fill="#f6f1e7"/>
    <circle cx="326" cy="56" r="34" fill="#d65a47" opacity="0.9"/>
    <path d="M24 195 Q110 165 210 188 T396 182" fill="none" stroke="#d5cbb8" stroke-width="1.5" stroke-dasharray="5 4"/>
    <g stroke="#232621" stroke-width="1.4" stroke-linejoin="round">
      <path d="M62 118 l48 24 v44 l-48 -24 Z" fill="#d5cbb8"/>
      <path d="M110 142 l48 -24 v44 l-48 24 Z" fill="#ebe2d0"/>
      <path d="M62 118 l48 -24 48 24 -48 24 Z" fill="#f6f1e7"/>
      <path d="M162 152 l48 24 v42 l-48 -24 Z" fill="#d5cbb8"/>
      <path d="M210 176 l48 -24 v42 l-48 24 Z" fill="#ebe2d0"/>
      <path d="M162 152 l48 -24 48 24 -48 24 Z" fill="#f6f1e7"/>
      <path d="M262 112 l48 24 v56 l-48 -24 Z" fill="#d5cbb8"/>
      <path d="M310 136 l48 -24 v56 l-48 24 Z" fill="#ebe2d0"/>
      <path d="M262 112 l48 -24 48 24 -48 24 Z" fill="#f6f1e7"/>
    </g>
    <path d="M110 118 L210 152 L310 112" fill="none" stroke="#5b8c5a" stroke-width="4" stroke-linecap="round"/>
    <g fill="#5b8c5a" stroke="#232621" stroke-width="1.2">
      <path d="M110 112 l-15 -22 15 -24 15 24 Z"/>
      <path d="M310 106 l-15 -22 15 -24 15 24 Z"/>
    </g>
    <circle cx="210" cy="148" r="7" fill="#d65a47" stroke="#232621" stroke-width="1.2"/>
  </svg>`;
}

function ghostHandSvg() {
  return `<svg class="ghost-hand" data-testid="ghost-hand" viewBox="0 0 36 36" aria-hidden="true">
    <circle cx="18" cy="12" r="9" fill="none" stroke="#d65a47" stroke-width="2"/>
    <path d="M18 11 v15 M13 18 c0 -4 10 -4 10 0 v7 c0 4 -10 4 -10 0 Z" fill="#f6f1e7" stroke="#232621" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`;
}

function start(l = level, mode: 'campaign' | 'daily' | 'remix' = 'campaign', seed?: number) {
  save.garden = createGarden(
    l,
    seed ??
      (mode === 'daily'
        ? Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
        : mode === 'remix'
          ? 91033 + save.remixes++ * 709
          : undefined),
    mode !== 'campaign',
  );
  selected = save.garden.start;
  combo = 0;
  bestCombo = 0;
  score = 0;
  undoStack = [];
  hintTarget = null;
  message = chapters[Math.floor(l / 8)].rule;
  screen = 'play';
  sound.resume();
  persist();
  render();
}

function special(g: Garden, i: number) {
  const portal = g.portals.findIndex((p) => p.includes(i)),
    key = g.keys.find(([j]) => j === i),
    gate = g.gates.find(([j]) => j === i),
    link = g.links.findIndex((p) => p.includes(i));
  return [
    i === g.start ? 'seed' : i === g.end ? 'home' : g.trees.includes(i) ? 'tree' : '',
    portal >= 0 ? (g.portals[portal][0] === i ? 'portal IN' : 'portal OUT') : '',
    key ? 'rune ' + key[1] : '',
    gate ? 'gate ' + gate[1] : '',
    link >= 0 ? 'hinge ' + String.fromCharCode(65 + link) : '',
    g.lifts.includes(i) ? 'lift' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function render() {
  view?.dispose();
  view = null;
  const p =
    chapters[
      screen === 'menu'
        ? chapter
        : screen === 'play' || screen === 'pause'
          ? Math.floor(save.garden!.level / 8)
          : chapter
    ];
  app.className = save.settings.reducedMotion ? 'reduced' : '';
  document.body.style.background = '#f6f1e7';

  if (screen === 'menu') {
    sound.stop();
    app.innerHTML = `<main class="shell cover">${menuHeader()}<div class="cover-title"><p class="micro">KYOTO PAPER DIORAMA</p><h1>FOLD<span>GARDEN</span></h1></div>${art()}<section class="chapter"><nav class="chapter-tabs" aria-label="Chapters">${chapters.map((_, i) => `<button data-chapter="${i}" class="${chapter === i ? 'selected' : ''}" aria-label="Chapter ${i + 1}">${['I', 'II', 'III', 'IV', 'V', 'VI'][i]}</button>`).join('')}</nav><p class="micro">CHAPTER ${chapter + 1}</p><h2>${p.name}</h2><p class="chapter-rule">${p.rule}</p><div class="gardens">${Array.from(
      { length: 8 },
      (_, j) => {
        const i = chapter * 8 + j;
        return `<button data-level="${i}" ${i > save.unlocked ? 'disabled' : ''} class="${i === level ? 'selected' : ''}" aria-label="Garden ${i + 1}">${String(i + 1).padStart(2, '0')}<small>${'✦'.repeat(save.medals[i]) || '·'}</small></button>`;
      },
    ).join(
      '',
    )}</div><button data-testid="new-game" class="primary" ${level > save.unlocked ? 'disabled' : ''}>Play garden ${level + 1} <span>↗</span></button>${save.garden?.status === 'playing' ? '<button data-testid="continue" class="secondary">Return to arrangement</button>' : ''}<div class="links"><button data-action="daily">Daily</button><button data-action="remix">Remix</button><button data-testid="credits">About</button></div><p class="micro tally">${save.medals.filter((n) => n > 0).length} / ${GARDENS} RESTORED${save.bestScore ? ` · BEST ${save.bestScore}` : ''}</p></section></main>`;
  } else if (screen === 'settings' || screen === 'credits') {
    app.innerHTML = `<main class="shell sheet">${menuHeader()}<p class="micro">${screen === 'settings' ? 'PREFERENCES' : 'FOLDGARDEN'}</p><h1>${screen === 'settings' ? 'Quiet studio.' : 'Paper paths.'}</h1>${screen === 'settings' ? `<label>Garden music<input type="checkbox" data-testid="music" ${save.settings.music ? 'checked' : ''}></label><label>Paper & stone SFX<input type="checkbox" data-testid="sfx" ${save.settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input type="checkbox" data-setting="reducedMotion" ${save.settings.reducedMotion ? 'checked' : ''}></label><label>Lower render resolution<input type="checkbox" data-setting="lowQuality" ${save.lowQuality ? 'checked' : ''}></label><p>Turn folded terraces to wake every matcha tree. Score builds when each move extends the route.</p>` : '<p>Forty-eight spatial paper gardens across six Kyoto chapters. Portals fold space, runes unseal gates, lifts raise terraces, and paired hinges turn as one.</p><p>Hand-cut Washi & Matcha edition with live route preview, harmony combos, and offline PWA support.</p>'}<button data-testid="back" class="primary">Return</button></main>`;
  } else {
    const g = save.garden!;
    const route = follow(g);
    const liveVisited = route.path;
    const treesAwake = g.trees.filter((i) => liveVisited.includes(i)).length;
    const isOnboarding = g.status === 'playing' && !hasTouched && g.moves === 0;
    const activeHint = isOnboarding ? findHintMove(g) : hintTarget;
    const ghostOnTerrace = isOnboarding && activeHint && selected !== activeHint.tile;
    const ghostOnAction = isOnboarding && activeHint && selected === activeHint.tile;
    const chapterRoman = ['I', 'II', 'III', 'IV', 'V', 'VI'][Math.floor(g.level / 8)];

    app.innerHTML = `<main class="stage" data-screen="play">
      <div class="hud-top-left" aria-label="Garden status">
        <div class="badge-row">
          <span class="chapter-tag">${g.daily ? 'DAILY' : `CH ${chapterRoman}`} · ${String(g.level + 1).padStart(2, '0')}</span>
          ${combo >= 2 ? `<span class="combo-pill" data-testid="combo-badge">×${combo} FLOW</span>` : ''}
        </div>
        <div class="metrics-row">
          <span><b>${g.budget - g.moves}</b> turns</span>
          <span><b>${g.attempts}</b> seeds</span>
          <span class="${treesAwake === g.trees.length ? 'awake-count' : ''}"><b>${treesAwake}/${g.trees.length}</b> trees</span>
        </div>
      </div>
      <div class="hud-top-right">
        <button data-action="undo" class="circle-btn" aria-label="Undo move" ${undoStack.length === 0 || g.status !== 'playing' ? 'disabled' : ''}>↶</button>
        <button data-testid="pause" class="circle-btn" aria-label="Pause">Ⅱ</button>
      </div>
      <div class="scene">
        <canvas data-testid="game-board" aria-label="Folded paper terraces; tap a terrace to select it"></canvas>
        <div class="camera">
          <button data-action="camera-left" aria-label="Rotate view left">↶</button>
          <span class="micro">VIEW ${angle + 1}</span>
          <button data-action="camera-right" aria-label="Rotate view right">↷</button>
        </div>
      </div>
      <section class="dock">
        <div class="terrace-strip" aria-label="Select a terrace">
          ${g.directions
            .map((d, i) => {
              const isHint = activeHint?.tile === i;
              const onPath = liveVisited.includes(i);
              return `<button data-terrace="${i}" class="${selected === i ? 'selected' : ''} ${g.trees.includes(i) ? 'tree' : ''} ${onPath ? 'on-path' : ''} ${isHint ? 'hint-pulse' : ''}" aria-label="Terrace ${i + 1}: ${special(g, i)}, height ${g.heights[i]}, ${['north', 'east', 'south', 'west'][d]}">${i === g.start ? '●' : i === g.end ? '◎' : g.trees.includes(i) ? '♣' : i + 1}<small>${['↑', '→', '↓', '←'][d]}</small>${ghostOnTerrace && isHint ? ghostHandSvg() : ''}</button>`;
            })
            .join('')}
        </div>
        <div class="action-pill">
          <div class="selected-info">
            <strong>T${selected + 1} · H${g.heights[selected]}</strong>
            <small>${special(g, selected) || (g.locked[selected] ? 'Fixed' : ['North', 'East', 'South', 'West'][g.directions[selected]])}</small>
          </div>
          <div class="action-btns">
            <button data-action="turn" class="paper-btn ${ghostOnAction && activeHint?.kind === 'turn' ? 'hint-pulse' : ''}" ${g.locked[selected] || g.status !== 'playing' ? 'disabled' : ''}>Turn ↻${ghostOnAction && activeHint?.kind === 'turn' ? ghostHandSvg() : ''}</button>
            ${g.lifts.includes(selected) ? `<button data-action="lift" class="paper-btn ${ghostOnAction && activeHint?.kind === 'lift' ? 'hint-pulse' : ''}" ${g.status !== 'playing' ? 'disabled' : ''}>Raise ↥${ghostOnAction && activeHint?.kind === 'lift' ? ghostHandSvg() : ''}</button>` : ''}
            <button data-action="hint" class="paper-btn subtle-btn" aria-label="Show hint" ${g.status !== 'playing' ? 'disabled' : ''}>Hint</button>
          </div>
        </div>
        <button data-action="release" class="primary ${route.won ? 'ready-glow' : ''}" ${g.status !== 'playing' ? 'disabled' : ''}>
          <span>${route.won ? 'Route complete — Release seed' : 'Release seed'}</span>
          <span>✦</span>
        </button>
        <p class="feedback" role="status">${route.won ? 'All matcha trees aligned! Release the seed.' : message}</p>
      </section>
    </main>`;

    if (webglAvailable()) {
      try {
        view = new GardenView(
          app.querySelector('canvas')!,
          g,
          selected,
          angle,
          (i) => {
            if (screen === 'play' && g.status === 'playing') {
              hasTouched = true;
              save.tutorial = true;
              selected = i;
              sound.tone(330, 0.06, 0.04);
              render();
            }
          },
          save.lowQuality,
          liveVisited,
          activeHint?.tile ?? null,
        );
      } catch {
        // Fallback handled below
      }
    }
    if (!view) {
      app.querySelector('.scene')!.innerHTML =
        `<div data-testid="game-board" class="fallback"><p>Tap a terrace below, then Turn or Raise to align the path.</p><div class="plan" style="grid-template-columns:repeat(${g.size},1fr)">${g.directions
          .map(
            (d, i) =>
              `<button data-terrace="${i}" class="${i === selected ? 'selected' : ''} ${liveVisited.includes(i) ? 'on-path' : ''} ${activeHint?.tile === i ? 'hint-pulse' : ''}" aria-label="Terrace ${i + 1}">${['↑', '→', '↓', '←'][d]}<small>${i + 1} · H${g.heights[i]}</small><small>${special(g, i)}</small></button>`,
          )
          .join('')}</div></div>`;
    }

    if (screen === 'pause') {
      overlay(
        `<p class="micro">QUIET INTERLUDE</p><h2>Garden<br>paused.</h2><button data-testid="resume" class="primary">Return to paper</button><button data-testid="restart" class="secondary">Reset arrangement</button><button data-testid="settings" class="secondary">Settings</button><button data-action="menu" class="text">Chapter map</button>`,
      );
    }

    if (screen === 'play' && g.status !== 'playing') {
      const won = g.status === 'won';
      const leftover = g.budget - g.moves;
      const nearMiss = won
        ? `${g.trees.length} trees awake · ${leftover} turns to spare`
        : `${treesAwake}/${g.trees.length} trees awake — ${route.reason}`;
      overlay(
        `<p class="micro">${won ? 'HANKO SEAL EARNED' : 'OUT OF SEEDS'}</p>
        <h2>${won ? 'The garden<br>is awake.' : 'One fold<br>short.'}</h2>
        <div class="seals">${won ? '✦ '.repeat(medal(g)) : '◇'}</div>
        <p class="result-note">${nearMiss}</p>
        <div class="result-stats"><span>SCORE <b>${score}</b></span><span>BEST FLOW <b>×${Math.max(1, bestCombo)}</b></span></div>
        ${won && g.level < GARDENS - 1 && !g.daily ? '<button data-action="next" class="primary">Next garden <span>↗</span></button>' : ''}
        <button data-testid="restart" class="${won ? 'secondary' : 'primary'}">${won ? 'Arrange again' : 'Retry instantly ↻'}</button>
        <button data-action="menu" class="text">Chapter map</button>`,
      );
    }
  }
  bind();
  const focusTile =
    app.querySelector<HTMLElement>('.terrace-strip .hint-pulse') ??
    app.querySelector<HTMLElement>('.terrace-strip .selected');
  focusTile?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
}

function overlay(body: string) {
  app.insertAdjacentHTML(
    'beforeend',
    `<div class="veil"><section class="dialog" role="dialog" aria-modal="true">${body}</section></div>`,
  );
}

function bind() {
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
        hasTouched = true;
        save.tutorial = true;
        selected = Number(b.dataset.terrace);
        sound.unlock();
        sound.tone(330, 0.06, 0.04);
        render();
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
          sound.resume();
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
          sound.resume();
          render();
        } else if (a === 'restart') {
          const g = save.garden!;
          start(g.level, g.daily ? 'remix' : 'campaign', g.seed);
        } else if (a === 'menu') {
          screen = 'menu';
          render();
        } else if (a === 'next') {
          level = Math.min(GARDENS - 1, save.garden!.level + 1);
          chapter = Math.floor(level / 8);
          start();
        } else if (a === 'camera-left' || a === 'camera-right') {
          angle = (angle + (a === 'camera-left' ? 3 : 1)) % 4;
          render();
        } else if (a === 'undo') {
          const prev = undoStack.pop();
          if (prev) {
            save.garden = prev.garden;
            score = prev.score;
            combo = 0;
            hintTarget = null;
            message = 'Fold undone.';
            sound.tone(220, 0.08, 0.05);
            persist();
            render();
          }
        } else if (a === 'hint') {
          const g = save.garden!;
          hintTarget = findHintMove(g);
          if (hintTarget) {
            selected = hintTarget.tile;
            message = `Hint: ${hintTarget.kind === 'lift' ? 'Raise' : 'Turn'} Terrace ${hintTarget.tile + 1}.`;
            sound.tone(523.25, 0.1, 0.05);
          } else {
            message = 'Path is ready — release the seed!';
          }
          render();
        } else if (a === 'turn' || a === 'lift') {
          hasTouched = true;
          save.tutorial = true;
          hintTarget = null;
          const g = save.garden!;
          const prevRoute = follow(g);
          const next = a === 'lift' ? liftGarden(g, selected) : turnGarden(g, selected);
          if (next === g) {
            message = 'No turns remain, or this terrace is fixed.';
            sound.tone(160, 0.1, 0.05);
          } else {
            undoStack.push({ garden: g, score, combo });
            save.garden = next;
            const nextRoute = follow(next);
            const prevTrees = g.trees.filter((t) => prevRoute.path.includes(t)).length;
            const nextTrees = g.trees.filter((t) => nextRoute.path.includes(t)).length;
            const extended =
              nextRoute.won ||
              nextRoute.path.length > prevRoute.path.length ||
              nextTrees > prevTrees;
            if (extended) {
              combo += 1;
              bestCombo = Math.max(bestCombo, combo);
              score += 100 * combo;
              sound.chime(combo);
            } else {
              combo = 0;
              sound.tone(240, 0.1, 0.05);
            }
            message =
              a === 'lift'
                ? `Terrace ${selected + 1} rises to H${next.heights[selected]}.`
                : g.links.some((p) => p.includes(selected))
                  ? 'Paired hinge turns together.'
                  : extended && combo >= 2
                    ? `Harmony ×${combo}! Route extended.`
                    : 'Bridge folded a quarter turn.';
          }
          persist();
          render();
        } else if (a === 'release') {
          hasTouched = true;
          save.tutorial = true;
          const g = save.garden!,
            route = follow(g);
          message = route.reason;
          save.garden = releaseSeed(g);
          if (save.garden.status === 'won') {
            const bonus = (g.budget - g.moves) * 150 + save.garden.attempts * 200;
            score += bonus;
            save.bestScore = Math.max(save.bestScore ?? 0, score);
            if (!g.daily) {
              save.medals[g.level] = Math.max(save.medals[g.level], medal(save.garden));
              save.unlocked = Math.max(save.unlocked, Math.min(GARDENS - 1, g.level + 1));
            }
            sound.sealChord();
          } else {
            combo = 0;
            sound.tone(174, 0.3);
          }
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

window.addEventListener('resize', () => view?.resize());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (screen === 'play') screen = 'pause';
    sound.stop();
    persist();
    render();
  }
});
window.addEventListener('pagehide', () => {
  sound.stop();
  persist();
  view?.dispose();
  view = null;
});
window.addEventListener('beforeunload', () => sound.dispose());
registerPWA();
render();
