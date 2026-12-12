import './style.css';
import { defaultAudio, readStored, registerPWA, writeStored, type AudioSettings } from './platform';
import {
  BIOMES,
  visible,
  ITEM_DEFS,
  TALENT_EFFECTS,
  classInfo,
  planAction,
  planStep,
  tileAt,
  validRun,
  type ClassId,
  type Pos,
  type Run,
} from './rules';
import { createAshenHost, type AshenAction } from './sim/kernel';
import {
  classes,
  inspectTile,
  intentLabel,
  paintLens,
  paintDungeon,
  prepareFigures,
  realms,
} from './dungeon-view';
import { FieldAudio } from './field-audio';

type Save = {
  version: 2;
  run?: Run;
  kernelCheckpoint?: string;
  settings: AudioSettings;
  seen: boolean;
  recorded: boolean;
  wins: number;
  deaths: number;
  best: number;
  classes: string[];
};

const key = 'ashen-expedition-save';
const valid = (v: unknown): v is Save => {
  const s = v as Save;
  return (
    !!s &&
    s.version === 2 &&
    (!s.run || validRun(s.run)) &&
    (!s.kernelCheckpoint || typeof s.kernelCheckpoint === 'string') &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    ) &&
    typeof s.seen === 'boolean' &&
    typeof s.recorded === 'boolean' &&
    ['wins', 'deaths', 'best'].every(
      (k) => Number.isInteger(s[k as keyof Save]) && Number(s[k as keyof Save]) >= 0,
    ) &&
    Array.isArray(s.classes) &&
    s.classes.every((x) => ['vanguard', 'cinder', 'warden', 'seeker'].includes(x))
  );
};

const fresh = (): Save => ({
  version: 2,
  settings: defaultAudio(),
  seen: false,
  recorded: false,
  wins: 0,
  deaths: 0,
  best: 1,
  classes: [],
});

let save = readStored(key, fresh, valid);
const host = createAshenHost();
if (save.kernelCheckpoint) {
  try {
    const restored = host.load(save.kernelCheckpoint);
    save.run = restored.entities.run;
  } catch {
    if (save.run) {
      host.boot(save.run.seed);
      const hydrated = host.dispatch({ type: 'HYDRATE_RUN', payload: { run: save.run } });
      save.run = hydrated.snapshot.entities.run;
      save.kernelCheckpoint = host.save();
    }
  }
} else if (save.run) {
  host.boot(save.run.seed);
  const hydrated = host.dispatch({ type: 'HYDRATE_RUN', payload: { run: save.run } });
  save.run = hydrated.snapshot.entities.run;
  save.kernelCheckpoint = host.save();
}
const sound = new FieldAudio(save.settings);
const app = document.getElementById('app')!;

let screen = 'menu';
let back = 'menu';
let seedText = '';
let oath: 'standard' | 'famine' | 'blackout' = 'standard';
let lastClass: ClassId = 'vanguard';
let previewPos: Pos | null = null;
let animation = 0;
let from: Run | undefined;
let resolvedAt = 0;
let lockUntil = 0;
let identified = '';
const mark = (id: string) =>
  `<svg class="mark" aria-hidden="true" viewBox="0 0 32 32"><use href="./folio/marks.svg#${id}"/></svg>`;
const itemMark = (index: number) =>
  `<i class="item-mark" aria-hidden="true" style="background-position:${((index % 8) / 7) * 100}% ${(Math.floor(index / 8) / 6) * 100}%"></i>`;
const roman = (n: number) => ['I', 'II', 'III', 'IV', 'V'][n];

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

const button = (text: string, action: string, more = '') =>
  `<button data-action="${action}" ${more}>${text}</button>`;

const persist = () => writeStored(key, save);

function getFirstMoveHint(r: Run): Pos | null {
  if (r.turns > 0) return null;
  const step = planStep(r);
  const delta: Record<string, Pos> = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };
  const d = delta[step];
  if (d) {
    const target = { x: r.player.x + d.x, y: r.player.y + d.y };
    if (tileAt(r, target) !== 'wall') return target;
  }
  for (const dir of Object.values(delta)) {
    const p = { x: r.player.x + dir.x, y: r.player.y + dir.y };
    if (p.x >= 0 && p.x < r.width && p.y >= 0 && p.y < r.height && tileAt(r, p) !== 'wall') {
      return p;
    }
  }
  return null;
}

function drawBoard() {
  cancelAnimationFrame(animation);
  const r = save.run,
    canvas = app.querySelector<HTMLCanvasElement>('canvas.dungeon');
  if (!r || !canvas || !['bag', 'game'].includes(screen) || r.status !== 'active') return;
  const elapsed = from ? performance.now() - resolvedAt : 1000;
  if (elapsed >= 450) app.querySelector('.tableau')?.remove();
  paintDungeon(canvas, r, {
    previous: from,
    elapsed,
    reduced: save.settings.reducedMotion,
    contrast: !!save.settings.highContrast,
    preview: previewPos,
    hint: getFirstMoveHint(r),
  });
  const lens = app.querySelector<HTMLCanvasElement>('canvas.lens');
  const at = previewPos ?? r.player;
  if (lens) paintLens(lens, r, at);
  const label = app.querySelector('[data-focus-label]');
  const compact = app.querySelector('[data-compact-intent]');
  const compactLabel = previewPos
    ? inspectTile(r, at)
    : (compact?.getAttribute('data-default') ?? '');
  if (compact && compact.textContent !== compactLabel) compact.textContent = compactLabel;
  const name = previewPos ? inspectTile(r, at) : r.player.classId;
  if (label && label.textContent !== name) label.textContent = name;
  if (from && elapsed < (save.settings.reducedMotion ? 450 : 560))
    animation = requestAnimationFrame(drawBoard);
}
window.addEventListener('ashen-art', drawBoard);

function go(to: string) {
  screen = to;
  if (to === 'classes') prepareFigures();
  previewPos = null;
  cancelAnimationFrame(animation);
  from = undefined;
  if ((to === 'game' || to === 'bag') && save.run) {
    sound.unlock();
    sound.room(save.run);
  } else sound.stop();
  render();
  window.scrollTo(0, 0);
}

function playFeedback(old: Run, r: Run, action: AshenAction) {
  sound.unlock();
  sound.room(r);
  const biome = BIOMES.indexOf(r.biome);
  const place = old.floor === r.floor ? tileAt(old, r.player) : 'floor';
  if (r.status !== 'active')
    sound.cue(r.status === 'won' ? 'shrine' : 'guardian', r.status === 'won' ? 3 : 0);
  else if (old.floor !== r.floor) sound.cue('descent', biome % 4);
  else if (!old.bossDefeated && r.bossDefeated) sound.cue('guardian');
  else if (r.identified.length > old.identified.length || action.type === 'CHOOSE_TALENT')
    sound.cue('find');
  else if (r.player.strikes > old.player.strikes) sound.cue('steel');
  else if (r.turns === old.turns) sound.cue('quiet');
  else if (place === 'trap' && r.player.hp < old.player.hp) sound.cue('trap');
  else if (place === 'shrine') sound.cue('shrine');
  else if (r.player.hp < old.player.hp) sound.cue('hurt');
  else if (place === 'chest' || r.player.coins > old.player.coins) sound.cue('find');
  else
    sound.cue(
      action.type === 'MOVE' && !action.payload.dx && !action.payload.dy ? 'quiet' : 'step',
    );
  if (
    (old.player.hunger > 10 && r.player.hunger <= 10) ||
    (old.player.light > 10 && r.player.light <= 10)
  )
    sound.cue('warn');
}

function changed(prev: Run, action: AshenAction) {
  const r = save.run!;
  save.best = Math.max(save.best, r.floor);
  if (r.status !== 'active' && !save.recorded) {
    save.recorded = true;
    if (r.status === 'won') {
      save.wins++;
      if (!save.classes.includes(r.player.classId)) save.classes.push(r.player.classId);
    } else save.deaths++;
  }
  persist();
  playFeedback(prev, r, action);
  identified = r.identified.find((item) => !prev.identified.includes(item)) ?? '';
  from = prev;
  resolvedAt = performance.now();
  if (prev.floor !== r.floor || prev.status !== r.status) lockUntil = resolvedAt + 450;
  previewPos = null;
  render();
}

function dispatchAction(action: AshenAction) {
  if (performance.now() < lockUntil || !save.run || save.run.status !== 'active') return;
  const prev = save.run;
  const result = host.dispatch(action);
  save.run = result.snapshot.entities.run;
  save.kernelCheckpoint = host.save();
  changed(prev, action);
}

function begin(id: ClassId, daily = false) {
  lastClass = id;
  const seed = daily
    ? Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
    : seedText
      ? Number(seedText) >>> 0
      : Math.floor(Math.random() * 999999);
  host.boot(seed);
  const result = host.dispatch({
    type: 'START_RUN',
    payload: {
      classId: id,
      oath: daily ? 'standard' : oath,
      mode: daily ? 'daily' : 'campaign',
      seed,
    },
  });
  save.run = result.snapshot.entities.run;
  save.kernelCheckpoint = host.save();
  save.seen = true;
  save.recorded = false;
  persist();
  sound.unlock();
  lockUntil = 0;
  identified = '';
  sound.motif(save.run);
  go('game');
}

function nearMissMessage(r: Run): string {
  const stairIdx = r.tiles.indexOf('stairs');
  if (stairIdx >= 0) {
    const sx = stairIdx % r.width;
    const sy = Math.floor(stairIdx / r.width);
    const dist = Math.abs(sx - r.player.x) + Math.abs(sy - r.player.y);
    if (r.bossDefeated && dist <= 4) {
      return `Just ${dist} ${dist === 1 ? 'step' : 'steps'} from the open stair on Floor ${r.floor}.`;
    }
  }
  const wounded = r.enemies.find((e) => e.hp > 0 && e.hp <= 8);
  if (wounded) {
    return `${wounded.name} survived with ${wounded.hp} HP remaining.`;
  }
  if (r.player.light <= 0) {
    return `Your lantern guttered out on Floor ${r.floor} (${r.biome}).`;
  }
  if (r.player.hunger <= 0) {
    return `Rations ran dry on Floor ${r.floor} (${r.biome}).`;
  }
  return `Fell on Floor ${r.floor} (${r.biome}) after ${r.turns} turns.`;
}

// Keep the chart, controls and focused satchel slot mounted between resolved turns.
function updateNode(current: Node, next: Node) {
  if (current.isEqualNode(next)) return;
  if (current.nodeName !== next.nodeName) {
    current.parentNode?.replaceChild(next, current);
    return;
  }
  if (!(current instanceof Element) || !(next instanceof Element)) {
    if (current.nodeValue !== next.nodeValue) current.nodeValue = next.nodeValue;
    return;
  }
  for (const name of current.getAttributeNames()) {
    if (current instanceof HTMLCanvasElement && (name === 'width' || name === 'height')) continue;
    if (!next.hasAttribute(name)) current.removeAttribute(name);
  }
  for (const name of next.getAttributeNames()) {
    const value = next.getAttribute(name)!;
    if (current.getAttribute(name) !== value) current.setAttribute(name, value);
  }
  const children = Array.from(next.childNodes);
  for (const [index, child] of children.entries()) {
    const old = current.childNodes[index];
    if (old) updateNode(old, child);
    else current.append(child);
  }
  while (current.childNodes.length > children.length) current.lastChild!.remove();
}

function render() {
  const r = save.run;
  const focused = document.activeElement as HTMLElement | null;
  const focusKey =
    focused &&
    ['dir', 'action', 'item', 'talent', 'class', 'setting'].find((k) => focused.dataset[k]);
  const content = `<main data-view="${screen}" class="${save.settings.reducedMotion ? 'quiet' : ''}">${
    screen === 'menu'
      ? `<section class="menu">
          <div class="cover"><img src="./folio/frontispiece.webp" alt="A lantern bearer reaches the broken arch of a distant abbey."><div class="cover-name"><p class="eyebrow">The sunken realms</p><h1>Ashen<br><em>Expedition</em></h1></div></div>
          <div class="menu-actions"><p class="tagline">Carry the lantern through twenty-five floors.<br>Recover the buried sun.</p>
          ${r ? button(`Continue · Floor ${r.floor}`, 'continue', 'data-testid="continue" class="primary"') : ''}
          ${button('Start expedition <i class="enter-sign"></i>', 'new', `data-testid="new-game" class="${r ? '' : 'primary'}"`)}
          <div class="duo">${button('Daily run', 'daily')}${button('Journal', 'journal')}</div>
          <div class="duo links">${button('Settings', 'settings', 'data-testid="settings"')}${button('Credits', 'credits', 'data-testid="credits"')}</div></div>
        </section>`
      : screen === 'classes'
        ? `<section class="panel">
            <p class="eyebrow">CHOOSE A WAYFARER</p>
            <h2>Four ways<br>into darkness.</h2>
            <div class="class-grid">${classes
              .map((id) => {
                const c = classInfo(id);
                return `<button data-class="${id}" class="class-card">${mark(id)}<strong>${c.name}</strong><span>${c.perk}</span><small>${c.hp} HP · ${c.weapon} ATK</small></button>`;
              })
              .join('')}</div>
            <label class="setup">Expedition oath
              <select data-oath>
                <option value="standard" ${oath === 'standard' ? 'selected' : ''}>Standard supplies</option>
                <option value="famine" ${oath === 'famine' ? 'selected' : ''}>Famine · double hunger drain</option>
                <option value="blackout" ${oath === 'blackout' ? 'selected' : ''}>Blackout · extra lantern drain</option>
              </select>
            </label>
            <label class="setup">Replay seed (optional)
              <input data-testid="seed" data-seed inputmode="numeric" value="${seedText}" placeholder="Random seed">
            </label>
            ${button('Back', 'menu', 'data-testid="back"')}
          </section>`
        : screen === 'game' && r
          ? game(r)
          : screen === 'bag' && r
            ? game(r)
            : screen === 'pause'
              ? `<section class="panel">
                  <p class="eyebrow">THE LANTERN WAITS</p>
                  <h2>Make camp.</h2>
                  <p>Nothing moves while the expedition is paused.</p>
                  ${button('Resume expedition', 'resume', 'data-testid="resume" class="primary"')}
                  ${button('New expedition', 'new', 'data-testid="restart"')}
                  ${button('Settings', 'settings', 'data-testid="settings"')}
                  ${button('Return to title', 'menu')}
                </section>`
              : screen === 'settings'
                ? `<section class="panel">
                    <p class="eyebrow">FIELD SETTINGS</p>
                    <h2>Keep your senses.</h2>
                    ${(['music', 'sfx', 'reducedMotion', 'highContrast'] as const)
                      .map(
                        (k) =>
                          `<label class="toggle">${
                            k === 'music'
                              ? 'Ambient lantern music'
                              : k === 'sfx'
                                ? 'Stone &amp; steel SFX'
                                : k === 'highContrast'
                                  ? 'High-contrast chart'
                                  : 'Reduced motion'
                          }<input data-setting="${k}" data-testid="${k}" type="checkbox" ${save.settings[k] ? 'checked' : ''}></label>`,
                      )
                      .join('')}
                    ${button('Back', 'back', 'data-testid="back"')}
                  </section>`
                : screen === 'journal'
                  ? `<section class="panel">
                      <p class="eyebrow">FIELD JOURNAL</p>
                      <h2>Light left behind.</h2>
                      <p>${save.wins} suns recovered · ${save.deaths} lost · deepest floor ${save.best}</p>
                      <p>Completed ways: ${save.classes.join(', ') || 'None yet'}</p>
                      <h3>Five realms</h3>
                      <div class="realm-list">${BIOMES.map((b, i) => `<div>${mark('guardian-' + i)}<span><b>${b}</b><small>${realms[i]}</small></span></div>`).join('')}</div>
                      <h3>Discoveries · ${r?.identified.length ?? 0}/48</h3>
                      ${ITEM_DEFS.map((d, i) =>
                        r?.identified.includes(d.name)
                          ? `<details><summary>${itemMark(i)}${esc(d.name)}</summary><p>${esc(d.description)}</p></details>`
                          : `<p class="sealed">${itemMark(48)} Sealed ${d.kind} · ${i + 1}</p>`,
                      ).join('')}
                      ${button('Back', 'menu', 'data-testid="back"')}
                    </section>`
                  : `<section class="panel">
                      <p class="eyebrow">ORIGINAL EXPEDITION</p>
                      <h2>Ashen Expedition</h2>
                      <p>A turn-based portrait dungeon roguelike with procedural rooms, gear synergies and combo momentum. Original ink plates, original music for lantern and bowed wire, and local Castoro and Source Sans 3 lettering.</p><p><a href="./type/castoro-OFL.txt">Castoro license</a> · <a href="./type/source-sans-3-OFL.txt">Source Sans 3 license</a></p>
                      ${button('Back', 'menu', 'data-testid="back"')}
                    </section>`
  }</main>`;

  const root = app.firstElementChild;
  if (
    (screen === 'game' || screen === 'bag') &&
    root?.getAttribute('data-view') === screen &&
    root.querySelector('.game-shell') &&
    r?.status === 'active'
  ) {
    const template = document.createElement('template');
    template.innerHTML = content;
    updateNode(root, template.content.firstElementChild!);
  } else app.innerHTML = content;
  wire();
  if (!focused?.isConnected && focusKey && focused) {
    const target = Array.from(app.querySelectorAll<HTMLElement>('[data-' + focusKey + ']')).find(
      (el) => el.dataset[focusKey] === focused.dataset[focusKey],
    );
    target?.focus({ preventScroll: true });
  }
  drawBoard();
}

function game(r: Run) {
  if (r.status !== 'active') {
    const won = r.status === 'won';
    return `<section class="panel result ${won ? 'won' : 'lost'}" data-testid="result">
      <img class="result-art" src="./folio/frontispiece.webp" alt=""><p class="eyebrow">${won ? 'THE BURIED SUN RISES' : 'THE LANTERN GOES DARK'}</p>
      <h2>${won ? 'You carried<br>the dawn.' : 'Expedition<br>ended.'}</h2>
      <div class="result-metrics">
        <div class="result-metric"><b>${r.floor}/25</b><span>Floor</span></div>
        <div class="result-metric"><b>${r.bestCombo ?? 1}x</b><span>Best Combo</span></div>
        <div class="result-metric"><b>${r.score ?? 0}</b><span>Score</span></div>
      </div>
      ${!won ? `<div class="near-miss">${esc(nearMissMessage(r))}</div>` : ''}
      <p>${r.turns} turns · ${r.identified.length} discoveries · ${r.talents.length} talents</p>
      ${button('Instant retry ↻', 'quick-retry', 'data-testid="quick-retry" class="primary"')}
      <div class="duo">${button('Change class', 'new', 'data-testid="restart"')}${button('Journal', 'journal')}</div>
      ${button('Title screen', 'menu')}
    </section>`;
  }

  const enemies = r.enemies.filter((e) => visible(r, e));
  const threat =
    enemies.find((e) => e.aim) ??
    enemies.find((e) => Math.abs(e.x - r.player.x) + Math.abs(e.y - r.player.y) <= 4);
  const onStairs = tileAt(r, r.player) === 'stairs',
    canDescend = onStairs && r.bossDefeated;
  const biome = BIOMES.indexOf(r.biome),
    bagOpen = screen === 'bag';
  const actionLog = r.log[0] ?? '';
  const recentDamage = from?.floor === r.floor ? Math.max(0, from.player.hp - r.player.hp) : 0;
  const note =
    from?.turns === r.turns &&
    from.floor === r.floor &&
    previewPos === null &&
    actionLog === from.log[0]
      ? 'No path that way.'
      : actionLog;
  const tableau =
    from && from.floor !== r.floor
      ? realms[biome] + ' · Floor ' + r.floor
      : from && !from.bossDefeated && r.bossDefeated
        ? 'Guardian defeated'
        : '';

  const intent = threat
    ? threat.name + ' · ' + intentLabel(threat.intent)
    : canDescend
      ? 'The stair is open.'
      : r.bossDefeated
        ? 'Find the stair.'
        : 'Defeat the guardian.';

  const status = (id: string, label: string, value: string, pct: number, low: boolean) =>
    `<div class="resource ${low ? 'low' : ''}">${mark(id)}<span>${label}<b>${low ? '! ' : ''}${value}</b></span><i style="--level:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
  return `<div class="game-shell ${bagOpen ? 'bag-open' : ''}">
    <header class="top-bar"><div><p class="eyebrow">Realm ${roman(biome)} · ${realms[biome]}</p><h2>${esc(r.biome)}</h2></div>
    <div class="floor-tag"><small>FLOOR</small><b>${String(r.floor).padStart(2, '0')}<em>/25</em></b></div>
    ${button('<i class="pause-sign"></i>', 'pause', 'data-testid="pause" aria-label="Pause" class="pause-btn"')}</header>
    <div class="map-column"><div class="board-wrap"><canvas class="dungeon" data-testid="game-board" aria-label="${esc(r.biome)} dungeon, explorer at ${r.player.x},${r.player.y}"></canvas>
      ${tableau ? `<div class="tableau">${esc(tableau)}</div>` : ''}</div>
    <div class="plate-caption"><span>${r.mode === 'daily' ? 'Daily expedition' : 'Expedition'} · ${r.seed}${r.oath && r.oath !== 'standard' ? ' · ' + r.oath : ''}</span><span>Turn ${r.turns}</span></div></div>
    <div class="console">
    <div class="status-bars">${status('hp', 'Vitality', r.player.hp + '/' + r.player.maxHp, (r.player.hp / r.player.maxHp) * 100, r.player.hp <= r.player.maxHp * 0.35)}
    ${status('food', 'Hunger', String(Math.max(0, r.player.hunger)), r.player.hunger * 2, r.player.hunger <= 10)}
    ${status('light', 'Lantern', String(Math.max(0, r.player.light)), r.player.light * 2.5, r.player.light <= 10)}</div>
    <div class="inspector"><canvas class="lens" width="64" height="64" aria-hidden="true"></canvas><div><b data-focus-label>${r.player.classId}</b>
    <span>${r.turns === 0 ? 'Step into the marked tile.' : esc(note)}</span></div>${recentDamage ? `<strong class="wound">−${recentDamage} HP</strong>` : (r.combo ?? 0) >= 2 ? `<strong>×${r.combo}</strong>` : r.player.light <= 12 ? '<strong>Edge +2</strong>' : ''}</div>
    <div class="intent ${threat ? 'danger' : ''}" role="status">${mark(threat ? 'eye' : 'stairs')}<span data-compact-intent data-default="${esc(intent)}">${esc(intent)}</span></div>
    <div class="bottom-cluster"><div class="dpad">
      ${[
        ['left', '←'],
        ['up', '↑'],
        ['down', '↓'],
        ['right', '→'],
      ]
        .map(([d, arrow]) => `<button data-dir="${d}" aria-label="Move ${d}">${arrow}</button>`)
        .join('')}
    </div><div class="action-row">${button('Wait', 'wait', 'aria-label="Wait a turn"')}
    ${button(mark('satchel') + ` Satchel ${r.player.inventory.length}/6`, 'bag', 'data-testid="satchel"')}
    ${button('Descend', 'descend', `class="${canDescend ? 'ready' : ''}"`)}</div></div>
    <div class="inventory ${bagOpen ? 'open' : ''}"><div class="sheet-head"><div><p class="eyebrow">Equipment &amp; supplies</p><h3>Field satchel</h3></div><b>${r.player.coins} embers</b></div>
    ${bagOpen ? button('Return to dungeon', 'game', 'data-testid="back" class="close-bag"') : ''}
    <div class="equipped">${(['blade', 'mail', 'relic'] as const).map((slot) => `<div>${mark(slot)}<span><small>${slot}</small>${esc(r.player.gear[slot] ?? 'Empty')}</span></div>`).join('')}</div>
    <div class="items">${Array.from({ length: 6 }, (_, i) => {
      const name = r.player.inventory[i];
      if (!name) return '<div class="empty-slot">—</div>';
      const index = ITEM_DEFS.findIndex((d) => d.name === name),
        d = ITEM_DEFS[index],
        known = r.identified.includes(name);
      return `<button data-item="${i}">${itemMark(known ? index : 48)}<span><b>${known ? esc(name) : 'Sealed ' + d.kind}</b><small>${d.kind === 'draught' ? 'Drink' : 'Equip'}${known ? '' : ' to identify'}</small></span></button>`;
    }).join(
      '',
    )}</div>${identified ? `<p class="discovery" role="status">Identified · ${esc(identified)}</p>` : ''}
    ${bagOpen ? `<h4>Talents · ${r.player.talentPoints} unspent</h4><div class="talents">${TALENT_EFFECTS.map((t) => `<button data-talent="${t.index}" ${r.talents.includes(t.index) || !r.player.talentPoints ? 'disabled' : ''}><b>${r.talents.includes(t.index) ? '✓ ' : ''}${t.name}</b><small>${t.description}</small></button>`).join('')}</div>` : button('Talents · ' + r.player.talentPoints + ' unspent', 'bag', 'class="talent-link"')}</div></div></div>`;
}

function wire() {
  const resultActions = app.querySelectorAll<HTMLButtonElement>('.result [data-action]');
  const remaining = lockUntil - performance.now();
  if (resultActions.length && remaining > 0) {
    resultActions.forEach((action) => (action.disabled = true));
    setTimeout(() => {
      resultActions.forEach((action) => (action.disabled = false));
    }, Math.ceil(remaining));
  }
  app.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.action!;
      if (screen === 'game' && save.run?.status !== 'active' && performance.now() < lockUntil)
        return;
      if (a === 'new') go('classes');
      else if (a === 'daily') begin('seeker', true);
      else if (a === 'quick-retry')
        begin(save.run?.player.classId ?? lastClass, save.run?.mode === 'daily');
      else if (a === 'continue' || a === 'resume' || a === 'game') go('game');
      else if (a === 'settings') {
        back = screen;
        go('settings');
      } else if (a === 'bag') {
        go('bag');
        app.querySelector('.inventory')?.scrollIntoView({ block: 'nearest' });
      } else if (a === 'back') go(back);
      else if (a === 'descend' && save.run) {
        dispatchAction({ type: 'DESCEND', payload: {} });
      } else if (a === 'wait' && save.run) {
        dispatchAction({ type: 'MOVE', payload: { dx: 0, dy: 0 } });
      } else go(a);
    };
  });

  app
    .querySelectorAll<HTMLButtonElement>('[data-class]')
    .forEach((b) => (b.onclick = () => begin(b.dataset.class as ClassId)));

  app.querySelectorAll<HTMLButtonElement>('[data-dir]').forEach((b) => {
    const d = b.dataset.dir!;
    const v = d === 'up' ? [0, -1] : d === 'down' ? [0, 1] : d === 'left' ? [-1, 0] : [1, 0];
    b.onpointerdown = () => {
      if (!save.run || save.run.status !== 'active') return;
      previewPos = { x: save.run.player.x + v[0], y: save.run.player.y + v[1] };
      drawBoard();
    };
    b.onpointerleave = () => {
      if (previewPos) {
        previewPos = null;
        drawBoard();
      }
    };
    b.onpointercancel = b.onpointerleave;
    b.onfocus = () => {
      if (save.run) {
        previewPos = { x: save.run.player.x + v[0], y: save.run.player.y + v[1] };
        drawBoard();
      }
    };
    b.onblur = () => {
      previewPos = null;
      drawBoard();
    };
    b.onclick = () => {
      if (!save.run) return;

      dispatchAction({ type: 'MOVE', payload: { dx: v[0], dy: v[1] } });
    };
  });

  // Direct tap-to-move / tap-to-attack on the dungeon canvas with live pointerdown preview
  const canvas = app.querySelector<HTMLCanvasElement>('canvas.dungeon');
  if (screen === 'game' && canvas && save.run && save.run.status === 'active') {
    const cellFromEvent = (ev: PointerEvent): Pos | null => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const x = Math.floor(((ev.clientX - rect.left) / rect.width) * save.run!.width);
      const y = Math.floor(((ev.clientY - rect.top) / rect.height) * save.run!.height);
      if (x < 0 || x >= save.run!.width || y < 0 || y >= save.run!.height) return null;
      return { x, y };
    };
    let activePointer: number | undefined;
    canvas.onpointerdown = (ev) => {
      if (activePointer !== undefined || !ev.isPrimary) return;
      activePointer = ev.pointerId;
      if (canvas.hasPointerCapture(ev.pointerId) || ev.isTrusted)
        canvas.setPointerCapture(ev.pointerId);
      if (!save.run || save.run.status !== 'active') return;
      const p = cellFromEvent(ev);
      if (!p) return;
      const dx = p.x - save.run.player.x;
      const dy = p.y - save.run.player.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        previewPos = p;
        drawBoard();
      }
    };
    canvas.onpointerup = (ev) => {
      if (activePointer !== ev.pointerId) return;
      activePointer = undefined;
      if (!save.run || save.run.status !== 'active') return;
      const p = cellFromEvent(ev);
      previewPos = null;
      if (!p) {
        drawBoard();
        return;
      }
      const dx = p.x - save.run.player.x;
      const dy = p.y - save.run.player.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        dispatchAction({ type: 'MOVE', payload: { dx, dy } });
      } else if (dx === 0 && dy === 0) {
        if (tileAt(save.run, save.run.player) === 'stairs' && save.run.bossDefeated) {
          dispatchAction({ type: 'DESCEND', payload: {} });
        } else {
          dispatchAction({ type: 'MOVE', payload: { dx: 0, dy: 0 } });
        }
      } else {
        // Tap any direction relative to player for quick 1-step navigation
        const stepX = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
        const stepY = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;

        dispatchAction({ type: 'MOVE', payload: { dx: stepX, dy: stepY } });
      }
    };
    canvas.onlostpointercapture = canvas.onpointercancel = () => {
      activePointer = undefined;
      previewPos = null;
      drawBoard();
    };
  }

  app.querySelectorAll<HTMLButtonElement>('[data-item]').forEach(
    (b) =>
      (b.onclick = () => {
        if (!save.run) return;

        dispatchAction({ type: 'USE_ITEM', payload: { index: Number(b.dataset.item) } });
      }),
  );

  app.querySelectorAll<HTMLButtonElement>('[data-talent]').forEach(
    (b) =>
      (b.onclick = () => {
        if (!save.run) return;

        dispatchAction({ type: 'CHOOSE_TALENT', payload: { index: Number(b.dataset.talent) } });
      }),
  );

  app.querySelectorAll<HTMLInputElement>('[data-setting]').forEach(
    (el) =>
      (el.onchange = () => {
        save.settings[el.dataset.setting as keyof AudioSettings] = el.checked;
        sound.settings = save.settings;
        persist();
        sound.unlock();
        sound.cue('find');
      }),
  );

  const seed = app.querySelector<HTMLInputElement>('[data-seed]');
  if (seed) seed.oninput = () => (seedText = seed.value.replace(/[^0-9]/g, '').slice(0, 10));
  const o = app.querySelector<HTMLSelectElement>('[data-oath]');
  if (o) o.onchange = () => (oath = o.value as typeof oath);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && (screen === 'game' || screen === 'bag')) {
    persist();
    go('pause');
  }
});

document.addEventListener('keydown', (e) => {
  const d: Record<string, number[]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };
  if (screen === 'game' && save.run && d[e.key]) {
    e.preventDefault();

    dispatchAction({ type: 'MOVE', payload: { dx: d[e.key][0], dy: d[e.key][1] } });
  }
});

addEventListener('resize', () => {
  if ((screen === 'game' || screen === 'bag') && save.run?.status === 'active') drawBoard();
});

Object.assign(window, {
  __ashen: {
    plan: () => save.run && planAction(save.run),
    state: () => save.run && structuredClone(save.run),
  },
});

registerPWA();
render();
