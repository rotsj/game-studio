import './style.css';
import {
  W,
  H,
  STAGES,
  resolve,
  validChain,
  neighbors,
  objectiveKey,
  type Cell,
  type Kind,
} from './rules';
import { fresh, valid, type Save, type Active } from './session';
import { createEmberChoirHost, crownsFor, turnLimit, verseStatus } from './sim/kernel';
import { readStored, writeStored, registerPWA, defaultAudio } from './platform';

import { Instrument } from './instrument';
import { cacheWindow } from './glass-plate';
import { cellButton, chapter, instructions, symbol, updateGlass } from './window';

const KEY = 'ember-choir-save';
const KERNEL_KEY = 'ember-choir-kernel-v1';
const app = document.querySelector<HTMLDivElement>('#app')!;
const initialSave = readStored<Save>(
  KEY,
  () => ({ ...fresh(), reduced: defaultAudio().reducedMotion }),
  valid,
);
const host = createEmberChoirHost();
(() => {
  try {
    const rawKernel = localStorage.getItem(KERNEL_KEY);
    if (rawKernel) {
      const loaded = host.load(rawKernel);
      if (JSON.stringify(loaded.entities.save) === JSON.stringify(initialSave)) {
        if (loaded.entities.paused) host.dispatch({ type: 'RESUME', payload: {} });
        if (loaded.entities.view !== 'home') {
          host.dispatch({ type: 'SET_VIEW', payload: { view: 'home' } });
        }
        return;
      }
    }
  } catch {
    /* Fall back to hydrating from initialSave. */
  }
  host.dispatch({
    type: 'HYDRATE_SAVE',
    payload: { save: initialSave, view: 'home', paused: false },
  });
})();

const entities = () => host.getState().entities;
const getSave = () => entities().save;
const sound = new Instrument({
  music: getSave().music,
  sfx: getSave().audio,
  reducedMotion: getSave().reduced,
});
let onboardDismissed = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let announcement = '';
let focusedCell = 0;
let installStarted = false;
let installTimer: ReturnType<typeof setTimeout>;
function scheduleInstall(delay: number) {
  if (installStarted) return;
  clearTimeout(installTimer);
  installTimer = setTimeout(() => {
    installStarted = true;
    registerPWA();
  }, delay);
}
let gesture: { id: number; start: number; last: number; moved: boolean } | undefined;
let suppressClick = false;
let selected: number[] = [];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => getSave().reduced || reducedMotion.matches;

const today = () => new Date().toISOString().slice(0, 10);
const persist = () => {
  clearTimeout(saveTimer);
  writeStored(KEY, getSave());
  try {
    localStorage.setItem(KERNEL_KEY, host.save());
  } catch {
    /* Primary save already persisted or noticed by writeStored. */
  }
};
const run = () => getSave().active!;
const stage = () => STAGES[run().stage];

const limit = () => turnLimit(run());

const status = () => verseStatus(run());

const relics = ['chorister', 'spark', 'candle', 'ward'] as const;
const relicText: Record<string, string> = {
  chorister: 'Chains of 4+ break an extra layer of armor or seal.',
  spark: 'Cleared embers relieve additional furnace pressure.',
  candle: 'Adds two turns to every verse.',
  ward: 'Seals begin with one fewer layer.',
};

function begin(mode: Active['mode'], id = 0) {
  host.dispatch({ type: 'START_RUN', payload: { mode, stageId: id, day: today() } });
  onboardDismissed = false;
  announcement = '';
  focusedCell = 0;
  persist();
  render();
}

function findGuideChain(cells: (Cell | null)[], family: Kind): number[] {
  let best: number[] = [];
  let bestScore = -1;
  const dfs = (path: number[]) => {
    if (path.length >= 2) {
      const hitsTarget = path.some((i) => cells[i]?.kind === family);
      const score = (hitsTarget ? 20 : 0) + path.length;
      if (score > bestScore) {
        bestScore = score;
        best = [...path];
      }
      if (path.length >= 4) return;
    }
    const last = path[path.length - 1];
    for (const n of neighbors(last)) {
      if (!cells[n] || path.includes(n)) continue;
      const next = [...path, n];
      if (validChain(cells, next)) dfs(next);
    }
  };
  for (let i = 0; i < cells.length; i++) {
    if (cells[i]) dfs([i]);
    if (bestScore >= 23) break;
  }
  return best.slice(0, 3);
}

function art() {
  return '<img class="rose" src="./glass/rose.webp" alt="" width="384" height="384">';
}
function chainPreviewText(a: Active): string {
  if (a.path.length === 0) return 'Trace adjacent voices of one hue';
  if (a.path.length === 1) return 'Link one more voice';
  const s = stage();
  const hasArmorOrBoss = a.path.some(
    (i) =>
      a.cells[i]?.kind === 'armor' || a.cells[i]?.kind === 'rescue' || a.cells[i]?.kind === 'boss',
  );
  if (hasArmorOrBoss && a.path.length < 3) return 'Target needs 3 voices';
  const sim = resolve(s, a.cells, a.path, a.loadout);
  const key = objectiveKey(s);
  const gained = sim.gain[key];
  if (gained > 0) return `+${gained} ${key.toUpperCase()}`;
  if (a.path.length >= 4) return 'Crescendo · +2 resonance';
  if (a.path.length === 3) return 'Harmony · +1 resonance';
  return 'Ready to sing';
}

function cellCenterPct(idx: number) {
  const col = idx % W;
  const row = Math.floor(idx / W);
  return {
    x: ((col + 0.5) / W) * 100,
    y: ((row + 0.5) / H) * 100,
  };
}

function chainSvg(path: number[]) {
  if (path.length < 2) return '';
  const pts = path
    .map((idx) => {
      const col = idx % W;
      const row = Math.floor(idx / W);
      return `${col * 100 + 50},${row * 100 + 50}`;
    })
    .join(' ');
  return `<svg class="chain-overlay" viewBox="0 0 ${W * 100} ${H * 100}" preserveAspectRatio="none" aria-hidden="true">
    <polyline points="${pts}" fill="none" stroke="#0e0a10" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${pts}" fill="none" stroke="#f7f0e6" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

function ghostHandHtml(guide: number[]) {
  if (guide.length < 2) return '';
  const p0 = cellCenterPct(guide[0]);
  const p1 = cellCenterPct(guide[1]);
  const p2 = cellCenterPct(guide[2] ?? guide[1]);
  const style = `--gx0:${p0.x}%;--gy0:${p0.y}%;--gx1:${p1.x}%;--gy1:${p1.y}%;--gx2:${p2.x}%;--gy2:${p2.y}%;`;
  return `<svg class="ghost-hand" style="${style}" viewBox="0 0 36 36" aria-hidden="true">
    <circle cx="15" cy="11" r="7" fill="none" stroke="#e8c48e" stroke-width="2" opacity="0.7"/>
    <path d="M13 10v13l-3-3a2 2 0 0 0-3 3l7 8h11l2-10a2 2 0 0 0-2-2h-7V10a2.5 2.5 0 0 0-5 0Z" fill="#f7f0e6" stroke="#0e0a10" stroke-width="2" stroke-linejoin="round"/>
  </svg>`;
}

function nearMissReason(a: Active, s: ReturnType<typeof stage>, maxTurns: number): string {
  const key = objectiveKey(s);
  const remaining = Math.max(0, s.goal - a.objectives[key]);
  if (a.objectives.pressure >= 12) return 'Furnace pressure reached 12/12.';
  if (remaining === 1)
    return `Just 1 ${key.replace(/s$/, '')} short at ${maxTurns}/${maxTurns} turns.`;
  return `${remaining} ${key} remaining at ${maxTurns}/${maxTurns} turns.`;
}

const homeBtn = '<button data-a="home">← SANCTUARY</button>';

function card(html: string) {
  gesture = undefined;
  app.innerHTML = `<main class="shell" data-view="${entities().view}">${html}</main>`;
  if (entities().view !== 'play')
    app.querySelector<HTMLElement>('h1,h2')?.setAttribute('tabindex', '-1');
}

function render() {
  const { save, view, result } = entities();
  document.documentElement.dataset.motion = reduced() ? 'reduced' : 'full';
  if (view !== 'play') sound.silence();

  if (view === 'home') {
    return card(
      `<section class="cover">
        <div class="cover-plate">${art()}<p class="eyebrow">THE CINDER CATHEDRAL</p>
        <h1>Ember <i>Choir</i></h1><p class="intro">Trace one hue. Sing a chain.</p></div>
        <div class="cover-book">        <div class="cover-actions">
          <button class="primary ready-accent" data-a="new">ENTER CATHEDRAL</button>
          ${save.active ? `<button data-a="continue">CONTINUE VERSE · ${save.active.mode === 'daily' ? save.active.day : 'VERSE ' + (save.active.stage + 1)}</button>` : ''}
        </div>
        <nav>
          <button data-a="map">72 VERSES</button>
          <button data-a="relics">RELIQUARY</button>
          <button data-a="daily">DAILY REFRAIN</button>
          <button data-a="endless">ENDLESS VIGIL</button>
          <button data-a="stats">CHRONICLE</button>
          <button data-a="settings">SETTINGS</button>
          <button data-a="credits">CREDITS</button>
        </nav>
        <small>${save.stars.length} / 72 verses restored · Vigil best ${save.bestChain}</small></div>
      </section>`,
    );
  }

  if (view === 'map') {
    return card(
      `${homeBtn}<p class="eyebrow">SIX CHAPTERS · 72 VERSES</p><h2>THE HYMNAL</h2>
      <div class="map">${STAGES.map(
        (s) =>
          `<button data-stage="${s.id}" ${s.id > save.unlocked ? 'disabled' : ''}><b>${s.id + 1}</b><small>${s.family}</small><i>${save.bestTurns[s.id] ? save.bestTurns[s.id] + 't' : '—'}</i></button>`,
      ).join('')}</div>`,
    );
  }

  if (view === 'relics') {
    return card(
      `${homeBtn}<p class="eyebrow">THREE SLOTS · RELIC MEDALLIONS</p><h2>RELIQUARY</h2>
      <p>${save.equipped.length}/3 fitted. Unlock new relics at 12, 24, and 36 career victories.</p>
      ${relics
        .map(
          (r, i) => `<article class="relic">
            <h3>${symbol(r)} ${r}</h3>
            <p>${relicText[r]}</p>
            <button data-r="${r}" ${!save.relics.includes(r) ? 'disabled' : ''}>${
              save.equipped.includes(r)
                ? 'UNEQUIP'
                : save.relics.includes(r)
                  ? 'EQUIP'
                  : `RESTORE ${i * 12} VERSES`
            }</button>
          </article>`,
        )
        .join('')}`,
    );
  }

  if (view === 'stats') {
    return card(
      `${homeBtn}<p class="eyebrow">THE CHRONICLE</p><h2>LIGHT REMAINS.</h2>
      <p>${save.wins} victories · ${save.stars.length}/72 verses · best endless vigil ${save.bestChain}</p>
      <p>Daily best (${today()}): ${save.dailyBest[today()] ?? '—'} turns.</p>
      <div class="map">${save.bestTurns
        .map((n, i) => `<span><b>${i + 1}</b><i>${n || '—'}</i></span>`)
        .join('')}</div>`,
    );
  }

  if (view === 'settings') {
    return card(
      `${homeBtn}<p class="eyebrow">CATHEDRAL ACOUSTICS</p><h2>YOUR REFRAIN</h2>
      <div class="settings">${(
        [
          ['audio', 'Sound effects'],
          ['music', 'Organ and choir'],
          ['reduced', 'Reduced motion'],
        ] as const
      )
        .map(
          ([k, n]) =>
            `<button data-t="${k}" aria-pressed="${save[k]}">${n} · ${save[k] ? 'ON' : 'OFF'}</button>`,
        )
        .join('')}</div>
      <p>Progress is saved locally on this device.</p>`,
    );
  }

  if (view === 'credits') {
    return card(
      `${homeBtn}${art()}<h2>EMBER CHOIR</h2>
      <p>Stained Glass &amp; Cinder Cathedral puzzle. Original stained-glass cartoons, engraved mounts and a six-part organ and vowel score.</p>
      <p>Game 26 · Offline PWA · No ads or purchases.</p>`,
    );
  }

  if (view === 'daily-result') {
    return card(
      `${homeBtn}<p class="eyebrow">${result.day} · FOUR VERSES RESTORED</p><h2>DAILY REFRAIN<br>COMPLETE</h2>${art()}
      <p>${result.turns} turns · best ${save.dailyBest[result.day]}.</p>
      <button data-a="daily" class="primary ready-accent">REPEAT TODAY'S REFRAIN</button>`,
    );
  }

  if (view === 'career-result') {
    return card(
      `${homeBtn}<p class="eyebrow">ALL 72 VERSES RESTORED</p><h2>THE CHOIR<br>AWAKENS.</h2>${art()}
      <p>Revisit any verse for 3 crowns, or test your streak in the Endless Vigil.</p>
      <button data-a="map">REVISIT THE HYMNAL</button>
      <button data-a="endless" class="primary ready-accent">ENDLESS VIGIL</button>`,
    );
  }

  openWindow();
}
function openWindow() {
  scheduleInstall(8000);
  selected = [];
  const a = run(),
    s = stage();
  const tracery = new URL(`./glass/tracery-${s.family}.svg`, document.baseURI).href;
  const mode =
    a.mode === 'daily'
      ? `Daily Refrain · ${a.index + 1}/4`
      : a.mode === 'endless'
        ? `Endless Vigil · ${a.chain + 1}`
        : `Verse ${a.stage + 1} of 72`;
  card(`<section class="play">
    <header class="mast"><button class="navigation" data-a="home" aria-label="Sanctuary">‹ <span>Sanctuary</span></button>
      <span class="wordmark">Ember Choir</span><button class="pause" data-a="pause" aria-label="Pause"><i aria-hidden="true"></i></button></header>
    <div class="spread">
      <aside class="folio"><div class="engraving">${art()}</div><p class="eyebrow">${mode}</p>
        <h2 class="verse-title">${s.title}</h2><p class="rubric">${instructions[s.family]}</p>
        <div class="chapter-cut"><span>✦</span></div>
        <div class="voice-key"><p class="eyebrow">Voices</p>${['pink', 'lime', 'gold', 'wild'].map((h, i) => `<span><i class="key-pane ${h}"><i class="voice"></i></i>${['Flame', 'Leaf', 'Bell', 'Wild'][i]}</span>`).join('')}</div>
      </aside>
      <div class="window-column"><div class="mobile-title"><p class="eyebrow">${mode}</p><h2 class="verse-title">${s.title}</h2></div>
        <div class="balance" aria-label="Verse counters"></div>
        <section class="window-frame" style="--tracery:url('${tracery}')"><div class="board-wrap">
          <div class="board" aria-label="Choir board">${a.cells.map(cellButton).join('')}</div>
        </div></section>
        <div class="commit-dock"><button data-a="undo" disabled>↶ <span>Backtrack</span></button>
          <button data-a="commit" disabled><b class="chain-count"></b><span class="chain-preview" role="status"></span></button></div>
      <p class="move-hint">${symbol(s.family)} ${instructions[s.family]}</p></div>
      <aside class="page-notes"><div class="chapel-head">${symbol(s.family)}<p class="eyebrow">East window</p><h2>${chapter[Math.floor(a.stage / 12)]}</h2></div>
        <section class="relics-note"><p class="eyebrow">Fitted relics</p><div class="relic-strip">${relicsHtml(a)}</div></section>
        <section class="guide-note"><p class="eyebrow">How to sing</p><p>Trace matching voices up, down or across. A star joins any hue. Commit two or more voices to sing.</p></section></aside>
    </div></section>`);
  cacheWindow(app.querySelector<HTMLElement>('.board')!, a.cells);
  updateCounters();
  syncPath();
  if (!onboardDismissed && a.stage === 0 && a.turns === 0 && !a.path.length) {
    const guide = findGuideChain(a.cells, s.family);
    guide.forEach((i) => cell(i)?.classList.add('guide-cell'));
    app.querySelector('.board-wrap')!.insertAdjacentHTML('beforeend', ghostHandHtml(guide));
  }
  syncDialog();
}

function relicsHtml(a: Active) {
  return [0, 1, 2]
    .map((i) => {
      const r = a.loadout[i];
      return r
        ? `<span class="relic-slot" title="${r}: ${relicText[r]}">${symbol(r)}<span>${r}<small>${relicText[r]}</small></span></span>`
        : '<span class="empty-slot" aria-label="Open relic slot">◇<span>Open slot</span></span>';
    })
    .join('');
}

function updateCounters() {
  const a = run(),
    s = stage(),
    key = objectiveKey(s);
  const label = {
    seals: 'Seals',
    armor: 'Armor',
    rescued: 'Rescues',
    embers: 'Embers',
    boss: 'Boss hits',
    switches: 'Switches',
    pressure: 'Pressure',
    score: 'Score',
  }[key];
  app.querySelector('.balance')!.innerHTML =
    `<div class="counter">${symbol(s.family)}<span>${label}<b>${a.objectives[key]}<small> / ${s.goal}</small></b></span></div>
    <div class="counter ${limit() - a.turns <= 3 ? 'danger' : ''}">${symbol('turn')}<span>Turns left<b>${Math.max(0, limit() - a.turns)}</b></span></div>
    <div class="counter ${a.objectives.pressure >= 9 ? 'danger' : ''}">${symbol('pressure')}<span>Pressure<b>${a.objectives.pressure}<small> / 12</small></b></span></div>
    <div class="resonance" aria-label="Resonance ${a.resonance ?? 0} of 3"><span>Resonance</span><b>${[0, 1, 2].map((n) => `<i class="${n < (a.resonance ?? 0) ? 'lit' : ''}"></i>`).join('')}</b></div>`;
}

const cell = (i: number) => app.querySelector<HTMLButtonElement>(`[data-cell="${i}"]`);
function syncPath() {
  const a = run(),
    path = a.path,
    wrap = app.querySelector('.board-wrap')!;
  for (const i of new Set([...selected, ...path])) {
    const btn = cell(i)!,
      picked = path.includes(i);
    if (picked !== selected.includes(i)) {
      btn.classList.toggle('picked', picked);
      btn.setAttribute('aria-pressed', String(picked));
    }
    btn.classList.toggle('endpoint', path.at(-1) === i);
  }
  selected = [...path];
  wrap.querySelectorAll('.guide-cell').forEach((btn) => btn.classList.remove('guide-cell'));
  wrap.querySelectorAll('.ghost-hand,.chain-overlay,.endpoint-count').forEach((n) => n.remove());
  wrap.insertAdjacentHTML('beforeend', chainSvg(path));
  if (path.length) {
    const p = cellCenterPct(path.at(-1)!);
    wrap.insertAdjacentHTML(
      'beforeend',
      `<span class="endpoint-count" style="left:${p.x - 30 / W}%;top:${p.y - 31 / H}%">${path.length}</span>`,
    );
  }
  const commit = app.querySelector<HTMLButtonElement>('[data-a=commit]')!;
  commit.disabled = path.length < 2;
  app.querySelector<HTMLButtonElement>('[data-a=undo]')!.disabled = !path.length;
  commit.querySelector('b')!.textContent =
    path.length >= 2
      ? `Commit ${path.length} voices`
      : path.length
        ? '1 voice selected'
        : 'Trace a chain';
  commit.querySelector('span')!.textContent = announcement || chainPreviewText(a);
}

function syncDialog() {
  const { paused, save } = entities(),
    state = status(),
    a = run();
  const dialog = app.querySelector<HTMLElement>('.sheet');
  const show = paused || state !== 'playing';
  for (const n of app.querySelectorAll<HTMLElement>('.mast,.spread')) n.inert = show;
  if (!show) {
    dialog?.remove();
    sound.scene(stage().family);
    return;
  }
  if (paused) {
    app.querySelector('.pressing')?.classList.remove('pressing');
    sound.silence();
  } else sound.scene();
  dialog?.remove();
  const won = state === 'won',
    crowns = crownsFor(a.turns, limit());
  const best = save.bestTurns[a.stage];
  const text = paused
    ? 'Your board, chain and relics are saved.'
    : won
      ? `${a.turns} turns · ${a.mode === 'career' ? 'Best ' + (best ? Math.min(best, a.turns) : a.turns) + ' turns · ' : ''}+${Math.max(0, limit() - a.turns) * 120 + a.objectives.score * 25} points`
      : nearMissReason(a, stage(), limit()) +
        (a.mode === 'endless' ? ' Your next Vigil begins at verse one.' : '');
  app.querySelector('.play')!.insertAdjacentHTML(
    'beforeend',
    `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="inscription">
    <div class="inscription">${art()}<p class="eyebrow">${paused ? 'Verse paused' : won ? 'Harmony restored' : 'The flame fades'}</p>
    <h2 id="inscription">${paused ? 'Hold the note.' : won ? 'The verse rises.' : 'The glass falls silent.'}</h2>
    ${won && !paused ? `<div class="crown-row" aria-label="${crowns} of 3 crowns">${[1, 2, 3].map((i) => symbol('boss', i <= crowns ? 'earned' : 'empty')).join('')}</div>` : ''}
    <p>${text}</p><button class="primary" data-a="${paused ? 'resume' : won ? 'claim' : 'retry'}">${paused ? 'Resume' : won ? 'Claim &amp; continue' : 'Sing again'}</button>
    ${paused || won ? '<button data-a="retry">Restart verse</button>' : ''}<button data-a="home">Sanctuary</button></div></div>`,
  );
  app.querySelector<HTMLButtonElement>('.sheet button')!.focus({ preventScroll: true });
}

function deferSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 180);
}

function choose(i: number, fromDrag = false) {
  if (entities().paused || status() !== 'playing') return;
  onboardDismissed = true;
  const a = run(),
    before = a.path.length;
  const res = host.dispatch({ type: 'CHOOSE_CELL', payload: { index: i, fromDrag } });
  const length = run().path.length;
  if (!res.events.length || (before === length && a.path.at(-1) !== i)) {
    announcement = 'Link adjacent voices of the same hue';
    sound.cue('denied');
    if (!reduced())
      cell(i)?.animate(
        [
          { outline: '2px solid #efc4a5', outlineOffset: '-4px' },
          { outline: '2px solid transparent', outlineOffset: '-4px' },
        ],
        190,
      );
  } else {
    announcement = '';
    if (length < before) sound.backtrack();
    else {
      sound.cue(a.cells[i]!.hue, length);
      focusedCell = i;
    }
    deferSave();
    if (!before && length === 1) scheduleInstall(800);
  }
  syncPath();
}

function commit() {
  const before = run();
  const focusOnCommit = document.activeElement?.getAttribute('data-a') === 'commit';
  const result = host.dispatch({ type: 'COMMIT_CHAIN', payload: {} });
  if (!result.events.length) return;
  const after = run(),
    event = (name: string) => result.events.some((e) => e.type === name);
  const key = objectiveKey(stage()),
    gain = after.objectives[key] - before.objectives[key];
  const pressure = after.objectives.pressure - before.objectives.pressure;
  const damage = before.path.some(
    (i) => before.cells[i]?.hp && (before.cells[i]!.kind === 'seal' || before.path.length >= 3),
  );
  announcement = event('SURGE_TRIGGERED')
    ? 'Surge · +1 turn'
    : gain
      ? `+${gain} ${key}`
      : damage
        ? 'Glass layer broken'
        : `${before.path.length} voices sung`;
  if (pressure) announcement += ` · ${pressure > 0 ? '+' : ''}${pressure} pressure`;
  const board = app.querySelector<HTMLElement>('.board')!;
  updateGlass(board, before, after, reduced());
  cacheWindow(board, after.cells, reduced() ? 0 : 205);
  updateCounters();
  syncPath();
  persist();
  syncDialog();
  sound.cue(
    event('VERSE_WON')
      ? 'cadence'
      : event('VERSE_LOST')
        ? 'loss'
        : event('SURGE_TRIGGERED')
          ? 'surge'
          : after.objectives.rescued > before.objectives.rescued
            ? 'release'
            : damage
              ? 'knock'
              : 'ring',
  );
  if (status() === 'playing' && focusOnCommit) cell(focusedCell)?.focus({ preventScroll: true });
}

function doAction(a: string) {
  sound.unlock();
  switch (a) {
    case 'new':
      return begin('career');
    case 'daily':
    case 'endless':
      return begin(a);
    case 'commit':
      return commit();
    case 'undo':
      host.dispatch({ type: 'UNDO_PATH', payload: {} });
      sound.backtrack();
      announcement = '';
      syncPath();
      deferSave();
      return;
    case 'pause':
    case 'resume':
      host.dispatch({ type: a === 'pause' ? 'PAUSE' : 'RESUME', payload: {} });
      gesture = undefined;
      persist();
      syncDialog();
      if (a === 'resume') cell(focusedCell)?.focus({ preventScroll: true });
      return;
    case 'continue':
      host.dispatch({ type: 'SET_VIEW', payload: { view: 'play' } });
      break;
    case 'claim':
      host.dispatch({ type: 'CLAIM_VERSE', payload: {} });
      announcement = '';
      break;
    case 'retry':
      host.dispatch({ type: 'RETRY_VERSE', payload: { day: today() } });
      announcement = '';
      break;
    case 'home':
      host.dispatch({ type: 'RESUME', payload: {} });
      host.dispatch({ type: 'SET_VIEW', payload: { view: 'home' } });
      break;
    default:
      host.dispatch({ type: 'SET_VIEW', payload: { view: a } });
  }
  persist();
  render();
}

app.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('button');
  if (!b || b.disabled || b.closest('[inert]')) return;
  if (b.dataset.cell !== undefined) {
    if (!e.detail || !suppressClick) {
      sound.unlock();
      choose(Number(b.dataset.cell));
    }
    suppressClick = false;
    return;
  }
  if (b.dataset.a) {
    doAction(b.dataset.a);
    return;
  }
  sound.unlock();
  if (b.dataset.stage !== undefined) {
    begin('career', Number(b.dataset.stage));
    return;
  }
  if (b.dataset.t) {
    const key = b.dataset.t as 'audio' | 'music' | 'reduced';
    host.dispatch({ type: 'TOGGLE_SETTING', payload: { key } });
    sound.settings = {
      music: getSave().music,
      sfx: getSave().audio,
      reducedMotion: getSave().reduced,
    };
  }
  if (b.dataset.r) {
    host.dispatch({ type: 'TOGGLE_RELIC', payload: { relic: b.dataset.r } });
  }
  persist();
  render();
  if (b.dataset.r) {
    const btn = app.querySelector<HTMLButtonElement>(`[data-r="${b.dataset.r}"]`)!;
    sound.cue('clasp');
    btn.focus({ preventScroll: true });
    if (!reduced()) btn.animate([{ filter: 'brightness(1.45)' }, { filter: 'none' }], 90);
  }
  if (b.dataset.t) app.querySelector<HTMLButtonElement>(`[data-t="${b.dataset.t}"]`)?.focus();
});

app.addEventListener('pointerdown', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-cell]');
  if (!b || b.disabled || !e.isPrimary || e.button !== 0 || gesture || b.closest('[inert]')) return;
  sound.unlock();
  const i = Number(b.dataset.cell);
  suppressClick = false;
  gesture = { id: e.pointerId, start: i, last: i, moved: false };
  b.setPointerCapture(e.pointerId);
  b.classList.add('pressing');
});
app.addEventListener('pointermove', (e) => {
  if (!gesture || gesture.id !== e.pointerId) return;
  const b = document
    .elementFromPoint(e.clientX, e.clientY)
    ?.closest<HTMLButtonElement>('[data-cell]');
  if (!b) return;
  const i = Number(b.dataset.cell);
  if (i === gesture.last) return;
  if (!gesture.moved && run().path.at(-1) !== gesture.start) choose(gesture.start, true);
  gesture.moved = true;
  gesture.last = i;
  choose(i, true);
});
function lift(e: PointerEvent) {
  if (!gesture || e.pointerId !== gesture.id) return;
  suppressClick = gesture.moved || e.type === 'pointercancel';
  const start = cell(gesture.start);
  if (e.type === 'pointerup' && !start?.contains(document.elementFromPoint(e.clientX, e.clientY)))
    suppressClick = true;
  start?.classList.remove('pressing');
  gesture = undefined;
  if (suppressClick) persist();
}
app.addEventListener('pointerup', lift);
app.addEventListener('pointercancel', lift);
app.addEventListener('lostpointercapture', lift);
app.addEventListener('focusin', (e) => {
  const i = (e.target as HTMLElement).dataset.cell;
  if (i !== undefined) focusedCell = Number(i);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && entities().view === 'play') {
    gesture = undefined;
    host.dispatch({ type: 'PAUSE', payload: {} });
    persist();
    syncDialog();
  }
});
reducedMotion.addEventListener('change', () => {
  document.documentElement.dataset.motion = reduced() ? 'reduced' : 'full';
});
addEventListener('pagehide', () => {
  persist();
  sound.silence();
});
Object.assign(window, {
  __choir: {
    state: () => {
      const e = entities();
      return structuredClone({
        view: e.view,
        paused: e.paused,
        save: e.save,
        status: e.view === 'play' ? status() : null,
      });
    },
  },
});
render();
requestAnimationFrame(() => requestAnimationFrame(() => scheduleInstall(8000)));
