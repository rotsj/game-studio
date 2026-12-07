import './style.css';
import {
  initial,
  routeFor,
  blockedSlots,
  medal,
  validGarden,
  gardens,
  waves,
  cost,
  position,
  modifierFor,
  totalMoths,
  multiplierFor,
  type Garden,
  type Lamp,
} from './rules';
import { createMothlineHost, type MothlineAction } from './sim/kernel';
import { Conservatory, boardGeometry } from './garden-view';
import { icon, coverArt } from './art';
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
  checkpoint?: string;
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
    (s.checkpoint === undefined || typeof s.checkpoint === 'string') &&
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
  const old = v as Partial<Save> & { version?: number };
  if (Number(old.version) === 2)
    return {
      ...blank(),
      settings: old.settings ?? defaultAudio(),
      tutorial: !!old.tutorial,
      unlocked: Math.min(gardens.length - 1, old.unlocked ?? 0),
      medals: [...(old.medals ?? []), ...Array(gardens.length).fill(0)].slice(0, gardens.length),
    };
  return v;
});
const sound = new Sound(save.settings, [130.81, 196, 146.83, 174.61], 'sine');
const engine = createMothlineHost();
if (save.checkpoint) {
  try {
    const loaded = engine.load(save.checkpoint);
    save.garden = loaded.entities;
  } catch {
    if (save.garden) {
      engine.dispatch({ type: 'HYDRATE_GARDEN', payload: { garden: save.garden } });
    }
  }
} else if (save.garden) {
  engine.dispatch({ type: 'HYDRATE_GARDEN', payload: { garden: save.garden } });
}
const root = document.querySelector<HTMLDivElement>('#app')!;
type Screen = 'menu' | 'play' | 'pause' | 'settings' | 'credits';
let screen: Screen = 'menu',
  back: Screen = 'menu',
  chosen = save.unlocked,
  slot = 5;
let view: Conservatory | null = null,
  raf = 0,
  last = 0,
  acc = 0,
  saveClock = 0,
  resize: ResizeObserver | null = null;
let preview: Lamp['kind'] = 'amber',
  risk = false,
  firstTouch = false,
  dragging = false;
const persist = () => {
  if (save.garden) {
    save.checkpoint = engine.save();
  } else {
    delete save.checkpoint;
  }
  writeStored('mothline-save', save);
};
const number = (n: number) => String(n).padStart(2, '0');
const branches = (kind: Lamp['kind']): Lamp['branch'][] =>
  kind === 'amber' ? ['wide', 'hot'] : kind === 'moon' ? ['pull', 'slow'] : ['beam', 'burst'];
const branchCopy: Record<Lamp['branch'], string> = {
  wide: 'Wide glow',
  hot: 'Hot flame',
  pull: 'Deep pull',
  slow: 'Still wings',
  beam: 'Long beam',
  burst: 'Wide beam',
};
const hearts = (health: number) =>
  Array.from({ length: 10 }, (_, i) => `<i class="${i < health ? 'alive' : ''}"></i>`).join('');
function start(garden = chosen) {
  const step = engine.dispatch({ type: 'START_GARDEN', payload: { garden } });
  save.garden = step.snapshot.entities;
  chosen = garden;
  slot = blockedSlots(garden).includes(5) ? 6 : 5;
  preview = 'amber';
  risk = false;
  firstTouch = false;
  screen = 'play';
  sound.resume();
  persist();
  render();
}
function dispatchAction(action: MothlineAction) {
  if (screen !== 'play' || !save.garden) return;
  const old = save.garden;
  const step = engine.dispatch(action);
  const next = step.snapshot.entities;
  if (old === next) return;
  save.garden = next;
  if (next.lamps.length > old.lamps.length) save.tutorial = true;
  sound.tone(next.status === 'wave' ? 196 : 392, 0.16, 0.04);
  persist();
  render();
}
function menu() {
  return `<main class="shell cover">
    <header class="menu-top"><span class="eyebrow">A nocturnal garden</span><button data-testid="settings" class="icon-button" aria-label="Settings">${icon('settings')}</button></header>
    <div class="wordmark"><p class="eyebrow">Tend the light. Keep the night.</p><h1>Mothline<span>— botanical nocturne —</span></h1></div>
    <div class="cover-art">${coverArt()}</div>
    <section class="journey"><div class="journey-meta"><span class="eyebrow">Garden ${number(chosen + 1)} / 20</span><span class="medal-count">${icon('leaf')}${save.medals.reduce((a, b) => a + b, 0)} / 60</span></div>
      <h2>${gardens[chosen]}</h2><p class="route-caption">${routeFor(chosen)} · ${waves(initial(chosen))} waves until dawn</p>
      <div class="garden-path" aria-label="Garden selection">${gardens.map((_, i) => `<button data-garden="${i}" ${i > save.unlocked ? 'disabled' : ''} class="${i === chosen ? 'chosen' : ''}" aria-label="Garden ${i + 1}: ${gardens[i]}"><span>${number(i + 1)}</span>${save.medals[i] ? '<i></i>' : ''}</button>`).join('')}</div>
      <button data-testid="new-game" class="primary">Enter the garden ${icon('leaf')}</button>
      ${save.garden && !['win', 'loss'].includes(save.garden.status) ? '<button data-testid="continue" class="text-button">Continue this night</button>' : '<p class="cover-note">Twenty gardens. One light to protect.</p>'}
    </section><footer class="menu-footer"><span class="eyebrow">Small Worlds · No. 07</span><button data-testid="credits" class="text-button">Field notes</button></footer>
  </main>`;
}
function dock(g: Garden) {
  const lamp = g.lamps.find((l) => l.slot === slot),
    build = g.status === 'build';
  return `<div class="dock-area">
    <div class="dock-caption"><span class="light-count">${icon('leaf')}<b id="energy">${g.energy}</b> light</span><span id="build-caption" role="status">${build ? (g.wave ? `Wave ${g.wave} clear · +${4 + (g.waveBonus ?? 0)} light` : 'Before the first wings') : `${g.risk ? 'Lured flight' : 'Night flight'} · <span id="moth-count">${g.moths.length}</span> wings`}</span></div>
    <div class="tower-dock" aria-label="Tower and upgrade dock">
      ${
        lamp
          ? branches(lamp.kind)
              .map(
                (branch, i) =>
                  `<button class="tower-card ${lamp.kind}" data-action="${i ? 'branch-upgrade' : 'upgrade'}" data-branch="${branch}" ${!build || lamp.level >= 3 || g.energy < 3 ? 'disabled' : ''} aria-label="Upgrade ${lamp.kind}: ${branchCopy[branch]}, 3 light">${icon(lamp.kind)}<b>${branchCopy[branch]}</b><span>${lamp.level >= 3 ? 'Fully grown' : '↑ 3 light'}</span></button>`,
              )
              .join('') +
            `<button class="tower-card sell" data-action="sell" ${!build ? 'disabled' : ''}>${icon('leaf')}<b>Replant</b><span>+${Math.max(1, cost(lamp.kind) - 1) + (lamp.level - 1) * 2} light</span></button>`
          : (['amber', 'moon', 'prism'] as const)
              .map(
                (kind) =>
                  `<button class="tower-card ${kind} ${!g.lamps.length && kind === 'amber' ? 'first-move' : ''}" data-lamp="${kind}" ${!build || g.energy < cost(kind) ? 'disabled' : ''} aria-label="Plant ${kind} at pad ${slot + 1}, ${cost(kind)} light">${icon(kind)}<b>${kind}</b><span>${cost(kind)} light · ${kind === 'amber' ? 'burn' : kind === 'moon' ? 'draw' : 'beam'}</span></button>`,
              )
              .join('')
      }
    </div>
    ${!g.lamps.length && !firstTouch ? `<div class="ghost-hand" aria-hidden="true">${icon('hand')}</div>` : ''}
    <div class="wave-actions"><button class="risk-toggle ${risk ? 'armed' : ''}" data-action="risk" aria-pressed="${risk}" ${!build || !g.lamps.length ? 'disabled' : ''}><b>${risk ? 'Lure lit' : 'Lure wings'}</b><span>+${totalMoths(g, true) - totalMoths(g, false)} wings · +3 light</span></button><button class="primary release" data-action="wave" ${!build || !g.lamps.length ? 'disabled' : ''}>${build ? `Release wave ${g.wave + 1}` : 'Wings in flight'}${icon('play')}</button></div>
  </div>`;
}
function gameplay(g: Garden) {
  return `<main class="shell play" data-phase="${g.status}">
    <div id="garden" data-testid="game-board" aria-label="Moonlit garden"><div class="socket-inputs">${Array.from({ length: 16 }, (_, i) => `<button data-slot="${i}" class="socket ${i === slot ? 'selected' : ''}" aria-label="Select tower pad ${i + 1}${g.lamps.find((l) => l.slot === i) ? ', planted' : ', empty'}" ${g.status !== 'build' || blockedSlots(g.garden).includes(i) ? 'disabled' : ''}></button>`).join('')}</div></div>
    <div class="wave-pill"><span class="eyebrow">Wave <b>${number(g.wave + 1)}</b><span class="wave-total"> / ${number(waves(g))}</span></span><div class="life-row">${icon('heart')}<span id="life-pips" class="life-pips" aria-label="${g.health} of 10 lives">${hearts(g.health)}</span><b id="glass">${g.health}</b></div></div>
    <button data-testid="pause" class="icon-button pause" aria-label="Pause">${icon('pause')}</button>
    <div class="garden-heading"><span class="eyebrow">${number(g.garden + 1)} / 20 · ${routeFor(g.garden)}</span><h2>${gardens[g.garden]}</h2><span class="modifier">${modifierFor(g.garden)}</span></div>
    <div class="chain-bloom ${(g.chain ?? 0) > 0 ? 'visible' : ''}" aria-live="off"><span id="chain-count">${g.chain ?? 0}</span><div><b id="multiplier">×${multiplierFor(g.chain ?? 0)}</b><small>resonance</small></div></div>
    <div class="score-label"><span class="eyebrow">Night score</span><b id="score">${g.score ?? 0}</b></div>
    ${dock(g)}
  </main>`;
}
function overlay(g: Garden) {
  let content = '';
  if (screen === 'pause')
    content = `<span class="eyebrow">The garden is resting</span>${icon('moon', 'result-icon')}<h2>A little<br><i>stillness.</i></h2><button data-testid="resume" class="primary">Return to the night</button><button data-testid="restart" class="secondary">Start this garden again</button><div class="dialog-links"><button data-testid="settings" class="text-button">Sound & motion</button><button data-testid="menu" class="text-button">Gardens</button></div>`;
  else if (['win', 'loss'].includes(g.status)) {
    const win = g.status === 'win',
      finalGarden = g.garden === gardens.length - 1;
    content = `<span class="eyebrow">${win ? (finalGarden ? 'All twenty gardens defended' : 'Garden defended') : 'The last light faded'}</span>${icon(win ? 'leaf' : 'moon', 'result-icon')}<h2>${win ? 'Dawn is<br><i>yours.</i>' : 'One more<br><i>night.</i>'}</h2><p class="result-story">${win ? `${gardens[g.garden]} is safe until dusk.` : `${g.moths.length} wings remained in wave ${g.wave + 1}.<br>The garden is ready for another chance.`}</p><div class="result-stats"><div><b>${g.score ?? 0}</b><span>night score</span></div><div><b>${g.bestChain ?? 0}</b><span>best chain</span></div><div><b>${win ? medal(g) : `${g.wave + 1}/${waves(g)}`}</b><span>${win ? 'moon petals' : 'wave reached'}</span></div></div>${win ? `<p class="reserve-bonus">${g.health} lives saved · ${g.energy} light in reserve</p>` : ''}<button data-testid="${win && !finalGarden ? 'next' : 'restart'}" class="primary">${win && !finalGarden ? 'Next garden' : win ? 'Tend this garden again' : 'Try again'} ${icon(win ? 'leaf' : 'play')}</button><button data-testid="menu" class="text-button">Return to the gardens</button>`;
  }
  if (content)
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="veil"><section class="dialog" role="dialog" aria-modal="true" aria-label="${screen === 'pause' ? 'Paused' : g.status === 'win' ? 'Garden defended' : 'Garden over'}">${content}</section></div>`,
    );
}
function render() {
  cancelAnimationFrame(raf);
  resize?.disconnect();
  view?.dispose();
  view = null;
  root.className = save.settings.reducedMotion ? 'reduced' : '';
  if (screen === 'menu') {
    sound.stop();
    root.innerHTML = menu();
  } else if (screen === 'settings' || screen === 'credits') {
    root.innerHTML = `<main class="shell sheet"><header><span class="eyebrow">Mothline · ${screen === 'settings' ? 'Preferences' : 'Field notes'}</span>${icon('moon')}</header><h1>${screen === 'settings' ? 'A quiet<br><i>night.</i>' : 'A garden<br><i>of light.</i>'}</h1>${screen === 'settings' ? `<label>Night music<input data-testid="music" type="checkbox" ${save.settings.music ? 'checked' : ''}></label><label>Lantern sounds<input data-testid="sfx" type="checkbox" ${save.settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input data-setting="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}></label>` : `<p>Amber burns. Moon draws wings inward. Prism cuts through shade and shell. Overlapping lights build resonance; every fourth chain step raises the score multiplier.</p><p>Lure a larger flight for more light. Keep a little light in reserve for the dawn bonus. Lured wings also double your score. Every escaped moth breaks the chain.</p><p>Twenty gardens, four winding routes, six lamp branches. An original Small Worlds game, illustrated in SVG and Canvas, with synthesized night music.</p>`}<button data-testid="back" class="primary">Return</button></main>`;
  } else {
    const g = save.garden!;
    root.innerHTML = gameplay(g);
    view = new Conservatory();
    const host = root.querySelector<HTMLElement>('#garden')!;
    void view.init(host, g, slot);
    view.draw(
      g,
      slot,
      g.status === 'build' ? preview : undefined,
      performance.now() / 1000,
      save.settings.reducedMotion,
    );
    const layout = () => {
      const area = boardGeometry(host.clientWidth, host.clientHeight);
      root.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach((b) => {
        const p = position(Number(b.dataset.slot));
        b.style.left = `${area.left + (p.x / 4) * area.width}px`;
        b.style.top = `${area.top + (p.y / 5) * area.height}px`;
      });
    };
    layout();
    resize = new ResizeObserver(layout);
    resize.observe(host);
    overlay(g);
    if (screen === 'play' && !['win', 'loss'].includes(g.status)) {
      last = performance.now();
      acc = 0;
      raf = requestAnimationFrame(frame);
    }
  }
  const dialog = root.querySelector('.dialog');
  const main = root.querySelector<HTMLElement>('main');
  if (main) main.inert = !!dialog;
  bind();
}
function frame(now: number) {
  if (screen !== 'play' || !save.garden) return;
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  const before = save.garden;
  if (before.status === 'wave') {
    acc += elapsed;
    while (acc >= 0.05) {
      const step = engine.dispatch({ type: 'TICK', payload: { dt: 0.05 } });
      save.garden = step.snapshot.entities;
      acc -= 0.05;
    }
  }
  const g = save.garden;
  view?.draw(
    g,
    slot,
    g.status === 'build' ? preview : undefined,
    now / 1000,
    save.settings.reducedMotion,
  );
  if (before.health !== g.health) {
    sound.tone(110, 0.2, 0.04);
    document.getElementById('glass')!.textContent = String(g.health);
    const pips = document.getElementById('life-pips')!;
    pips.innerHTML = hearts(g.health);
    pips.setAttribute('aria-label', `${g.health} of 10 lives`);
  }
  if (before.kills !== g.kills)
    sound.tone(392 * 2 ** (Math.max(0, (g.chain ?? 1) - 1) / 12), 0.11, 0.035);
  const set = (id: string, value: string) => {
    const e = document.getElementById(id);
    if (e) e.textContent = value;
  };
  set('moth-count', String(g.moths.length));
  set('chain-count', String(g.chain ?? 0));
  set('multiplier', `×${multiplierFor(g.chain ?? 0)}`);
  set('score', String(g.score ?? 0));
  root.querySelector('.chain-bloom')?.classList.toggle('visible', (g.chain ?? 0) > 0);
  saveClock += elapsed;
  if (saveClock > 1) {
    saveClock = 0;
    persist();
  }
  if (before.status === 'wave' && g.status !== 'wave') {
    if (g.status === 'win') {
      save.medals[g.garden] = Math.max(save.medals[g.garden], medal(g));
      save.unlocked = Math.max(save.unlocked, Math.min(gardens.length - 1, g.garden + 1));
    }
    if (g.status === 'win' || g.status === 'loss') sound.stop();
    risk = false;
    persist();
    render();
    return;
  }
  raf = requestAnimationFrame(frame);
}
function pointSlot(x: number, y: number) {
  const host = root.querySelector<HTMLElement>('#garden');
  if (!host || !save.garden) return -1;
  const rect = host.getBoundingClientRect(),
    area = boardGeometry(rect.width, rect.height);
  let closest = -1,
    distance = 42;
  for (let i = 0; i < 16; i++) {
    const p = position(i),
      d = Math.hypot(
        x - rect.left - area.left - (p.x / 4) * area.width,
        y - rect.top - area.top - (p.y / 5) * area.height,
      );
    if (
      d < distance &&
      !blockedSlots(save.garden.garden).includes(i) &&
      !save.garden.lamps.some((l) => l.slot === i)
    ) {
      closest = i;
      distance = d;
    }
  }
  return closest;
}
function bind() {
  root.querySelectorAll<HTMLButtonElement>('[data-garden]').forEach(
    (b) =>
      (b.onclick = () => {
        chosen = Number(b.dataset.garden);
        render();
        root
          .querySelector(`[data-garden="${chosen}"]`)
          ?.scrollIntoView({ block: 'nearest', inline: 'center' });
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach((b) => {
    b.onpointerdown = () => {
      if (screen === 'play' && save.garden?.status === 'build') {
        slot = Number(b.dataset.slot);
        view?.draw(
          save.garden,
          slot,
          preview,
          performance.now() / 1000,
          save.settings.reducedMotion,
        );
      }
    };
    b.onclick = () => {
      slot = Number(b.dataset.slot);
      render();
    };
  });
  root.querySelectorAll<HTMLButtonElement>('[data-lamp]').forEach((b) => {
    let x = 0,
      y = 0,
      moved = false,
      origin = slot;
    b.onpointerdown = (e) => {
      sound.unlock();
      preview = b.dataset.lamp as Lamp['kind'];
      x = e.clientX;
      y = e.clientY;
      origin = slot;
      moved = false;
      dragging = true;
      b.setPointerCapture(e.pointerId);
      if (save.garden)
        view?.draw(
          save.garden,
          slot,
          preview,
          performance.now() / 1000,
          save.settings.reducedMotion,
        );
    };
    b.onpointermove = (e) => {
      if (!dragging) return;
      if (Math.hypot(e.clientX - x, e.clientY - y) > 10) moved = true;
      const target = pointSlot(e.clientX, e.clientY);
      if (target >= 0) {
        slot = target;
        if (save.garden)
          view?.draw(
            save.garden,
            slot,
            preview,
            performance.now() / 1000,
            save.settings.reducedMotion,
          );
      }
    };
    b.onpointerup = (e) => {
      dragging = false;
      const target = pointSlot(e.clientX, e.clientY);
      if (moved) {
        if (target >= 0) dispatchAction({ type: 'PLACE_LAMP', payload: { slot: target, kind: preview } });
        else {
          slot = origin;
          render();
        }
      }
    };
    b.onpointercancel = () => {
      dragging = false;
      slot = origin;
      render();
    };
    b.onclick = () => {
      if (!moved)
        dispatchAction({
          type: 'PLACE_LAMP',
          payload: { slot, kind: b.dataset.lamp as Lamp['kind'] },
        });
    };
  });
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
        } else if (a === 'restart') start(save.garden!.garden);
        else if (a === 'menu') {
          screen = 'menu';
          chosen = save.unlocked;
          render();
        } else if (a === 'next') start(Math.min(gardens.length - 1, save.garden!.garden + 1));
        else if (a === 'wave') dispatchAction({ type: 'RELEASE_WAVE', payload: { risk } });
        else if (a === 'risk') {
          risk = !risk;
          render();
        } else if (a === 'upgrade' || a === 'branch-upgrade')
          dispatchAction({
            type: 'UPGRADE_LAMP',
            payload: { slot, branch: b.dataset.branch as Lamp['branch'] },
          });
        else if (a === 'sell') dispatchAction({ type: 'SELL_LAMP', payload: { slot } });
      }),
  );
  root.querySelectorAll<HTMLInputElement>('input').forEach(
    (el) =>
      (el.onchange = () => {
        save.settings[(el.dataset.testid ?? el.dataset.setting) as keyof AudioSettings] =
          el.checked;
        sound.settings = save.settings;
        persist();
        root.classList.toggle('reduced', save.settings.reducedMotion);
      }),
  );
}
root.addEventListener(
  'pointerdown',
  () => {
    sound.unlock();
    if (screen === 'play') {
      firstTouch = true;
      root.querySelector('.ghost-hand')?.remove();
    }
  },
  true,
);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (screen === 'play' && save.garden && !['win', 'loss'].includes(save.garden.status))
      screen = 'pause';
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
