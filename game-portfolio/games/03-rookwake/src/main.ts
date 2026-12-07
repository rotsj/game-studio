import {
  createRookwakeHost,
  medal,
  same,
  missions,
  missionFor,
  legal,
  threats,
  preview,
  type State,
  type Pos,
} from './rules';
import { readStored, writeStored, Sound, registerPWA, type AudioSettings } from './platform';
import { blank, validSave, migrateSave } from './save';
import { icon, hero, compass } from './art';
import './style.css';

const save = readStored('rookwake-save', blank, validSave, migrateSave);
const host = createRookwakeHost(save.state);
const sound = new Sound(save.settings, [110, 164.81, 146.83, 123.47], 'triangle');
const root = document.querySelector<HTMLDivElement>('#app')!;
type Screen = 'play' | 'chart' | 'pause' | 'settings' | 'credits';
let screen: Screen = 'play',
  back: Screen = 'pause';
let selected = save.state.mission;
let pressed: { id: number; target: Pos | null; source: HTMLElement } | null = null;
let lastFrom: Pos | null = null;
let announcement = '';
const persist = () => writeStored('rookwake-save', save);
const pad = (n: number) => String(n).padStart(2, '0');
const remaining = (s: State) => missionFor(s.mission).limit + s.bonusTurns - s.turn;
const pip = (filled: number, total: number, kind: 'lantern' | 'heart' = 'lantern') =>
  Array.from(
    { length: total },
    (_, i) => `<span class="pip ${i < filled ? 'filled' : ''}">${icon(kind)}</span>`,
  ).join('');
const button = (action: string, label: string, cls = 'secondary') =>
  `<button class="${cls}" data-action="${action}" data-testid="${action}">${label}</button>`;
const heading = (label: string, action = 'pause') =>
  `<header><button class="brand" data-action="chart" aria-label="Open voyage chart">${icon('rook')}<span>ROOKWAKE</span></button><span class="edition">${label}</span>${button(action, icon(action === 'pause' ? 'pause' : 'close'), 'icon-button')}</header>`;

function board(s: State) {
  const m = missionFor(s.mission),
    danger = threats(s),
    guide = !save.touched && s.turn === 0;
  let tiles = '';
  for (let y = 0; y < 6; y++)
    for (let x = 0; x < 5; x++) {
      const p = { x, y },
        wall = m.walls.some((w) => same(w, p)),
        lamp = s.lanterns.some((l) => same(l, p)),
        exit = same(m.exit, p),
        rook = same(s.rook, p),
        hit = danger.some((t) => same(t, p)),
        valid = legal(s, p);
      const hint = guide && x === 2 && y === 3 && s.mission === 0;
      const name = `${String.fromCharCode(65 + x)}${6 - y}${rook ? ', rook' : wall ? ', rocks' : lamp ? ', lantern' : exit ? ', lighthouse' : ''}${hit ? ', storm strike' : ''}${valid ? ', reachable' : !rook && !wall ? ', not reachable' : ''}`;
      tiles += `<button type="button" class="tile ${(x + y) % 2 ? 'alt' : ''} ${wall ? 'rock' : ''} ${valid ? 'valid' : ''} ${hit ? 'danger' : ''} ${lamp ? 'has-lantern' : ''} ${exit ? 'dock' : ''} ${hint ? 'hint-target' : ''}" data-cell="${x},${y}" aria-label="${name}" ${wall ? 'tabindex="-1"' : ''}>
      ${wall ? icon('rock') : exit ? icon('lighthouse') : lamp ? icon('lantern', 'lantern') : '<span class="chart-dot"></span>'}
      ${valid && !lamp && !exit ? '<span class="valid-mark"></span>' : ''}${hit ? '<span class="strike-mark">!</span>' : ''}
      ${exit && s.lanterns.length === 0 ? '<span class="dock-ring"></span>' : ''}
    </button>`;
    }
  return `<div class="chart-surround"><div class="chart-coordinates"><span>A</span><span>B</span><span>C</span><span>D</span><span>E</span></div><div class="board" data-testid="game-board" aria-label="Coastal rescue chart"><div class="tiles">${tiles}</div>
    <svg class="route-layer" viewBox="0 0 500 600" aria-hidden="true"><defs><marker id="route-arrow" markerWidth="7" markerHeight="7" refX="3" refY="3" orient="auto"><path d="M0 0L6 3L0 6" fill="none" stroke="currentColor" stroke-width="1.5"/></marker></defs><path id="route" marker-end="url(#route-arrow)"/></svg>
    <div class="rook-piece ${s.ward ? 'warded' : ''}" style="left:${s.rook.x * 20}%;top:${(s.rook.y * 100) / 6}%">${icon('rook')}${s.ward ? `<span class="ward-ring"></span>` : ''}</div>
    <div class="ghost-piece" hidden>${icon('rook')}</div>
    ${guide && s.mission === 0 ? '<div class="ghost-gesture" aria-hidden="true"><span></span></div>' : ''}
    </div><div class="chart-edge"><span>COASTAL SURVEY / ${pad(s.mission + 1)}</span><span>59° N · 18° E</span></div></div>`;
}
function playMarkup() {
  const s = save.state,
    m = missionFor(s.mission),
    total = m.lanterns.length;
  return `<main class="shell play">${heading(`WATCH ${pad(s.mission + 1)}`)}
  <div class="watch-title"><div><p class="eyebrow">${m.district}</p><h1>${m.name}</h1></div><div class="compass">${compass}</div></div>
  <div class="status-bar"><div class="objective"><div class="pips">${pip(s.rescued, total)}</div><span class="stat-label">${s.rescued}/${total} LIGHTS ${icon('arrow')}${icon('lighthouse')}</span></div><div class="hull"><div class="pips">${pip(s.health, 3, 'heart')}</div><span class="stat-label">HULL</span></div><div class="tide ${remaining(s) <= 2 ? 'urgent' : ''}"><b data-testid="moves">${remaining(s)}</b><span class="stat-label">MOVES</span></div></div>
  <div class="weather"><span><i></i>${m.modifier.replaceAll('-', ' ')}</span><span>${icon('wait')} TIDE ${pad(s.turn + 1)}</span></div>
  ${board(s)}
  <div class="wake-meter ${s.chain ? 'awake' : ''}" data-testid="combo"><div><span class="eyebrow">LANTERN CHAIN</span><div class="chain-pips">${[1, 2, 3].map((n) => `<span class="${s.chain >= n ? 'lit' : ''}">${n === 3 ? icon('shield') : `<b>×${n}</b>`}</span>`).join('<i></i>')}</div></div><div class="chain-prize"><span>${s.ward ? 'WARD LIT' : s.chain >= 3 ? 'CHAIN HELD' : '3 IN A ROW'}</span><b>${s.ward ? `${icon('shield')} protected` : s.chain >= 3 ? '×3 lanterns' : `${icon('shield')} +1 move`}</b></div><div class="score"><b>${s.score}</b><span>POINTS</span></div></div>
  <div class="preview-line" id="preview" role="status" aria-live="polite">${feedback(s)}</div>
  <footer class="play-controls">${button('wait', `${icon('wait')} Wait`, 'quiet-button')}${button('chart', `${icon('chart')} Voyage`, 'quiet-button')}${button('sound', icon(save.settings.sfx ? 'sound' : 'muted'), 'icon-button')}</footer>
  <div class="voyage-progress" aria-label="Watch ${s.mission + 1} of ${missions.length}">${missions.map((_, i) => `<i class="${i < s.mission ? 'done' : i === s.mission ? 'current' : ''}"></i>`).join('')}</div>
  <span class="sr-only" role="status">${announcement}</span></main>`;
}
function feedback(s: State) {
  if (s.status === 'loss') return 'The tide reached the seawall.';
  if (s.status === 'win') return 'Every light found its way home.';
  if (!s.lanterns.length) return `${icon('lighthouse')} <strong>Lighthouse open</strong>`;
  if (s.lastEvent === 'ward')
    return `${icon('shield')} <strong>Ward earned</strong><span>+1 tide move</span>`;
  if (s.chain > 0)
    return `${icon('lantern')} <strong>×${s.chain} · +${s.lastGain}</strong><span>${s.chain === 2 ? 'One more for a ward' : 'Keep the lights connected'}</span>`;
  if (s.health < 3) return `${icon('heart')} <span>Storm damage · find a clear route</span>`;
  return `${icon('lantern')} <span>${s.lanterns.length} lights</span> ${icon('arrow')} ${icon('lighthouse')}`;
}
function chartMarkup() {
  const s = save.state,
    m = missionFor(selected);
  return `<main class="shell cover">${heading('A COASTAL RESCUE', 'back')}<div class="cover-title"><p class="eyebrow">THE LONG WAY HOME</p><h1>Rook<span>wake.</span></h1><p>A little light against the tide.</p></div><div class="hero">${hero}</div>
  <section class="voyage-selection"><p class="eyebrow">${m.district} · WATCH ${pad(selected + 1)}</p><h2>${m.name}</h2><div class="mission-grid">${missions.map((_, i) => `<button data-mission="${i}" aria-label="Watch ${i + 1}${i > save.unlocked ? ', locked' : ''}" ${i > save.unlocked ? 'disabled' : ''} class="${selected === i ? 'selected' : ''}"><span>${pad(i + 1)}</span><small>${save.medals[i] ? '•'.repeat(save.medals[i]) : '—'}</small></button>`).join('')}</div>
  ${button('new-game', `Sail to watch ${pad(selected + 1)} ${icon('arrow')}`, 'primary')}${s.status === 'play' ? button('continue', 'Return to the rescue', 'text-button') : ''}</section><footer class="cover-footer">${button('settings', 'Settings', 'text-button')}${button('credits', 'The makers', 'text-button')}</footer></main>`;
}
function overlay(content: string, cls = '') {
  root.querySelector('main')?.setAttribute('inert', '');
  root.querySelector('main')?.setAttribute('aria-hidden', 'true');
  root.insertAdjacentHTML(
    'beforeend',
    `<div class="veil"><section class="dialog ${cls}" role="dialog" aria-modal="true" aria-label="${screen === 'pause' ? 'Paused' : 'Watch result'}">${content}</section></div>`,
  );
}
function resultMarkup(s: State) {
  const win = s.status === 'win',
    final = s.mission === missions.length - 1;
  return `<p class="eyebrow">${win ? (final ? 'THE COAST IS ALIGHT' : 'WATCH COMPLETE') : 'THE TIDE WON'}</p><div class="result-emblem">${icon(win ? 'lighthouse' : 'rook')}</div><h2>${win ? (final ? 'A light in<br>every harbour.' : 'Home before<br>the tide.') : 'So close<br>to shore.'}</h2><div class="result-stars">${win ? [1, 2, 3].map((n) => `<span class="${medal(s) >= n ? 'earned' : ''}">${icon('star')}</span>`).join('') : ''}</div>
  <p class="result-detail">${win ? `${s.score} points · ${s.bestChain} best chain` : s.lanterns.length === 0 ? (legal(s, missionFor(s.mission).exit) && s.health > 0 ? 'Just one move from home.' : 'All lights aboard. The lighthouse was waiting.') : `${s.lanterns.length} ${s.lanterns.length === 1 ? 'light' : 'lights'} from home · ${s.health <= 0 ? 'hull lost' : 'out of moves'}`}</p>
  ${win ? `<div class="bonus-receipt"><span>${remaining(s)} spare moves</span><b>+${remaining(s) * 50} pts included</b></div>` : ''}
  ${win && !final ? button('next', `Next watch ${icon('arrow')}`, 'primary') : ''}${button('restart', win ? 'Sail this watch again' : `Retry watch ${pad(s.mission + 1)} ${icon('arrow')}`, win ? 'secondary' : 'primary')}${button('chart', win && final ? 'Explore your voyage' : 'Voyage chart', 'text-button')}`;
}
function render() {
  root.className = save.settings.reducedMotion ? 'reduced' : '';
  pressed = null;
  if (screen === 'chart') root.innerHTML = chartMarkup();
  else if (screen === 'settings' || screen === 'credits') {
    root.innerHTML = `<main class="shell sheet">${heading(screen === 'settings' ? 'FIELD SETTINGS' : 'THE MAKERS', 'back')}<div class="sheet-emblem">${icon('lighthouse')}</div><h1>${screen === 'settings' ? 'Quiet waters.' : 'Made for<br>small moments.'}</h1>${screen === 'settings' ? `<label>Harbour ambience<input data-testid="music" type="checkbox" ${save.settings.music ? 'checked' : ''}></label><label>Lantern bells<input data-testid="sfx" type="checkbox" ${save.settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input data-testid="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}></label>` : '<p>Rookwake · Small Worlds</p><p>Original coastal artwork, handcrafted rescue charts and synthesized lantern bells. Built with TypeScript and SVG.</p><p>Your voyage stays on this device. Play offline after the first visit.</p>'}${button('back', 'Return', 'primary')}</main>`;
  } else {
    root.innerHTML = playMarkup();
    if (screen === 'pause')
      overlay(
        `<p class="eyebrow">SHELTER FROM THE STORM</p><h2>The coast<br>can wait.</h2>${button('resume', 'Resume rescue', 'primary')}${button('restart', 'Restart watch')}${button('settings', 'Field settings')}${button('chart', 'Voyage chart', 'text-button')}`,
      );
    else if (save.state.status !== 'play')
      overlay(resultMarkup(save.state), `result ${save.state.status}`);
    if (lastFrom && !save.settings.reducedMotion && save.state.status === 'play') {
      const rook = root.querySelector<HTMLElement>('.rook-piece')!;
      rook.animate(
        [
          {
            transform: `translate(${(lastFrom.x - save.state.rook.x) * 100}%,${(lastFrom.y - save.state.rook.y) * 100}%) rotate(-5deg)`,
          },
          { transform: 'translate(0,0) rotate(0)' },
        ],
        { duration: 180, easing: 'cubic-bezier(.16,1,.3,1)' },
      );
    }
    lastFrom = null;
  }
  bind();
  const focus = root.querySelector<HTMLElement>('.dialog .primary');
  focus?.focus({ preventScroll: true });
}
function startWatch(mission: number) {
  save.state = host.dispatch({ type: 'START_WATCH', payload: { mission } }).snapshot.entities;
  selected = mission;
  screen = 'play';
  announcement = '';
  lastFrom = null;
  sound.resume();
  persist();
  render();
}
function act(next: State) {
  const old = save.state;
  const keyboardTile = document.activeElement?.hasAttribute('data-cell');
  if (screen !== 'play' || old.status !== 'play' || next === old) return;
  lastFrom = old.rook;
  save.state = next;
  announcement = `${next.rescued} lights aboard. ${remaining(next)} moves. ${next.health} hull.${next.chain > 1 ? ` Chain ${next.chain}.` : ''}`;
  if (next.rescued > old.rescued) sound.combo(Math.max(1, next.chain));
  else sound.tone(next.health < old.health ? 110 : 220, 0.09, 0.035);
  if (next.status === 'win') {
    save.medals[next.mission] = Math.max(save.medals[next.mission], medal(next));
    save.unlocked = Math.max(save.unlocked, Math.min(missions.length - 1, next.mission + 1));
    sound.tone(660, 0.25, 0.04);
  }
  if (next.status !== 'play') sound.stopMusic();
  persist();
  render();
  if (keyboardTile && next.status === 'play')
    root
      .querySelector<HTMLButtonElement>(`[data-cell="${next.rook.x},${next.rook.y}"]`)
      ?.focus({ preventScroll: true });
}
function clearPreview() {
  root
    .querySelectorAll('.pressed,.preview-target,.route-tile')
    .forEach((el) => el.classList.remove('pressed', 'preview-target', 'route-tile'));
  root.querySelector('#route')?.removeAttribute('d');
  const ghost = root.querySelector<HTMLElement>('.ghost-piece');
  if (ghost) ghost.hidden = true;
  const panel = root.querySelector('#preview');
  if (panel) panel.innerHTML = feedback(save.state);
}
function showPreview(p: Pos | null) {
  clearPreview();
  if (!p) return;
  const s = save.state,
    target = root.querySelector<HTMLElement>(`[data-cell="${p.x},${p.y}"]`);
  target?.classList.add('pressed');
  const plan = preview(s, p);
  if (!plan.legal) {
    if (!same(s.rook, p))
      root.querySelector('#preview')!.innerHTML = '<span>Choose a clear, straight line</span>';
    return;
  }
  target?.classList.add('preview-target');
  for (const cell of plan.path)
    root.querySelector(`[data-cell="${cell.x},${cell.y}"]`)?.classList.add('route-tile');
  const route = root.querySelector('#route')!;
  route.setAttribute(
    'd',
    `M${s.rook.x * 100 + 50} ${s.rook.y * 100 + 50}L${p.x * 100 + 50} ${p.y * 100 + 50}`,
  );
  route.setAttribute('class', plan.danger ? 'risky' : 'safe');
  const ghost = root.querySelector<HTMLElement>('.ghost-piece')!;
  ghost.hidden = false;
  ghost.style.left = `${p.x * 20}%`;
  ghost.style.top = `${(p.y * 100) / 6}%`;
  root.querySelector('#preview')!.innerHTML =
    `${icon(plan.danger ? (s.ward ? 'shield' : 'heart') : plan.pickup ? 'lantern' : plan.win ? 'lighthouse' : 'arrow')}<strong>${plan.danger ? (s.ward ? 'Ward absorbs strike' : 'Storm · −1 hull') : plan.pickup ? `Chain ×${plan.chain} · +${plan.gain}` : plan.win ? 'Bring the lights home' : 'Clear passage'}</strong>${plan.pickup && plan.chain >= 3 && s.chain < 3 ? '<span>+1 move + ward</span>' : ''}`;
}
function positionAt(e: PointerEvent): Pos | null {
  const tile = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-cell]');
  if (!tile) return null;
  const [x, y] = tile.dataset.cell!.split(',').map(Number);
  return { x, y };
}
function bind() {
  root.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) => {
    const a = b.dataset.action!;
    if (b.classList.contains('icon-button'))
      b.setAttribute(
        'aria-label',
        a === 'sound'
          ? save.settings.sfx
            ? 'Mute sound'
            : 'Enable sound'
          : a === 'back'
            ? 'Return'
            : 'Pause',
      );
    b.onclick = () => {
      sound.unlock();
      if (a === 'new-game') startWatch(selected);
      else if (a === 'restart') startWatch(save.state.mission);
      else if (a === 'next') startWatch(Math.min(missions.length - 1, save.state.mission + 1));
      else if (a === 'wait') act(host.dispatch({ type: 'WAIT', payload: {} }).snapshot.entities);
      else if (a === 'pause') {
        screen = 'pause';
        sound.stop();
        persist();
        render();
      } else if (a === 'resume' || a === 'continue') {
        screen = 'play';
        sound.resume();
        render();
      } else if (a === 'chart') {
        screen = 'chart';
        selected = Math.min(
          save.unlocked,
          save.state.mission + Number(save.state.status === 'win'),
        );
        sound.stop();
        render();
      } else if (a === 'settings' || a === 'credits') {
        back = screen;
        screen = a;
        sound.stop();
        render();
      } else if (a === 'back') {
        screen = screen === 'chart' ? 'play' : back;
        render();
      } else if (a === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        persist();
        render();
      }
    };
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mission]').forEach(
    (b) =>
      (b.onclick = () => {
        selected = Number(b.dataset.mission);
        render();
      }),
  );
  root.querySelectorAll<HTMLInputElement>('input').forEach(
    (el) =>
      (el.onchange = () => {
        save.settings[el.dataset.testid as keyof AudioSettings] = el.checked;
        sound.settings = save.settings;
        persist();
        root.className = save.settings.reducedMotion ? 'reduced' : '';
      }),
  );
  const chart = root.querySelector<HTMLElement>('.board');
  if (!chart || screen !== 'play' || save.state.status !== 'play') return;
  chart.onpointerdown = (e) => {
    if (pressed || !e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    const p = positionAt(e);
    if (!p) return;
    pressed = { id: e.pointerId, target: p, source: chart };
    chart.setPointerCapture(e.pointerId);
    showPreview(p);
    sound.tap();
    if (same(p, save.state.rook)) root.querySelector('.rook-piece')?.classList.add('pressed');
  };
  chart.onpointermove = (e) => {
    if (!pressed || pressed.id !== e.pointerId) return;
    pressed.target = positionAt(e);
    showPreview(pressed.target);
  };
  chart.onpointerup = (e) => {
    if (!pressed || pressed.id !== e.pointerId) return;
    const p = positionAt(e);
    pressed = null;
    clearPreview();
    if (p) act(host.dispatch({ type: 'MOVE', payload: { to: p } }).snapshot.entities);
  };
  chart.onpointercancel = chart.onlostpointercapture = () => {
    pressed = null;
    clearPreview();
  };
  chart.querySelectorAll<HTMLButtonElement>('[data-cell]').forEach((tile) => {
    tile.onclick = (e) => {
      if (e.detail !== 0) return;
      sound.unlock();
      save.touched = true;
      const [x, y] = tile.dataset.cell!.split(',').map(Number);
      act(host.dispatch({ type: 'MOVE', payload: { to: { x, y } } }).snapshot.entities);
    };
    tile.onfocus = () => {
      if (!pressed) {
        const [x, y] = tile.dataset.cell!.split(',').map(Number);
        showPreview({ x, y });
      }
    };
    tile.onblur = () => {
      if (!pressed) clearPreview();
    };
  });
}
// Audio starts in the trusted pointer event, before any click handler or animation.
document.addEventListener(
  'pointerdown',
  () => {
    sound.unlock();
    if (screen === 'play' && save.state.status === 'play') sound.start();
    root
      .querySelectorAll('.ghost-gesture,.hint-target')
      .forEach((el) =>
        el.classList.contains('ghost-gesture') ? el.remove() : el.classList.remove('hint-target'),
      );
    if (screen === 'play' && !save.touched) {
      save.touched = true;
      persist();
    }
  },
  { capture: true },
);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (screen === 'play' && save.state.status === 'play') {
      screen = 'pause';
      sound.stop();
      persist();
    } else if (screen === 'pause') {
      screen = 'play';
      sound.resume();
    }
    render();
  }
  if (e.key === 'Tab' && root.querySelector('.dialog')) {
    const controls = [...root.querySelectorAll<HTMLButtonElement>('.dialog button')],
      first = controls[0],
      last = controls.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (screen === 'play' && save.state.status === 'play') screen = 'pause';
    sound.stop();
    persist();
    render();
  }
});
window.addEventListener('pagehide', () => {
  sound.stop();
  persist();
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) {
    screen = 'pause';
    render();
  }
});
window.addEventListener('beforeunload', () => sound.dispose());
registerPWA();
render();
