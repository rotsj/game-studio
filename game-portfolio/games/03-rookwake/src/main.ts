import {
  createRookwakeHost,
  medal,
  same,
  missions,
  missionFor,
  legal,
  move,
  threats,
  preview,
  type State,
  type Pos,
} from './rules';
import { readStored, writeStored, Sound, registerPWA, type AudioSettings } from './platform';
import { blank, validSave, migrateSave } from './save';
import { icon, coast } from './art';
import './style.css';

const save = readStored('rookwake-save', blank, validSave, migrateSave);
const host = createRookwakeHost(save.state);
const sound = new Sound(save.settings);
const root = document.querySelector<HTMLDivElement>('#app')!;
type Screen = 'play' | 'chart' | 'pause' | 'settings' | 'credits';
let screen: Screen = 'play',
  back: Screen = 'pause';
let selected = save.state.mission;
let pressed: { id: number; target: Pos | null; source: HTMLElement } | null = null;
let lastFrom: Pos | null = null;
let headingDegrees = 0;
const bearing = (from: Pos, to: Pos) => (Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI;
let announcement = '';
let eventImprint = '';
let medalImproved = false;
let watchUnlocked = false;
const reduced = () =>
  save.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
const chartRef = (p: Pos) => String.fromCharCode(65 + p.x) + (6 - p.y);
const weatherName = (s: State) =>
  ({ calm: 'Calm waters', 'rolling-squall': 'Rolling squall', crosswind: 'Crosswind' })[
    missionFor(s.mission).modifier
  ];
function forecast(s: State) {
  const cells = threats(s),
    mod = missionFor(s.mission).modifier;
  if (!cells.length) return 'No strike';
  if (mod === 'calm') return `Strike at ${chartRef(cells[0])}`;
  if (mod === 'rolling-squall') {
    const gap = [0, 1, 2, 3, 4].find((x) => cells.every((p) => p.x !== x))!;
    return `Row ${6 - cells[0].y} · ${chartRef({ x: gap, y: cells[0].y })} clear`;
  }
  const row = cells.find((p) => p.x !== cells[0].x)!;
  return `File ${chartRef(cells[0])[0]} · row ${6 - row.y}`;
}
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
  `<header><button class="brand" data-action="chart" aria-label="Open voyage chart">${icon('flag')}<span>ROOKWAKE</span></button><span class="edition">${label}</span>${button(action, icon(action === 'pause' ? 'pause' : 'close'), 'icon-button')}</header>`;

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
      const returned = !lamp && m.lanterns.some((light) => same(light, p));
      const subject = rook
        ? 'rook'
        : wall
          ? 'rocks'
          : lamp
            ? 'lantern'
            : exit
              ? s.lanterns.length
                ? 'lighthouse, closed'
                : 'lighthouse, open'
              : returned
                ? 'collected lantern'
                : 'water';
      const name = `${chartRef(p)}, ${subject}${rook && s.ward ? ', ward protected' : ''}${hit ? ', storm strike' : ''}${valid ? ', reachable' : !rook && !wall ? ', not reachable' : ''}`;
      const label = lamp ? 'LIGHT' : exit ? (s.lanterns.length ? 'PORT' : 'OPEN') : '';
      tiles += `<button type="button" class="tile ${(x + y) % 2 ? 'alt' : ''} ${wall ? 'rock' : ''} ${valid ? 'valid' : ''} ${hit ? 'danger' : ''} ${lamp ? 'has-lantern' : ''} ${exit ? 'dock' : ''} ${hint ? 'hint-target' : ''}" data-cell="${x},${y}" aria-label="${name}" ${wall ? 'tabindex="-1"' : ''}>
        ${wall ? icon('rock') : exit ? icon('lighthouse') : lamp ? icon('lantern', 'lantern') : ''}
        ${returned && !rook ? '<span class="recovered" aria-hidden="true">✓</span>' : ''}
        ${valid ? '<span class="valid-mark" aria-hidden="true"></span>' : ''}
        ${hit ? `<span class="strike-mark">${icon('storm')}</span>` : ''}
        ${label && !rook ? `<span class="tile-label">${label}</span>` : ''}
        ${exit && !s.lanterns.length ? '<span class="dock-ring"></span>' : ''}
      </button>`;
    }
  return `<section class="chart-surround" data-coast="${Math.floor(s.mission / 3)}" aria-label="Watch ${s.mission + 1} chart">
    <div class="chart-caption"><span>${icon('bearing')} ${m.district}</span><b>CHART &nbsp; ${pad(s.mission + 1)} / 18</b></div>
    <div class="chart-coordinates" aria-hidden="true">${'ABCDE'
      .split('')
      .map((l) => `<span>${l}</span>`)
      .join('')}</div>
    <div class="chart-rows" aria-hidden="true">${[6, 5, 4, 3, 2, 1].map((n) => `<span>${n}</span>`).join('')}</div>
    <div class="board" data-testid="game-board" aria-label="Coastal rescue chart"><div class="tiles">${tiles}</div>
    <svg class="route-layer" hidden viewBox="0 0 500 600" aria-hidden="true"><defs><mask id="route-mask"><path id="route-reveal" fill="none" stroke="white" stroke-width="26" pathLength="1"/></mask></defs><path id="route" mask="url(#route-mask)"/></svg>
    <div class="rook-piece ${s.ward ? 'warded' : ''}" style="--bearing:${headingDegrees}deg;left:${s.rook.x * 20}%;top:${(s.rook.y * 100) / 6}%"><span class="bearings"></span>${icon('rook')}${s.ward ? `<span class="ward-badge">${icon('shield')}</span>` : ''}</div>
    <div class="ghost-piece" hidden>${icon('rook')}</div><output class="destination-tag" aria-hidden="true" hidden></output>
    ${guide && s.mission === 0 ? '<div class="ghost-gesture" aria-hidden="true"></div>' : ''}
    </div><div class="chart-edge"><span><i class="legend-diamond"></i> Reachable</span><span>${icon('storm')} Strike</span><span class="scale-rule" aria-hidden="true"></span></div></section>`;
}
function playMarkup() {
  const s = save.state,
    m = missionFor(s.mission);
  return `<main class="shell play ${s.health === 1 ? 'last-hull' : ''}">
  ${heading(`WATCH ${pad(s.mission + 1)} / 18`)}
  <section class="watch-title play-heading"><img class="seascape" src="${coast(s.mission)}" alt=""><div><p class="eyebrow">${weatherName(s)} <span> / </span> ${forecast(s)}</p><h1>${m.name}</h1></div></section>
  <div class="status-bar"><div class="objective"><span class="stat-label">Lights aboard</span><b>${s.rescued}<small> / ${m.lanterns.length}</small></b></div>
  <div class="hull" aria-label="${s.health} hull remaining"><span class="stat-label">${s.health === 1 ? 'Last hull' : 'Hull'}</span><div class="pips">${pip(s.health, 3, 'heart')}</div></div>
  <div class="tide"><span class="stat-label">Tide</span><b>${pad(s.turn + 1)}</b></div><div class="moves ${remaining(s) <= 2 ? 'urgent' : ''}"><span class="stat-label">Moves</span><b data-testid="moves">${remaining(s)}</b></div></div>
  ${board(s)}
  <section class="ledger"><div class="wake-meter" data-testid="combo"><div><span class="eyebrow">Lantern chain</span><div class="chain-pips">${[1, 2, 3].map((n) => `<b class="${s.chain >= n ? 'lit' : ''}">×${n}</b>`).join('<i></i>')}</div></div>
  <div class="chain-prize ${s.ward ? 'active' : ''}" aria-label="${s.ward ? 'Ward lit. Protected from one strike.' : 'Three consecutive lights earn a ward and one move.'}">${icon('shield')}<span>${s.ward ? 'Ward lit' : s.chain === 3 ? 'Chain held' : 'Ward at ×3'}</span></div><div class="score"><span class="stat-label">Points</span><b>${s.score}</b></div></div>
  <div class="order-heading"><span class="eyebrow">Sailing orders</span>${icon('bearing')}</div>
  <div class="preview-line" id="preview" role="status" aria-live="polite">${feedback(s)}</div>
  <footer class="play-controls">${button('wait', `${icon('wait')} Wait`, 'quiet-button')}${button('chart', `${icon('chart')} Voyage`, 'quiet-button')}${button('sound', icon(save.settings.sfx ? 'sound' : 'muted'), 'icon-button')}</footer>
  <div class="voyage-progress" aria-label="Watch ${s.mission + 1} of 18">${missions.map((_, i) => `<i class="${i < s.mission ? 'done' : i === s.mission ? 'current' : ''}"></i>`).join('')}</div></section>
  <span class="sr-only" role="status">${announcement}</span></main>`;
}
function feedback(s: State) {
  if (eventImprint) return eventImprint;
  if (s.status === 'loss') return s.health === 0 ? 'Hull lost.' : 'Out of moves.';
  if (!s.lanterns.length)
    return `${icon('lighthouse')} <strong>Lighthouse open</strong><span>Dock at ${chartRef(missionFor(s.mission).exit)}</span>`;
  if (s.lastEvent === 'hit')
    return `${icon('storm')} <strong>Storm strike</strong><span>−1 hull</span>`;
  if (s.chain > 0)
    return `${icon('lantern')} <strong>Chain ×${s.chain}</strong><span>+${s.lastGain} points</span>`;
  if (s.mission === 0 && s.turn === 0)
    return `${icon('lantern')} <strong>Hold C3</strong><span>Release to collect the light</span>`;
  return `${icon('bearing')} <strong>${s.lanterns.length} lights to collect</strong><span>Hold to plot a route</span>`;
}
function chartMarkup() {
  const s = save.state,
    m = missionFor(selected);
  return `<main class="shell cover">${heading('A COASTAL RESCUE', 'back')}<div class="cover-title"><p class="eyebrow">THE LONG WAY HOME</p><h1>Rook<span>wake.</span></h1><p>A little light against the tide.</p></div><div class="hero"><img class="seascape" src="${coast(selected)}" alt="The lighthouse at ${m.district}"></div>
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
  return `<p class="eyebrow">${win ? (final ? 'THE COAST IS ALIGHT' : 'WATCH COMPLETE') : 'THE TIDE WON'}</p><div class="result-emblem"><img src="${coast(s.mission)}" class="seascape" alt=""></div><h2>${win ? (final ? 'A light in<br>every harbour.' : 'Home before<br>the tide.') : 'So close<br>to shore.'}</h2><div class="result-stars">${win ? [1, 2, 3].map((n) => `<span class="${medal(s) >= n ? 'earned' : ''}">${icon('star')}</span>`).join('') : ''}</div>
  <p class="result-detail">${win ? `${s.score} points · ${s.bestChain} best chain` : s.lanterns.length === 0 ? `All lights aboard · ${s.health <= 0 ? 'hull lost' : 'out of moves'}` : `${s.lanterns.length} ${s.lanterns.length === 1 ? 'light' : 'lights'} from home · ${s.health <= 0 ? 'hull lost' : 'out of moves'}`}</p>
  ${win ? `<div class="bonus-receipt"><span>${remaining(s)} spare moves</span><b>+${remaining(s) * 50} pts included</b></div><p class="settlement">${medalImproved ? '<b class="stamp">Personal best</b>' : 'Watch logged'}${watchUnlocked ? ' · Next watch unlocked' : ''}</p>` : ''}
  ${win && !final ? button('next', `Next watch ${icon('arrow')}`, 'primary') : ''}${button('restart', win ? 'Sail this watch again' : `Retry watch ${pad(s.mission + 1)} ${icon('arrow')}`, win ? 'secondary' : 'primary')}${button('chart', win && final ? 'Explore your voyage' : 'Voyage chart', 'text-button')}`;
}
let playFocus = '';
function controlSelector(el: Element | null) {
  if (!(el instanceof HTMLElement)) return '';
  for (const key of ['cell', 'action', 'mission']) {
    if (el.dataset[key]) return `[data-${key}="${CSS.escape(el.dataset[key])}"]`;
  }
  return '';
}
root.addEventListener('focusin', (event) => {
  if (screen === 'play' && save.state.status === 'play')
    playFocus = controlSelector(event.target as Element);
});
// Keep captures, focus, decoded art and chart registration on the same DOM nodes
// as long as this watch is open. Only the authoritative tile marks change.
function updateTurn() {
  clearPreview();
  const next = document.createElement('template');
  next.innerHTML = playMarkup();
  const scene = root.querySelector('main')!;
  root.querySelector('.veil')?.remove();
  scene.removeAttribute('inert');
  scene.removeAttribute('aria-hidden');
  scene.className = next.content.querySelector('main')!.className;
  for (const selector of [
    '.watch-title .eyebrow',
    '.status-bar',
    '.wake-meter',
    '#preview',
    '.sr-only',
  ]) {
    const current = scene.querySelector(selector)!,
      replacement = next.content.querySelector(selector)!;
    if (current.innerHTML !== replacement.innerHTML)
      current.replaceChildren(...replacement.childNodes);
  }
  const tiles = scene.querySelectorAll<HTMLButtonElement>('.tile');
  next.content.querySelectorAll<HTMLButtonElement>('.tile').forEach((updated, i) => {
    const tile = tiles[i];
    if (tile.className !== updated.className) tile.className = updated.className;
    if (tile.ariaLabel !== updated.ariaLabel) tile.ariaLabel = updated.ariaLabel;
    if (tile.innerHTML !== updated.innerHTML) tile.replaceChildren(...updated.childNodes);
  });
  const piece = scene.querySelector<HTMLElement>('.rook-piece')!;
  const updatedPiece = next.content.querySelector<HTMLElement>('.rook-piece')!;
  piece.getAnimations().forEach((a) => a.cancel());
  scene.querySelectorAll('.imprint,.ghost-gesture').forEach((el) => el.remove());
  piece.className = updatedPiece.className;
  piece.style.cssText = updatedPiece.style.cssText;
  if (piece.innerHTML !== updatedPiece.innerHTML) piece.replaceChildren(...updatedPiece.childNodes);
}
function render(turn = false) {
  const previous = controlSelector(document.activeElement);
  const wasDialog = !!root.querySelector('.dialog');
  root.className = save.settings.reducedMotion ? 'reduced' : '';
  pressed = null;
  if (screen === 'chart') root.innerHTML = chartMarkup();
  else if (screen === 'settings' || screen === 'credits') {
    root.innerHTML = `<main class="shell sheet">${heading(screen === 'settings' ? 'FIELD SETTINGS' : 'THE MAKERS', 'back')}<div class="sheet-emblem">${icon('lighthouse')}</div><h1>${screen === 'settings' ? 'Quiet waters.' : 'Made for<br>small moments.'}</h1>${screen === 'settings' ? `<label>Harbour music &amp; weather<input data-testid="music" type="checkbox" ${save.settings.music ? 'checked' : ''}></label><label>Bells &amp; effects<input data-testid="sfx" type="checkbox" ${save.settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input data-testid="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}></label>` : '<p>Rookwake · Small Worlds</p><p>Original coastal artwork, handcrafted rescue charts and synthesized lantern bells. Built with TypeScript and SVG.</p><p>Your voyage stays on this device. Play offline after the first visit.</p>'}${button('back', 'Return', 'primary')}</main>`;
  } else {
    if (turn) updateTurn();
    else root.innerHTML = playMarkup();
    if (screen === 'pause')
      overlay(
        `<p class="eyebrow">SHELTER FROM THE STORM</p><h2>The coast<br>can wait.</h2>${button('resume', 'Resume rescue', 'primary')}${button('restart', 'Restart watch')}${button('settings', 'Field settings')}${button('chart', 'Voyage chart', 'text-button')}`,
      );
    else if (save.state.status !== 'play')
      overlay(resultMarkup(save.state), `result ${save.state.status}`);
    if (
      lastFrom &&
      !same(lastFrom, save.state.rook) &&
      !reduced() &&
      save.state.status === 'play'
    ) {
      const rook = root.querySelector<HTMLElement>('.rook-piece')!;
      rook.animate(
        [
          {
            transform: `translate(${(lastFrom.x - save.state.rook.x) * 100}%,${(lastFrom.y - save.state.rook.y) * 100}%)`,
          },
          { transform: 'translate(0,0)' },
        ],
        {
          duration:
            110 *
            (Math.abs(lastFrom.x - save.state.rook.x) + Math.abs(lastFrom.y - save.state.rook.y)),
          easing: 'cubic-bezier(.25,.55,.35,1)',
        },
      );
    }
    lastFrom = null;
  }
  bind();
  const returnTo = wasDialog && screen === 'play' ? playFocus : previous;
  const focus =
    root.querySelector<HTMLElement>('.dialog .primary') ??
    (returnTo ? root.querySelector<HTMLElement>(returnTo) : null);
  focus?.focus({ preventScroll: true });
}
function startWatch(mission: number) {
  const sameChart = save.state.mission === mission && !!root.querySelector('main.play');
  save.state = host.dispatch({ type: 'START_WATCH', payload: { mission } }).snapshot.entities;
  eventImprint = '';
  headingDegrees = 0;
  medalImproved = watchUnlocked = false;
  selected = mission;
  screen = 'play';
  announcement = '';
  lastFrom = null;
  sound.setSea(missionFor(mission).modifier, false);
  sound.resume();
  persist();
  render(sameChart);
}
function act(next: State) {
  const old = save.state;
  const keyboardTile = document.activeElement?.hasAttribute('data-cell');
  if (screen !== 'play' || old.status !== 'play' || next.turn === old.turn) return;
  lastFrom = old.rook;
  save.state = next;
  announcement = `${next.rescued} lights aboard. ${remaining(next)} moves. ${next.health} hull.${next.chain > 1 ? ` Chain ${next.chain}.` : ''}`;
  const sailed = !same(old.rook, next.rook);
  if (sailed) headingDegrees = bearing(old.rook, next.rook);
  const absorbed = old.ward > 0 && threats(old).some((p) => same(p, next.rook));
  const hurt = next.health < old.health,
    earned = next.bonusTurns > old.bonusTurns;
  const pickup = next.rescued > old.rescued;
  const variant = 1 + (old.turn % 3);
  const entry: string[] = [];
  if (absorbed) entry.push('Ward absorbed strike');
  if (hurt) entry.push('−1 hull');
  if (pickup) entry.push(`Chain ×${next.chain} · +${next.chain * 100}`);
  if (earned) entry.push('Ward lit · +1 move');
  if (!next.lanterns.length && next.status === 'play')
    entry.push(`Port open · ${chartRef(missionFor(next.mission).exit)}`);
  if (!entry.length)
    entry.push(
      sailed ? `Made ${chartRef(next.rook)}` : 'Held position',
      `Tide ${pad(next.turn + 1)}`,
    );
  eventImprint = `${icon(hurt ? 'storm' : absorbed || earned ? 'shield' : pickup ? 'lantern' : sailed ? 'bearing' : 'wait')}<strong>${entry[0]}</strong><span>${entry.slice(1).join(' · ')}</span>`;
  announcement += ' ' + entry.join('. ');
  sound.cue(sailed ? `oar-${variant}` : 'wait', sailed ? 175 : 147, 0.7);
  sound.cue('tide', 220, 0.36, 0.12);
  if (pickup) sound.combo(next.chain);
  if (hurt) sound.cue(`strike-${variant}`, 110);
  if (absorbed) sound.cue('ward-spent', 294);
  if (earned) sound.cue('ward-earned', 392, 0.78, 0.08);
  sound.setSea(missionFor(next.mission).modifier, next.health === 1 && next.status === 'play');
  if (next.status === 'win') {
    medalImproved = medal(next) > save.medals[next.mission];
    watchUnlocked = next.mission === save.unlocked && next.mission < missions.length - 1;
    save.medals[next.mission] = Math.max(save.medals[next.mission], medal(next));
    save.unlocked = Math.max(save.unlocked, Math.min(missions.length - 1, next.mission + 1));
    sound.cue('arrival', 440);
    sound.cue('watch-clear', 330, 0.75, 0.2);
    if (medalImproved) sound.cue('medal', 659, 0.6, 0.48);
    if (watchUnlocked) sound.cue('unlock', 392, 0.66, 0.68);
  } else if (next.status === 'loss') sound.cue('hull-loss', 98, 0.83);
  if (next.status !== 'play') sound.stopMusic();
  persist();
  render(true);
  if (!reduced() && next.status === 'play') {
    const boardEl = root.querySelector<HTMLElement>('.board')!;
    const imprint = (kind: string, pos: Pos, ms: number) => {
      const el = document.createElement('span');
      el.className = 'imprint ' + kind;
      el.setAttribute('aria-hidden', 'true');
      el.style.left = `${pos.x * 20}%`;
      el.style.top = `${(pos.y * 100) / 6}%`;
      boardEl.append(el);
      setTimeout(() => el.remove(), ms);
    };
    if (sailed) {
      const piece = boardEl.querySelector('.rook-piece')!;
      piece.classList.add('sailing');
      setTimeout(
        () => piece.classList.remove('sailing'),
        110 * (Math.abs(old.rook.x - next.rook.x) + Math.abs(old.rook.y - next.rook.y)),
      );
      imprint('stroke', old.rook, 180);
    }
    if (pickup) imprint('pickup', next.rook, 220);
    if (hurt) imprint('impact', next.rook, 180);
    if (earned || absorbed) imprint(earned ? 'earn' : 'absorb', next.rook, 160);
    for (const cell of threats(next)) imprint('stroke', cell, 180);
  }
  if (keyboardTile && next.status === 'play')
    root
      .querySelector<HTMLButtonElement>(`[data-cell="${next.rook.x},${next.rook.y}"]`)
      ?.focus({ preventScroll: true });
}
function commitMove(to: Pos) {
  const prior = save.state;
  const next = host.dispatch({ type: 'MOVE', payload: { to } }).snapshot.entities;
  if (next.turn === prior.turn && !same(to, prior.rook)) {
    const panel = root.querySelector('#preview');
    if (panel)
      panel.innerHTML =
        '<strong>No passage</strong><span>Sail up to 4 clear squares in a line</span>';
    sound.cue('wait', 124, 0.4);
    return;
  }
  act(next);
}
function clearPreview() {
  root
    .querySelectorAll('.pressed,.preview-target,.route-tile')
    .forEach((el) => el.classList.remove('pressed', 'preview-target', 'route-tile'));
  root.querySelector('#route')?.removeAttribute('d');
  root.querySelector('.route-layer')?.setAttribute('hidden', '');
  const tag = root.querySelector<HTMLOutputElement>('.destination-tag');
  if (tag) tag.hidden = true;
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
      root.querySelector('#preview')!.innerHTML =
        '<strong>No passage</strong><span>Sail up to 4 clear squares in a line</span>';
    return;
  }
  target?.classList.add('preview-target');
  for (const cell of plan.path)
    root.querySelector(`[data-cell="${cell.x},${cell.y}"]`)?.classList.add('route-tile');
  const route = root.querySelector('#route')!;
  route.parentElement?.removeAttribute('hidden');
  const reveal = root.querySelector<SVGPathElement>('#route-reveal')!;
  const tag = root.querySelector<HTMLOutputElement>('.destination-tag')!;
  tag.hidden = false;
  tag.style.left = `${(p.x + 0.5) * 20}%`;
  tag.style.top = `${((p.y + (p.y === 5 ? 0.03 : 0.97)) * 100) / 6}%`;
  tag.classList.toggle('left-edge', p.x === 0);
  tag.classList.toggle('right-edge', p.x === 4);
  tag.textContent = `${chartRef(p)} · ${plan.path.length} sq${plan.danger ? ' · Strike' : plan.pickup ? ' · Light' : ''}`;
  route.setAttribute(
    'd',
    `M${s.rook.x * 100 + 50} ${s.rook.y * 100 + 50}L${p.x * 100 + 50} ${p.y * 100 + 50}`,
  );
  reveal.setAttribute('d', route.getAttribute('d')!);
  reveal.getAnimations().forEach((a) => a.cancel());
  if (!reduced())
    reveal.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      duration: 80 * plan.path.length,
      fill: 'forwards',
    });
  route.setAttribute('class', plan.danger ? 'risky' : 'safe');
  const ghost = root.querySelector<HTMLElement>('.ghost-piece')!;
  ghost.hidden = false;
  ghost.style.setProperty('--bearing', bearing(s.rook, p) + 'deg');
  ghost.style.left = `${p.x * 20}%`;
  ghost.style.top = `${(p.y * 100) / 6}%`;
  const primary = plan.danger
    ? s.ward
      ? 'Ward absorbs strike'
      : 'Storm · −1 hull'
    : plan.pickup
      ? `Chain ×${plan.chain} · +${plan.gain}`
      : plan.win
        ? 'Bring the lights home'
        : 'Clear passage';
  const detail = [`${plan.path.length} sq`];
  const projected = move(s, p);
  if (projected.status === 'loss')
    detail.push(projected.health === 0 ? 'Hull lost' : 'Out of moves');
  if (plan.danger && plan.pickup) detail.push(`Chain ×${plan.chain} · +${plan.gain}`);
  if (plan.pickup && plan.chain === 3 && s.chain < 3) detail.push('+1 move + ward');
  root.querySelector('#preview')!.innerHTML =
    `${icon(plan.danger ? (s.ward ? 'shield' : 'storm') : plan.pickup ? 'lantern' : plan.win ? 'lighthouse' : 'bearing')}<strong>${primary}</strong><span>${detail.join(' · ')}</span>`;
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
        if (screen === 'play' && save.state.status === 'play') sound.resume();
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
    const at = positionAt(e);
    if (at && pressed.target && same(at, pressed.target)) return;
    pressed.target = at;
    showPreview(at);
  };
  chart.onpointerup = (e) => {
    if (!pressed || pressed.id !== e.pointerId) return;
    const p = positionAt(e);
    pressed = null;
    clearPreview();
    if (p) commitMove(p);
  };
  chart.onpointercancel = chart.onlostpointercapture = (e) => {
    if (!pressed || pressed.id !== e.pointerId) return;
    pressed = null;
    clearPreview();
  };
  chart.querySelectorAll<HTMLButtonElement>('[data-cell]').forEach((tile) => {
    tile.onclick = (e) => {
      if (e.detail !== 0) return;
      sound.unlock();
      sound.start();
      save.touched = true;
      const [x, y] = tile.dataset.cell!.split(',').map(Number);
      commitMove({ x, y });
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
sound.setSea(missionFor(save.state.mission).modifier, save.state.health === 1);
registerPWA();
render();
