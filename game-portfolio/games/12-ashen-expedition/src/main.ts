import './style.css';
import {
  Sound,
  defaultAudio,
  readStored,
  registerPWA,
  writeStored,
  type AudioSettings,
} from './platform';
import {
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
import { paintDungeon, entranceArt } from './dungeon-view';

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
const sound = new Sound(save.settings, [130.81, 155.56, 196, 233.08], 'triangle');
const app = document.getElementById('app')!;

let screen = 'menu';
let back = 'menu';
let seedText = '';
let oath: 'standard' | 'famine' | 'blackout' = 'standard';
let lastClass: ClassId = 'vanguard';
let previewPos: Pos | null = null;
let pulseTimer: number | undefined;
let pulsePhase = 0;

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

const button = (text: string, action: string, more = '') =>
  `<button data-action="${action}" ${more}>${text}</button>`;

const persist = () => writeStored(key, save);

const slotIcons: Record<'blade' | 'mail' | 'relic', string> = {
  blade: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#d8dde3" d="M18 3L21 6L10 17L7 14Z"/><path fill="#92c47d" d="M5 13L11 19L9 21L7 19L4 22L2 20L5 17L3 15Z"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#92c47d" d="M12 2L4 5V11C4 16.5 7.4 20.7 12 22C16.6 20.7 20 16.5 20 11V5Z"/><path fill="#1e242b" d="M12 5L7 7V11C7 14.8 9.2 17.8 12 19C14.8 17.8 17 14.8 17 11V7Z"/></svg>`,
  relic: `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon fill="#e06c50" points="12,2 20,12 12,22 4,12"/><polygon fill="#d8dde3" points="12,7 15,12 12,17 9,12"/></svg>`,
};

const ghostHandSvg = `<svg viewBox="0 0 36 36" aria-hidden="true"><path fill="#d8dde3" stroke="#0f1215" stroke-width="2" d="M15 6a2.5 2.5 0 0 1 5 0v9h1.5a2 2 0 0 1 2 2v1h1.5a2 2 0 0 1 2 2v5.5c0 3.6-2.9 6.5-6.5 6.5h-4c-2.6 0-5-1.5-6.1-3.9l-2.6-5.6a2 2 0 0 1 3.5-1.9L15 24V6z"/></svg>`;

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

function startPulseLoop() {
  stopPulseLoop();
  if (save.settings.reducedMotion) return;
  if (screen === 'game' && save.run && save.run.status === 'active' && save.run.turns === 0) {
    pulseTimer = window.setInterval(() => {
      if (screen !== 'game' || !save.run || save.run.turns > 0) {
        stopPulseLoop();
        return;
      }
      pulsePhase = (pulsePhase + 0.15) % (Math.PI * 2);
      drawBoard();
    }, 80);
  }
}

function stopPulseLoop() {
  if (pulseTimer !== undefined) {
    clearInterval(pulseTimer);
    pulseTimer = undefined;
  }
}

function drawBoard() {
  if (screen !== 'game' || !save.run || save.run.status !== 'active') return;
  const canvas = app.querySelector<HTMLCanvasElement>('canvas');
  if (!canvas) return;
  const hintPos = getFirstMoveHint(save.run);
  paintDungeon(canvas, save.run, {
    previewPos,
    onboarding: save.run.turns === 0,
    hintPos,
    pulse: 0.5 + 0.5 * Math.sin(pulsePhase),
  });
}

function go(to: string) {
  screen = to;
  previewPos = null;
  if (to === 'game') sound.resume();
  else sound.stop();
  render();
  window.scrollTo(0, 0);
}

function playFeedback(prev: { hp: number; floor: number; strikes: number; coins: number }, r: Run) {
  sound.unlock();
  if (r.status === 'lost') {
    sound.tone(92, 0.22, 0.09);
    return;
  }
  if (r.status === 'won') {
    sound.tone(440, 0.12, 0.08);
    setTimeout(() => sound.tone(554.37, 0.12, 0.08), 90);
    setTimeout(() => sound.tone(659.25, 0.22, 0.09), 180);
    return;
  }
  if (r.floor > prev.floor) {
    sound.tone(329.63, 0.09, 0.07);
    setTimeout(() => sound.tone(440, 0.14, 0.08), 75);
    return;
  }
  if (r.player.strikes > prev.strikes) {
    const comboStep = Math.min(12, Math.max(0, (r.combo ?? 1) - 1));
    const freq = 220 * Math.pow(2, comboStep / 12);
    sound.tone(freq, 0.09, 0.08);
    return;
  }
  if (r.player.hp < prev.hp) {
    sound.tone(110, 0.12, 0.08);
    return;
  }
  if (r.player.coins > prev.coins) {
    sound.tone(392, 0.07, 0.06);
    return;
  }
  sound.tone(185, 0.04, 0.04);
}

function changed(prev?: { hp: number; floor: number; strikes: number; coins: number }) {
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
  if (prev) playFeedback(prev, r);
  else {
    sound.unlock();
    sound.tone(r.status === 'lost' ? 92 : 220, 0.07);
  }
  previewPos = null;
  render();
}

function snapshotPrev(r: Run) {
  return {
    hp: r.player.hp,
    floor: r.floor,
    strikes: r.player.strikes,
    coins: r.player.coins,
  };
}

function dispatchAction(
  action: AshenAction,
  prev?: { hp: number; floor: number; strikes: number; coins: number },
) {
  const result = host.dispatch(action);
  save.run = result.snapshot.entities.run;
  save.kernelCheckpoint = host.save();
  changed(prev);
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
  sound.tone(261.63, 0.08, 0.06);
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

function render() {
  const r = save.run;
  app.innerHTML = `<main class="${save.settings.reducedMotion ? 'quiet' : ''}">${
    screen === 'menu'
      ? `<section class="menu">
          <p class="eyebrow">PHOSPHOR-ASH · 25 FLOORS</p>
          <h1>Ashen<em>Expedition</em></h1>
          <div class="entrance-art">${entranceArt}</div>
          <p class="tagline">Turn-based descent. Manage blade, mail, relic and lantern light against the dark.</p>
          ${button('Start expedition ↗', 'new', 'data-testid="new-game" class="primary"')}
          ${r ? button(`Continue · Floor ${r.floor}`, 'continue', 'data-testid="continue" class="primary-accent"') : ''}
          <div class="duo">${button('Daily run', 'daily')}${button('Journal', 'journal')}</div>
          <div class="duo">${button('Settings', 'settings', 'data-testid="settings"')}${button('Credits', 'credits', 'data-testid="credits"')}</div>
          <p class="fine">5 REALMS · 48 RELICS &amp; GEAR · 4 WAYFARERS</p>
        </section>`
      : screen === 'classes'
        ? `<section class="panel">
            <p class="eyebrow">CHOOSE A WAYFARER</p>
            <h2>Four ways<br>into darkness.</h2>
            <div class="class-grid">${(['vanguard', 'cinder', 'warden', 'seeker'] as ClassId[])
              .map((id) => {
                const c = classInfo(id);
                return `<button data-class="${id}" class="class-card"><strong>${c.name}</strong><span>${c.perk}</span><small>${c.hp} HP · ${c.weapon} ATK</small></button>`;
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
            ? `<section class="panel">
                <p class="eyebrow">EQUIPMENT BELT &amp; SATCHEL</p>
                <h2>Prepare your edge.</h2>
                <div class="equipped">${(['blade', 'mail', 'relic'] as const)
                  .map(
                    (k) =>
                      `<p><b>${k}</b><span>${esc(r.player.gear[k] ?? 'Empty')}</span></p>`,
                  )
                  .join('')}</div>
                <div class="items">${
                  r.player.inventory
                    .map((name, i) => {
                      const d = ITEM_DEFS.find((x) => x.name === name)!;
                      return `<button data-item="${i}"><strong>${esc(name)}</strong><small>${esc(d.description)}</small><b>${d.kind === 'draught' ? 'DRINK' : 'EQUIP'}</b></button>`;
                    })
                    .join('') || '<p>The satchel is empty.</p>'
                }</div>
                <h3>Talents · ${r.player.talentPoints} unspent</h3>
                <div class="talents">${TALENT_EFFECTS.map(
                  (t) =>
                    `<button data-talent="${t.index}" ${r.talents.includes(t.index) || r.player.talentPoints === 0 ? 'disabled' : ''}><strong>${r.talents.includes(t.index) ? '✓ ' : ''}${t.name}</strong><small>${t.description}</small></button>`,
                ).join('')}</div>
                ${button('Return to dungeon', 'game', 'data-testid="back" class="primary"')}
              </section>`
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
                    ${(['music', 'sfx', 'reducedMotion'] as const)
                      .map(
                        (k) =>
                          `<label class="toggle">${
                            k === 'music'
                              ? 'Ambient lantern music'
                              : k === 'sfx'
                                ? 'Stone &amp; steel SFX'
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
                      <p>Mossvault · Cinder Warren · Glass Crypt · Tide Archive · Sunken Crown</p>
                      <h3>48 discoveries</h3>
                      ${ITEM_DEFS.map(
                        (d) =>
                          `<details><summary>${esc(d.name)}</summary><p>${esc(d.description)}</p></details>`,
                      ).join('')}
                      ${button('Back', 'menu', 'data-testid="back"')}
                    </section>`
                  : `<section class="panel">
                      <p class="eyebrow">ORIGINAL EXPEDITION</p>
                      <h2>Ashen Expedition</h2>
                      <p>A turn-based portrait dungeon roguelike with procedural rooms, gear synergies, combo momentum, and synthesized WebAudio.</p>
                      ${button('Back', 'menu', 'data-testid="back"')}
                    </section>`
  }</main>`;

  wire();
  if (screen === 'game' && r && r.status === 'active') {
    drawBoard();
    startPulseLoop();
  } else {
    stopPulseLoop();
  }
}

function game(r: Run) {
  if (r.status !== 'active') {
    const won = r.status === 'won';
    return `<section class="panel result" data-testid="result">
      <p class="eyebrow">${won ? 'THE BURIED SUN RISES' : 'THE LANTERN GOES DARK'}</p>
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

  const threat =
    r.enemies.find((e) => e.aim) ??
    r.enemies.filter((e) => Math.abs(e.x - r.player.x) + Math.abs(e.y - r.player.y) <= 4)[0];

  const onStairs = tileAt(r, r.player) === 'stairs';
  const canDescend = onStairs && r.bossDefeated;
  const combo = r.combo ?? 0;
  const shadowEdge = r.player.light <= 12;
  const hint = getFirstMoveHint(r);
  const ghostStyle = hint
    ? `left:${((hint.x + 0.5) / r.width) * 100}%;top:${((hint.y + 0.5) / r.height) * 100}%`
    : '';

  const hpPct = Math.max(0, Math.min(100, Math.round((r.player.hp / r.player.maxHp) * 100)));
  const foodPct = Math.max(0, Math.min(100, Math.round((r.player.hunger / 48) * 100)));
  const lightPct = Math.max(0, Math.min(100, Math.round((r.player.light / 40) * 100)));

  return `<div class="game-shell">
    <div class="top-bar">
      <div class="floor-tag">
        <span class="eyebrow">${esc(r.biome)}</span>
        <strong>FL ${r.floor}/25 · ${r.player.coins} EMBERS</strong>
      </div>
      <div class="top-actions">
        ${combo >= 2 ? `<span class="combo-pill">${combo}x COMBO</span>` : shadowEdge ? `<span class="combo-pill shadow-edge">EDGE +2</span>` : ''}
        ${button('Ⅱ', 'pause', 'data-testid="pause" class="pause-btn" aria-label="Pause"')}
      </div>
    </div>

    <div class="equip-belt">
      ${(['blade', 'mail', 'relic'] as const)
        .map((slot) => {
          const item = r.player.gear[slot];
          return `<button data-action="bag" class="equip-slot ${item ? 'filled' : ''}" aria-label="${slot}: ${item ?? 'Empty'}">
            ${slotIcons[slot]}
            <span class="equip-slot-text"><b>${slot}</b><span>${esc(item ? item.replace(/ \d+$/, '') : 'Empty')}</span></span>
          </button>`;
        })
        .join('')}
    </div>

    <div class="board-wrap">
      <canvas class="dungeon" data-testid="game-board" aria-label="${esc(r.biome)} dungeon, explorer at ${r.player.x},${r.player.y}"></canvas>
      ${hint ? `<div class="ghost-hand" style="${ghostStyle}" aria-hidden="true">${ghostHandSvg}</div>` : ''}
    </div>

    <div class="status-bars">
      <div class="stat-chip ${r.player.hp <= Math.ceil(r.player.maxHp * 0.35) ? 'low' : ''}">
        <div class="stat-head"><span>HP</span><b>${r.player.hp}/${r.player.maxHp}</b></div>
        <div class="stat-track"><div class="stat-fill" style="width:${hpPct}%"></div></div>
      </div>
      <div class="stat-chip ${r.player.hunger <= 10 ? 'low' : ''}">
        <div class="stat-head"><span>FOOD</span><b>${Math.max(0, r.player.hunger)}</b></div>
        <div class="stat-track"><div class="stat-fill" style="width:${foodPct}%"></div></div>
      </div>
      <div class="stat-chip ${r.player.light <= 10 ? 'low' : ''}">
        <div class="stat-head"><span>LIGHT</span><b>${Math.max(0, r.player.light)}</b></div>
        <div class="stat-track"><div class="stat-fill" style="width:${lightPct}%"></div></div>
      </div>
    </div>

    <div class="intent-bar ${threat ? '' : 'safe'}" role="status">
      <strong>${threat ? `${esc(threat.name)}: ${esc(threat.intent)}` : esc(r.log[0] ?? 'Path is clear.')}</strong>
      <span>${canDescend ? 'STAIR OPEN' : r.bossDefeated ? 'FIND STAIR' : 'GUARDIAN'}</span>
    </div>

    <div class="bottom-cluster">
      <div class="dpad">
        <button class="dpad-up" data-dir="up" aria-label="Move up">↑</button>
        <button class="dpad-left" data-dir="left" aria-label="Move left">←</button>
        <button class="dpad-wait" data-action="wait" aria-label="Wait a turn">·</button>
        <button class="dpad-right" data-dir="right" aria-label="Move right">→</button>
        <button class="dpad-down" data-dir="down" aria-label="Move down">↓</button>
      </div>
      <div class="side-actions">
        <button data-action="bag" data-testid="satchel">
          <b>Satchel ${r.player.inventory.length}/6</b>
          <small>${r.player.talentPoints ? `${r.player.talentPoints} talent ready` : 'Gear &amp; draughts'}</small>
        </button>
        <button data-action="descend" class="stair-button ${canDescend ? 'ready' : ''}" ${canDescend ? '' : ''}>
          <b>Descend ⇧</b>
          <small>${canDescend ? 'Enter next floor' : onStairs ? 'Defeat guardian' : 'Reach stair'}</small>
        </button>
      </div>
    </div>
  </div>`;
}

function wire() {
  app.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.action!;
      if (a === 'new') go('classes');
      else if (a === 'daily') begin('seeker', true);
      else if (a === 'quick-retry') begin(save.run?.player.classId ?? lastClass, save.run?.mode === 'daily');
      else if (a === 'continue' || a === 'resume' || a === 'game') go('game');
      else if (a === 'settings') {
        back = screen;
        go('settings');
      } else if (a === 'back') go(back);
      else if (a === 'descend' && save.run) {
        const prev = snapshotPrev(save.run);
        dispatchAction({ type: 'DESCEND', payload: {} }, prev);
      } else if (a === 'wait' && save.run) {
        const prev = snapshotPrev(save.run);
        dispatchAction({ type: 'MOVE', payload: { dx: 0, dy: 0 } }, prev);
      } else go(a);
    };
  });

  app.querySelectorAll<HTMLButtonElement>('[data-class]').forEach(
    (b) => (b.onclick = () => begin(b.dataset.class as ClassId)),
  );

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
    b.onclick = () => {
      if (!save.run) return;
      const prev = snapshotPrev(save.run);
      dispatchAction({ type: 'MOVE', payload: { dx: v[0], dy: v[1] } }, prev);
    };
  });

  // Direct tap-to-move / tap-to-attack on the dungeon canvas with live pointerdown preview
  const canvas = app.querySelector<HTMLCanvasElement>('canvas.dungeon');
  if (canvas && save.run && save.run.status === 'active') {
    const cellFromEvent = (ev: PointerEvent): Pos | null => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const x = Math.floor(((ev.clientX - rect.left) / rect.width) * save.run!.width);
      const y = Math.floor(((ev.clientY - rect.top) / rect.height) * save.run!.height);
      if (x < 0 || x >= save.run!.width || y < 0 || y >= save.run!.height) return null;
      return { x, y };
    };
    canvas.onpointerdown = (ev) => {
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
        const prev = snapshotPrev(save.run);
        dispatchAction({ type: 'MOVE', payload: { dx, dy } }, prev);
      } else if (dx === 0 && dy === 0) {
        if (tileAt(save.run, save.run.player) === 'stairs' && save.run.bossDefeated) {
          const prev = snapshotPrev(save.run);
          dispatchAction({ type: 'DESCEND', payload: {} }, prev);
        } else {
          const prev = snapshotPrev(save.run);
          dispatchAction({ type: 'MOVE', payload: { dx: 0, dy: 0 } }, prev);
        }
      } else {
        // Tap any direction relative to player for quick 1-step navigation
        const stepX = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
        const stepY = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
        const prev = snapshotPrev(save.run);
        dispatchAction({ type: 'MOVE', payload: { dx: stepX, dy: stepY } }, prev);
      }
    };
    canvas.onpointercancel = () => {
      previewPos = null;
      drawBoard();
    };
  }

  app.querySelectorAll<HTMLButtonElement>('[data-item]').forEach(
    (b) =>
      (b.onclick = () => {
        if (!save.run) return;
        const prev = snapshotPrev(save.run);
        dispatchAction({ type: 'USE_ITEM', payload: { index: Number(b.dataset.item) } }, prev);
      }),
  );

  app.querySelectorAll<HTMLButtonElement>('[data-talent]').forEach(
    (b) =>
      (b.onclick = () => {
        if (!save.run) return;
        const prev = snapshotPrev(save.run);
        dispatchAction({ type: 'CHOOSE_TALENT', payload: { index: Number(b.dataset.talent) } }, prev);
      }),
  );

  app.querySelectorAll<HTMLInputElement>('[data-setting]').forEach(
    (el) =>
      (el.onchange = () => {
        save.settings[el.dataset.setting as keyof AudioSettings] = el.checked;
        sound.settings = save.settings;
        persist();
        sound.unlock();
        sound.tone(220);
      }),
  );

  const seed = app.querySelector<HTMLInputElement>('[data-seed]');
  if (seed) seed.oninput = () => (seedText = seed.value.replace(/[^0-9]/g, '').slice(0, 10));
  const o = app.querySelector<HTMLSelectElement>('[data-oath]');
  if (o) o.onchange = () => (oath = o.value as typeof oath);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'game') {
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
    const prev = snapshotPrev(save.run);
    dispatchAction({ type: 'MOVE', payload: { dx: d[e.key][0], dy: d[e.key][1] } }, prev);
  }
});

addEventListener('resize', () => {
  if (screen === 'game' && save.run?.status === 'active') drawBoard();
});

Object.assign(window, {
  __ashen: {
    plan: () => save.run && planAction(save.run),
    state: () => save.run && structuredClone(save.run),
  },
});

registerPWA();
render();
