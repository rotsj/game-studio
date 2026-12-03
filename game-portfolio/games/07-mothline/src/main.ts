import './style.css';
import {
  initial,
  place,
  upgrade,
  routeFor,
  blockedSlots,
  sell,
  release,
  tick,
  medal,
  validGarden,
  gardens,
  waves,
  type Garden,
  type Lamp,
} from './rules';
import { Conservatory } from './garden-view';
import {
  Sound,
  defaultAudio,
  readStored,
  writeStored,
  registerPWA,
  type AudioSettings,
} from './platform';
type Save = {
  version: 3;
  garden: Garden | null;
  unlocked: number;
  medals: number[];
  settings: AudioSettings;
  tutorial: boolean;
};
const blank = (): Save => ({
  version: 3,
  garden: null,
  unlocked: 0,
  medals: Array(gardens.length).fill(0),
  settings: defaultAudio(),
  tutorial: false,
});
function valid(v: unknown): v is Save {
  if (!v || typeof v !== 'object') return false;
  const s = v as Save;
  return (
    s.version === 3 &&
    (s.garden === null || validGarden(s.garden)) &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= 0 &&
    s.unlocked < gardens.length &&
    Array.isArray(s.medals) &&
    s.medals.length === gardens.length &&
    s.medals.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
    typeof s.tutorial === 'boolean' &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    )
  );
}
const save = readStored('mothline-save', blank, valid, (v) => {
  if (!v || typeof v !== 'object') return v;
  const old = v as {
    version?: number;
    medals?: number[];
    unlocked?: number;
    settings?: AudioSettings;
    tutorial?: boolean;
  };
  if (old.version === 2)
    return {
      ...blank(),
      settings: old.settings ?? defaultAudio(),
      tutorial: !!old.tutorial,
      unlocked: Math.min(gardens.length - 1, old.unlocked ?? 0),
      medals: [...(old.medals ?? []), ...Array(gardens.length).fill(0)].slice(0, gardens.length),
    };
  return v;
});
const sound = new Sound(save.settings, [130.81, 196, 174.61, 261.63], 'sine');
const root = document.querySelector<HTMLDivElement>('#app')!;
type Screen = 'menu' | 'play' | 'tutorial' | 'pause' | 'settings' | 'credits';
let screen: Screen = 'menu',
  back: Screen = 'menu',
  chosen = save.unlocked,
  slot = 5;
let renderedScreen: Screen | null = null;
let view: Conservatory | null = null,
  raf = 0,
  last = 0,
  acc = 0,
  saveClock = 0,
  message = 'Choose a socket. Amber burns, moon draws, prism cuts a lane.';
const persist = () => writeStored('mothline-save', save);
function header(label: string, control = '') {
  return `<header><span class="sigil">M.</span><span class="micro">${label}</span>${control}</header>`;
}
function art() {
  return `<svg viewBox="0 0 420 240" aria-hidden="true" class="cover-art"><rect x="4" y="9" width="412" height="222" rx="28" fill="#61bd3e" stroke="#258a36" stroke-width="6"/><path d="M0 38Q130 110 230 20T440 48" fill="none" stroke="#3bcced" stroke-width="28"/><path d="M98 12V72Q100 100 155 102L286 102Q340 102 340 144Q340 180 280 180H126Q75 180 75 235" fill="none" stroke="#c4833f" stroke-width="35"/><path d="M98 12V72Q100 100 155 102L286 102Q340 102 340 144Q340 180 280 180H126Q75 180 75 235" fill="none" stroke="#efbe6b" stroke-width="27"/>${[
    [170, 147, '#ff9b25'],
    [270, 55, '#1ecfe7'],
    [48, 104, '#ed48b7'],
  ]
    .map(
      ([x, y, c]) =>
        `<g transform="translate(${x},${y})"><ellipse cy="25" rx="29" ry="10" fill="#227d3344"/><path d="M-16 6H16L22 30H-22Z" fill="#804e2b"/><path d="M-20 7V-22L0-36 20-22V7Z" fill="${c}" stroke="#fff3a9" stroke-width="4"/><circle cy="-11" r="9" fill="#fff6c6"/></g>`,
    )
    .join('')}${[
    [216, 108, '#fc5b92'],
    [288, 180, '#ffdc35'],
    [132, 179, '#9f55e8'],
  ]
    .map(
      ([x, y, c]) =>
        `<g transform="translate(${x},${y})"><path d="M0 0Q-30-25-28-1Q-22 19 0 4Q22 19 28-1Q30-25 0 0Z" fill="${c}" stroke="#fff5dc" stroke-width="3"/><path d="M0-7V11" stroke="#243773" stroke-width="4"/></g>`,
    )
    .join('')}</svg>`;
}
function branches(kind: Lamp['kind']): Lamp['branch'][] {
  return kind === 'amber'
    ? ['wide', 'hot']
    : kind === 'moon'
      ? ['pull', 'slow']
      : ['beam', 'burst'];
}
const branchCopy: Record<Lamp['branch'], string> = {
  wide: 'Wider coverage',
  hot: 'More burn damage',
  pull: 'Stronger attraction',
  slow: 'Longer slowing',
  beam: 'Focused damage',
  burst: 'Wider beam',
};
function wavePreview(g: Garden) {
  const preview = release({
    ...g,
    status: 'build',
    lamps: g.lamps.length ? g.lamps : [{ slot: 0, kind: 'moon', level: 1, branch: 'pull' }],
  });
  return ['scout', 'fast', 'tank', 'shade', 'armored']
    .map((k) => {
      const n = preview.moths.filter((m) => m.kind === k).length;
      return n
        ? `<span class="enemy-${k}">${k === 'shade' ? '◈' : k === 'armored' ? '⬟' : '●'} ${n} ${k}</span>`
        : '';
    })
    .join('');
}

function start(garden = chosen) {
  save.garden = initial(garden);
  slot = blockedSlots(garden).includes(5) ? 6 : 5;
  screen = save.tutorial ? 'play' : 'tutorial';
  sound.resume();
  persist();
  render();
}
function mutate(fn: (g: Garden) => Garden) {
  if (screen !== 'play' || !save.garden) return;
  const old = save.garden;
  save.garden = fn(old);
  message =
    old === save.garden
      ? 'That action needs a free socket, enough light, and a quiet wave.'
      : save.garden.status === 'wave'
        ? 'The wings are moving. Watch the pools of light.'
        : 'The conservatory changes its shape.';
  if (old !== save.garden) sound.tone(420, 0.13);
  persist();
  render();
}
function render() {
  cancelAnimationFrame(raf);
  view?.dispose();
  view = null;
  root.className = save.settings.reducedMotion ? 'reduced' : '';
  if (screen === 'menu') {
    sound.stop();
    root.innerHTML = `<main class="shell cover">${header('MOTHLINE DEFENSE LEAGUE', '<button data-testid="settings" class="icon" aria-label="Settings">☷</button>')}<div class="headline"><p class="micro">CHOOSE A BUILD · DEFEND THE GARDEN</p><h1>MOTH<span>LINE</span></h1></div>${art()}<div class="garden-select"><span class="micro">GARDEN ${String(chosen + 1).padStart(2, '0')} / ${gardens.length}</span><h2>${gardens[chosen]}</h2><p class="route-info">${routeFor(chosen).toUpperCase()} ROUTE · ${3 + Math.floor(chosen / 5)} WAVES</p><div class="choices">${gardens.map((_, i) => `<button data-garden="${i}" ${i > save.unlocked ? 'disabled' : ''} class="${i === chosen ? 'chosen' : ''}" aria-label="Garden ${i + 1}">${i + 1}</button>`).join('')}</div><p>Place lamps along the path to stop moths reaching the gate. Build your defenses, then start each wave when you’re ready.</p><button data-testid="new-game" class="primary">Build my defenses</button>${save.garden && !['win', 'loss'].includes(save.garden.status) ? '<button data-testid="continue" class="secondary">Continue defense</button>' : ''}<div class="links"><span class="micro">${save.medals.reduce((a, b) => a + b, 0)} / ${gardens.length * 3} medals</span><button data-testid="credits">League guide</button></div></div></main>`;
  } else if (screen === 'settings' || screen === 'credits') {
    root.innerHTML = `<main class="shell sheet">${header(screen === 'settings' ? 'LANTERN SETTINGS' : 'KEEPER’S NOTE')}<h1>${screen === 'settings' ? 'A quiet<br><i>night.</i>' : 'Wings of<br><i>paper.</i>'}</h1>${screen === 'settings' ? `<label>Night music<input data-testid="music" type="checkbox" ${save.settings.music ? 'checked' : ''}></label><label>Lamp sounds<input data-testid="sfx" type="checkbox" ${save.settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input data-setting="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}></label><p>Shape and position identify every lamp. Every sound has a visible companion.</p>` : '<p>An original light-routing defense game from Ten Small Worlds. Twenty gardens across four routes, three lamp types with six upgrade branches, and five moth species. Paper-wing drawings and synthesized music are original; rendered with PixiJS.</p>'}<button data-testid="back" class="primary">Return</button></main>`;
  } else {
    const g = save.garden!,
      lamp = g.lamps.find((l) => l.slot === slot);
    root.innerHTML = `<main class="shell play">${header(`GARDEN ${g.garden + 1}/${gardens.length}`, '<button data-testid="pause" class="icon" aria-label="Pause">Ⅱ</button>')}<h2>${gardens[g.garden]} <small>${routeFor(g.garden)}</small></h2><div class="meters"><span><b id="energy">${g.energy}</b> sun</span><span><b id="glass">${g.health}</b> heart</span><span><b>${g.wave + 1}/${waves(g)}</b> waves</span></div><div id="garden" data-testid="game-board"><div class="socket-inputs">${Array.from({ length: 16 }, (_, i) => `<button data-slot="${i}" aria-label="Select tower pad ${i + 1}" ${g.status === 'wave' || blockedSlots(g.garden).includes(i) ? 'disabled' : ''}></button>`).join('')}</div></div><div class="lamp-label"><span>PAD ${slot + 1}</span><b>${lamp ? `${lamp.kind.toUpperCase()} / ${lamp.branch.toUpperCase()} ${lamp.level}` : 'EMPTY'}</b><span id="moth-count">${g.moths.length} moths</span></div><div class="tools">${
      lamp
        ? `${branches(lamp.kind)
            .map(
              (branch, i) =>
                `<button data-action="${i ? 'branch-upgrade' : 'upgrade'}" data-branch="${branch}" ${lamp.level === 3 || g.status !== 'build' || g.energy < 3 ? 'disabled' : ''}>${branch.toUpperCase()}<small>${branchCopy[branch]} · 3 sun</small></button>`,
            )
            .join(
              '',
            )}<button data-action="sell" ${g.status !== 'build' ? 'disabled' : ''}>SELL<small>refund</small></button>`
        : `${(['amber', 'moon', 'prism'] as const).map((k) => `<button data-lamp="${k}" ${g.status !== 'build' || blockedSlots(g.garden).includes(slot) ? 'disabled' : ''}>${k}<small>${k === 'amber' ? '3 · burn' : k === 'moon' ? '2 · pull' : '4 · laser'}</small></button>`).join('')}`
    }</div><div class="wave-preview" aria-label="Incoming enemies">${g.status === 'build' ? wavePreview(g) : 'WAVE IN FLIGHT'}</div><p class="feedback" role="status">${message}</p><button data-action="wave" class="primary" ${g.status !== 'build' || !g.lamps.length ? 'disabled' : ''}>${g.status === 'wave' ? 'WAVE ACTIVE' : 'START WAVE ' + (g.wave + 1)}</button></main>`;
    view = new Conservatory();
    void view.init(root.querySelector('#garden')!, g, slot).catch(() => {
      message = 'Graphics could not start. Reload to restore the glasshouse.';
      const el = root.querySelector('.feedback');
      if (el) el.textContent = message;
    });
    if (screen === 'tutorial')
      overlay(
        `<p class="micro">YOUR FIRST GARDEN</p><h2>Keep moths<br>from the gate.</h2><p>Choose an empty socket, then install a lamp. Amber burns nearby moths. Moon pulls and slows them. Prism fires through one vertical lane.</p><p>Place lamps before a wave starts. Survive every wave to win. Moths that reach the gate cost health; the garden falls when health runs out. Later, shades ignore amber and armored moths resist it.</p><button data-action="lesson" class="secondary">Place a moon lamp</button><button data-testid="tutorial-start" class="primary" disabled>Start the first wave</button>`,
      );
    if (screen === 'pause')
      overlay(
        `<p class="micro">NIGHT, HELD STILL</p><h2>Leave a<br>light on.</h2><button data-testid="resume" class="primary">Return to the night</button><button data-testid="restart" class="secondary">Restart glasshouse</button><button data-testid="settings" class="secondary">Lantern settings</button><button data-action="menu" class="text">Close the conservatory</button>`,
      );
    if (screen === 'play' && (g.status === 'win' || g.status === 'loss'))
      overlay(
        `<p class="micro">${g.status === 'win' ? 'GARDEN DEFENDED' : 'THE LINE BROKE'}</p><h2>${g.status === 'win' ? 'Brilliant<br>defense.' : 'Try a new<br>build.'}</h2><div class="wings">${g.status === 'win' ? '★ '.repeat(medal(g)) : '∿'}</div><p>${g.kills} moths popped · ${g.health} heart remaining<br>${g.garden === gardens.length - 1 && g.status === 'win' ? 'All twenty gardens are safe.' : 'Armored moths need prism; shades ignore amber.'}</p>${g.status === 'win' && g.garden < gardens.length - 1 ? '<button data-action="next" class="primary">Next garden</button>' : ''}<button data-testid="restart" class="secondary">Replay garden</button><button data-action="menu" class="text">Return</button>`,
      );
    if (screen === 'play' && g.status === 'wave') {
      last = performance.now();
      acc = 0;
      raf = requestAnimationFrame(frame);
    }
  }
  bind();
  if (renderedScreen !== screen) window.scrollTo(0, 0);
  renderedScreen = screen;
}
function frame(now: number) {
  if (screen !== 'play' || !save.garden || save.garden.status !== 'wave') return;
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  const before = save.garden;
  while (acc >= 0.05) {
    save.garden = tick(save.garden, 0.05);
    acc -= 0.05;
  }
  const g = save.garden;
  view?.draw(g, slot);
  if (before.health !== g.health) sound.tone(110, 0.2);
  if (before.kills !== g.kills) sound.tone(500, 0.07, 0.03);
  document.getElementById('glass')!.textContent = String(g.health);
  document.getElementById('moth-count')!.textContent = g.moths.length + ' wings';
  saveClock += 0.05;
  if (saveClock > 1) {
    saveClock = 0;
    persist();
  }
  if (g.status !== 'wave') {
    if (g.status === 'win') {
      save.medals[g.garden] = Math.max(save.medals[g.garden], medal(g));
      save.unlocked = Math.max(save.unlocked, Math.min(gardens.length - 1, g.garden + 1));
    }
    message =
      g.status === 'build'
        ? 'The room is quiet. Five light earned. Prepare the next wave.'
        : message;
    persist();
    render();
    return;
  }
  raf = requestAnimationFrame(frame);
}
function overlay(html: string) {
  root.insertAdjacentHTML(
    'beforeend',
    `<div class="veil"><section class="dialog" role="dialog" aria-modal="true">${html}</section></div>`,
  );
}
function bind() {
  root.querySelectorAll<HTMLButtonElement>('[data-garden]').forEach(
    (b) =>
      (b.onclick = () => {
        chosen = Number(b.dataset.garden);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(
    (b) =>
      (b.onclick = () => {
        if (screen === 'play' && save.garden?.status === 'build') {
          slot = Number(b.dataset.slot);
          render();
        }
      }),
  );
  root
    .querySelectorAll<HTMLButtonElement>('[data-lamp]')
    .forEach(
      (b) => (b.onclick = () => mutate((g) => place(g, slot, b.dataset.lamp as Lamp['kind']))),
    );
  root.querySelectorAll<HTMLButtonElement>('button[data-testid],button[data-action]').forEach(
    (b) =>
      (b.onclick = () => {
        sound.unlock();
        const a = b.dataset.testid ?? b.dataset.action;
        if (a === 'new-game') start();
        else if (a === 'continue') {
          screen = 'pause';
          render();
        } else if (a === 'settings') {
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
        } else if (a === 'restart') start(save.garden!.garden);
        else if (a === 'menu') {
          screen = 'menu';
          render();
        } else if (a === 'lesson') {
          b.textContent = 'The wings turn inward. Moon slows and attracts; amber deals damage.';
          const next = root.querySelector<HTMLButtonElement>('[data-testid=tutorial-start]')!;
          next.disabled = false;
          next.textContent = 'Open the glasshouse';
          sound.tone(440);
        } else if (a === 'tutorial-start') {
          save.tutorial = true;
          screen = 'play';
          persist();
          render();
        } else if (a === 'next') {
          chosen = Math.min(gardens.length - 1, save.garden!.garden + 1);
          start(chosen);
        } else if (a === 'wave') mutate(release);
        else if (a === 'upgrade' || a === 'branch-upgrade')
          mutate((g) => upgrade(g, slot, b.dataset.branch as Lamp['branch']));
        else if (a === 'sell') mutate((g) => sell(g, slot));
      }),
  );
  root.querySelectorAll<HTMLInputElement>('input').forEach(
    (el) =>
      (el.onchange = () => {
        save.settings[(el.dataset.testid ?? el.dataset.setting) as keyof AudioSettings] =
          el.checked;
        sound.settings = save.settings;
        persist();
      }),
  );
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (screen === 'play' || screen === 'tutorial') screen = 'pause';
    sound.stop();
    persist();
    render();
  }
});
window.addEventListener('pagehide', () => {
  cancelAnimationFrame(raf);
  sound.stop();
  persist();
});
window.addEventListener('beforeunload', () => {
  view?.dispose();
  sound.dispose();
});
registerPWA();
render();
