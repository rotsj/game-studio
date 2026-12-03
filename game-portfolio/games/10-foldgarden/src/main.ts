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
const sound = new Sound(save.settings, [174.61, 220, 261.63, 349.23], 'triangle'),
  app = document.querySelector<HTMLDivElement>('#app')!;
type Screen = 'menu' | 'play' | 'tutorial' | 'pause' | 'settings' | 'credits';
let screen: Screen = 'menu',
  back: Screen = 'menu',
  selected = 0,
  level = save.unlocked,
  chapter = Math.floor(level / 8),
  angle = 0,
  view: GardenView | null = null,
  visited: number[] = [],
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
function header(play = false) {
  return `<header><button class="wordmark" data-action="menu" aria-label="Foldgarden home">f<span>g</span>✦</button><span class="micro">${play ? 'GARDEN ' + String(save.garden!.level + 1).padStart(2, '0') : 'FORTY-EIGHT FLOATING WORLDS'}</span><button data-testid="${play ? 'pause' : 'settings'}" class="icon" aria-label="${play ? 'Pause' : 'Settings'}">${play ? 'Ⅱ' : '☷'}</button></header>`;
}
function art() {
  const p = chapters[chapter];
  return `<svg class="world-art" viewBox="0 0 420 300" aria-hidden="true"><circle cx="317" cy="65" r="47" fill="#ffe5b3"/><g fill="#fff5eb" opacity=".42"><path d="M-20 230Q75 175 136 221T270 220T450 228V300H-20Z"/><ellipse cx="95" cy="73" rx="65" ry="7"/></g><g stroke="${p.side}" stroke-width="1">${[
    [55, 130, 55],
    [160, 180, 60],
    [265, 125, 85],
    [160, 75, 105],
  ]
    .map(
      ([x, y, h], i) =>
        `<path d="M${x} ${y}l52 26v${h}l-52-26Z" fill="${p.side}"/><path d="M${x + 52} ${y + 26}l52-26v${h}l-52 26Z" fill="${i % 2 ? '#b26ecf' : '#9b58c8'}"/><path d="M${x} ${y}l52-26 52 26-52 26Z" fill="${p.stone}"/>`,
    )
    .join(
      '',
    )}</g><g fill="none" stroke="#ffeec7" stroke-width="13"><path d="M107 130L212 180L317 125"/><path d="M183 77V39Q207 9 231 39V77"/></g><path d="M212 180V145Q232 120 252 142" fill="none" stroke="#3ee7df" stroke-width="6"/><g fill="#ffdd58"><path d="M106 120l-18-22 18-28 18 28Z"/><path d="M319 116l-17-23 17-26 17 26Z"/></g><circle cx="212" cy="76" r="7" fill="#fa4e7c"/></svg>`;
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
  visited = [];
  message = chapters[Math.floor(l / 8)].rule;
  screen = save.tutorial ? 'play' : 'tutorial';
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
        : screen === 'play' || screen === 'tutorial' || screen === 'pause'
          ? Math.floor(save.garden!.level / 8)
          : chapter
    ];
  app.className = save.settings.reducedMotion ? 'reduced' : '';
  app.style.setProperty('--sky', p.sky);
  app.style.setProperty('--stone', p.stone);
  app.style.setProperty('--side', p.side);
  app.style.setProperty('--accent', p.accent);
  document.body.style.background = p.sky;
  if (screen === 'menu') {
    sound.stop();
    app.innerHTML = `<main class="shell cover">${header()}<div class="cover-title"><p class="micro">THE ART OF FINDING A WAY</p><h1>FOLD<span>GARDEN</span></h1></div>${art()}<section class="chapter"><nav class="chapter-tabs" aria-label="Chapters">${chapters.map((_, i) => `<button data-chapter="${i}" class="${chapter === i ? 'selected' : ''}" aria-label="Chapter ${i + 1}">${['I', 'II', 'III', 'IV', 'V', 'VI'][i]}</button>`).join('')}</nav><p class="micro">CHAPTER ${chapter + 1}</p><h2>${p.name}</h2><p>Turn bridges and raise platforms to guide a seed to every tree.</p><p class="chapter-rule">${p.rule}</p><div class="gardens">${Array.from(
      { length: 8 },
      (_, j) => {
        const i = chapter * 8 + j;
        return `<button data-level="${i}" ${i > save.unlocked ? 'disabled' : ''} class="${i === level ? 'selected' : ''}" aria-label="Garden ${i + 1}">${String(i + 1).padStart(2, '0')}<small>${'✦'.repeat(save.medals[i]) || '·'}</small></button>`;
      },
    ).join(
      '',
    )}</div><button data-testid="new-game" class="primary" ${level > save.unlocked ? 'disabled' : ''}>Play garden ${level + 1} <span>↗</span></button>${save.garden?.status === 'playing' ? '<button data-testid="continue" class="secondary">Return to your arrangement</button>' : ''}<div class="links"><button data-action="daily">Daily puzzle</button><button data-action="remix">Remix chapter</button><button data-testid="credits">About</button></div><p class="micro tally">${save.medals.filter((n) => n > 0).length} / ${GARDENS} GARDENS RESTORED</p></section></main>`;
  } else if (screen === 'settings' || screen === 'credits') {
    app.innerHTML = `<main class="shell sheet">${header()}<p class="micro">${screen === 'settings' ? 'YOUR POINT OF VIEW' : 'FOLDGARDEN'}</p><h1>${screen === 'settings' ? 'Make space.' : 'Impossible paths.'}</h1>${screen === 'settings' ? `<label>Garden music<input type="checkbox" data-testid="music" ${save.settings.music ? 'checked' : ''}></label><label>Stone sounds<input type="checkbox" data-testid="sfx" ${save.settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input type="checkbox" data-setting="reducedMotion" ${save.settings.reducedMotion ? 'checked' : ''}></label><label>Lower render resolution<input type="checkbox" data-setting="lowQuality" ${save.lowQuality ? 'checked' : ''}></label><p>The world renders when you make a move. There is no clock to race.</p>` : '<p>Forty-eight gardens in six constellations. Portals bend the route, runes open gates, lifts change the terrain and paired hinges share each turn.</p><p>Original architecture, puzzles and sound. The violet, coral and sunlit chapter palettes take inspiration from Monument Valley 2’s App Store screenshots.</p><p>Remix unlocked chapters for fresh seeded arrangements, or return for a daily constellation.</p>'}<button data-testid="back" class="primary">Return</button></main>`;
  } else {
    const g = save.garden!;
    app.innerHTML = `<main class="shell game">${header(true)}<div class="level-title"><p class="micro">${g.daily ? 'A NEW CONSTELLATION' : 'CHAPTER ' + (Math.floor(g.level / 8) + 1)}</p><h2>${p.name}</h2></div><div class="status"><span><b>${g.budget - g.moves}</b> turns</span><span><b>${g.attempts}</b> seeds</span><span><b>${g.trees.filter((i) => visited.includes(i)).length}/${g.trees.length}</b> trees</span></div><div class="scene"><canvas data-testid="game-board" aria-label="Floating terraces; tap a terrace to select it"></canvas><div class="camera"><button data-action="camera-left" aria-label="View from left">↶</button><span class="micro">VIEW ${angle + 1}</span><button data-action="camera-right" aria-label="View from right">↷</button></div></div><div class="terrace-strip" aria-label="Select a terrace">${g.directions.map((d, i) => `<button data-terrace="${i}" class="${selected === i ? 'selected' : ''} ${g.trees.includes(i) ? 'tree' : ''}" aria-label="Terrace ${i + 1}: ${special(g, i)}, height ${g.heights[i]}, ${['north', 'east', 'south', 'west'][d]}">${i === g.start ? '●' : i === g.end ? '◎' : g.trees.includes(i) ? '♣' : i + 1}<small>${['↑', '→', '↓', '←'][d]}</small></button>`).join('')}</div><div class="selected-terrace"><span>Terrace ${selected + 1}<small>Height ${g.heights[selected]} · ${g.locked[selected] ? 'fixed' : ['north', 'east', 'south', 'west'][g.directions[selected]]}</small><small>${special(g, selected) || 'Bridge'}</small></span><button data-action="turn" ${g.locked[selected] || g.status !== 'playing' ? 'disabled' : ''}>Turn ↻</button>${g.lifts.includes(selected) ? `<button data-action="lift" ${g.status !== 'playing' ? 'disabled' : ''}>Raise ↥</button>` : ''}</div><p class="feedback" role="status">${message}</p><button data-action="release" class="primary" ${g.status !== 'playing' ? 'disabled' : ''}>Let the seed walk <span>✦</span></button><p class="micro guide">${p.rule}</p></main>`;
    if (screen !== 'tutorial') {
      if (webglAvailable())
        try {
          view = new GardenView(
            app.querySelector('canvas')!,
            g,
            selected,
            angle,
            (i) => {
              if (screen === 'play' && g.status === 'playing') {
                selected = i;
                render();
              }
            },
            save.lowQuality,
            visited,
          );
        } catch {}
      if (!view)
        app.querySelector('.scene')!.innerHTML =
          `<div data-testid="game-board" class="fallback"><p>Use the terrace plan. Blue arches travel IN → OUT; runes unlock matching gates.</p><div class="plan" style="grid-template-columns:repeat(${g.size},1fr)">${g.directions.map((d, i) => `<button data-terrace="${i}" class="${i === selected ? 'selected' : ''}" aria-label="Terrace ${i + 1}">${['↑', '→', '↓', '←'][d]}<small>${i + 1} · H${g.heights[i]}</small><small>${special(g, i)}</small></button>`).join('')}</div></div>`;
    }
    if (screen === 'tutorial')
      overlay(
        `<p class="micro">YOUR FIRST SMALL TURN</p><h2>Find a way<br>through the sky.</h2><p>Touch a terrace, then turn its bridge. The gold seed follows the arrows, waking every tree before coming home.</p><p>It can climb one height step. Later chapters introduce blue portals, numbered runes and gates, lifts and linked hinges.</p><button class="lesson" data-action="lesson" aria-label="Turn practice bridge">↱</button><button data-testid="tutorial-start" class="primary" disabled>Try a bridge first</button>`,
      );
    if (screen === 'pause')
      overlay(
        `<p class="micro">THE SKY CAN WAIT</p><h2>A moment<br>between worlds.</h2><button data-testid="resume" class="primary">Return to the stones</button><button data-testid="restart" class="secondary">Reset this arrangement</button><button data-testid="settings" class="secondary">Settings</button><button data-action="menu" class="text">Chapter map</button>`,
      );
    if (screen === 'play' && g.status !== 'playing')
      overlay(
        `<p class="micro">${g.status === 'won' ? 'CONSTELLATION RESTORED' : 'A PATH STILL TO FIND'}</p><h2>${g.status === 'won' ? 'The garden<br>is awake.' : 'Begin<br>another way.'}</h2><div class="seals">${g.status === 'won' ? '✦ '.repeat(medal(g)) : '◇'}</div><p>${g.status === 'won' ? `${g.trees.length} trees restored. ${g.budget - g.moves} turns to spare.` : message}</p>${g.status === 'won' && g.level < GARDENS - 1 && !g.daily ? '<button data-action="next" class="primary">A new garden</button>' : ''}<button data-testid="restart" class="secondary">Arrange it again</button><button data-action="menu" class="text">Chapter map</button>`,
      );
  }
  bind();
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
        selected = Number(b.dataset.terrace);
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
        } else if (a === 'lesson') {
          b.textContent = '↴';
          const next = app.querySelector<HTMLButtonElement>('[data-testid=tutorial-start]')!;
          next.disabled = false;
          next.textContent = 'Enter the garden';
          sound.tone(660);
        } else if (a === 'tutorial-start') {
          save.tutorial = true;
          screen = 'play';
          persist();
          render();
        } else if (a === 'camera-left' || a === 'camera-right') {
          angle = (angle + (a === 'camera-left' ? 3 : 1)) % 4;
          render();
        } else if (a === 'turn' || a === 'lift') {
          const g = save.garden!;
          save.garden = a === 'lift' ? liftGarden(g, selected) : turnGarden(g, selected);
          message =
            save.garden === g
              ? 'No turns remain, or this terrace is fixed.'
              : a === 'lift'
                ? `Terrace ${selected + 1} rises to height ${save.garden.heights[selected]}.`
                : g.links.some((p) => p.includes(selected))
                  ? 'The matching hinge turns with this bridge.'
                  : 'The bridge turns a quarter circle.';
          visited = [];
          sound.tone(260 + selected * 15, 0.12);
          persist();
          render();
        } else if (a === 'release') {
          const g = save.garden!,
            route = follow(g);
          visited = route.path;
          message = route.reason;
          save.garden = releaseSeed(g);
          if (save.garden.status === 'won') {
            if (!g.daily) {
              save.medals[g.level] = Math.max(save.medals[g.level], medal(save.garden));
              save.unlocked = Math.max(save.unlocked, Math.min(GARDENS - 1, g.level + 1));
            }
            sound.tone(698, 0.65);
          } else sound.tone(174, 0.3);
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
    if (screen === 'play' || screen === 'tutorial') screen = 'pause';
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
