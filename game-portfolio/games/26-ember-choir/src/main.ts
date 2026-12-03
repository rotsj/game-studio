import './style.css';
import {
  W,
  H,
  STAGES,
  resolve,
  won,
  goalText,
  daily,
  validChain,
  neighbors,
  objectiveKey,
  emptyObjectives,
  type Cell,
  type Kind,
  type Objectives,
} from './rules';
import { fresh, valid, type Save, type Active } from './session';
import { readStored, writeStored, registerPWA, Sound, defaultAudio } from './platform';

const KEY = 'ember-choir-save';
const app = document.querySelector<HTMLDivElement>('#app')!;
const save = readStored<Save>(
  KEY,
  () => ({ ...fresh(), reduced: defaultAudio().reducedMotion }),
  valid,
);
const sound = new Sound(
  { music: save.music, sfx: save.audio, reducedMotion: save.reduced },
  [164.81, 220, 261.63, 329.63],
  'triangle',
);

let view = 'home';
let paused = false;
let onboardDismissed = false;
let message = '';
let result = { day: '', turns: 0 };
let dragging = false;
let dragMoved = false;

const today = () => new Date().toISOString().slice(0, 10);
const persist = () => writeStored(KEY, save);
const run = () => save.active!;
const stage = () => STAGES[run().stage];

const limit = () =>
  stage().limit +
  (run().loadout.includes('candle') ? 2 : 0) +
  (run().bonusTurns ?? 0) -
  (run().mode === 'endless' ? Math.min(3, Math.floor(run().chain / 12)) : 0);

const status = () =>
  won(stage(), run().objectives)
    ? 'won'
    : run().turns >= limit() || run().objectives.pressure >= 12
      ? 'lost'
      : 'playing';

const relics = ['chorister', 'spark', 'candle', 'ward'] as const;
const relicLetter: Record<string, string> = {
  chorister: 'C',
  spark: 'S',
  candle: 'K',
  ward: 'W',
};
const relicText: Record<string, string> = {
  chorister: 'Chains of 4+ break an extra layer of armor or seal.',
  spark: 'Cleared embers relieve additional furnace pressure.',
  candle: 'Adds two turns to every verse.',
  ward: 'Seals begin with one fewer layer.',
};

function makeRun(id: number, mode: Active['mode'], carry?: Active): Active {
  const loadout = mode === 'daily' ? ['chorister'] : [...save.equipped];
  const cells = STAGES[id].cells.map((c) => (c ? { ...c } : null));
  if (loadout.includes('ward')) {
    for (const c of cells) if (c?.kind === 'seal' && c.hp) c.hp = Math.max(1, c.hp - 1);
  }
  return {
    stage: id,
    cells,
    objectives: emptyObjectives(),
    turns: 0,
    mode,
    loadout,
    day: carry?.day ?? today(),
    index: carry?.index ?? 0,
    total: carry?.total ?? 0,
    chain: carry?.chain ?? 0,
    path: [],
    resonance: 0,
    bonusTurns: 0,
  };
}

function begin(mode: Active['mode'], id = 0) {
  save.active = makeRun(mode === 'daily' ? daily(today())[0] : id, mode);
  paused = false;
  onboardDismissed = false;
  view = 'play';
  message = '';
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
  return `<svg class="art" viewBox="0 0 360 190" aria-hidden="true">
    <rect width="360" height="190" fill="#171219"/>
    <circle cx="180" cy="95" r="76" fill="#261e29" stroke="#0e0a10" stroke-width="4"/>
    <circle cx="180" cy="95" r="64" fill="none" stroke="#38bdf8" stroke-width="1.5" opacity="0.5"/>
    <path d="M24 176V84l28-26 28 26v92M280 176V84l28-26 28 26v92" fill="#261e29" stroke="#0e0a10" stroke-width="3"/>
    <path d="M78 176V92l48-52 48 52v84M186 176V92l48-52 48 52v84" fill="#261e29" stroke="#38bdf8" stroke-width="2" opacity="0.65"/>
    <path d="M132 172c-28-40 24-56 8-88 42 20 22 38 40 48 10-34 40-48 30-88 70 64 44 106 22 128Z" fill="#f43f5e" stroke="#0e0a10" stroke-width="4" stroke-linejoin="round"/>
    <path d="M162 168c-16-22 14-36 16-56 20 16 10 34 26 38 4-16 12-26 20-32 10 28-6 44-10 50Z" fill="#38bdf8" stroke="#0e0a10" stroke-width="3" stroke-linejoin="round"/>
    <path d="M180 42L190 62L180 82L170 62Z" fill="#f7f0e6" stroke="#0e0a10" stroke-width="2.5"/>
    <g fill="#171219">
      <ellipse cx="168" cy="134" rx="4" ry="7"/>
      <ellipse cx="195" cy="134" rx="4" ry="7"/>
    </g>
  </svg>`;
}

function face(c: Cell) {
  if (c.hue === 'wild') {
    return `<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 6L56 32L32 58L8 32Z" fill="#261e29" stroke="#0e0a10" stroke-width="3"/>
      <path d="M32 6L56 32L32 32Z" fill="#38bdf8"/>
      <path d="M32 6L8 32L32 32Z" fill="#f43f5e"/>
      <path d="M32 58L56 32L32 32Z" fill="#f7f0e6"/>
      <path d="M32 58L8 32L32 32Z" fill="#38bdf8" opacity="0.7"/>
      <circle cx="32" cy="32" r="7" fill="#171219" stroke="#f7f0e6" stroke-width="2"/>
    </svg>`;
  }
  const shapes: Record<'pink' | 'lime' | 'gold', string> = {
    pink: 'M12 44C10 28 20 14 32 7C44 14 54 28 52 44Q48 58 32 58Q16 58 12 44Z',
    lime: 'M32 7L54 26L46 56L18 56L10 26Z',
    gold: 'M32 6L40 20L56 22L46 36L50 54L32 47L14 54L18 36L8 22L24 20Z',
  };
  return `<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true">
    <path d="${shapes[c.hue]}" fill="currentColor" stroke="#0e0a10" stroke-width="3" stroke-linejoin="round"/>
    <g fill="#171219">
      <ellipse cx="24" cy="34" rx="3" ry="5"/>
      <ellipse cx="40" cy="34" rx="3" ry="5"/>
      <path d="M26 45Q32 50 38 45" fill="none" stroke="#171219" stroke-width="2.5" stroke-linecap="round"/>
    </g>
  </svg>`;
}

function chainPreviewText(a: Active): string {
  if (a.path.length === 0) return 'DRAG OR TAP ADJACENT';
  if (a.path.length === 1) return 'LINK 1+ MORE VOICE';
  const s = stage();
  const hasArmorOrBoss = a.path.some(
    (i) => a.cells[i]?.kind === 'armor' || a.cells[i]?.kind === 'rescue' || a.cells[i]?.kind === 'boss',
  );
  if (hasArmorOrBoss && a.path.length < 3) return '3+ NEEDED FOR TARGET';
  const sim = resolve(s, a.cells, a.path, a.loadout);
  const key = objectiveKey(s);
  const gained = sim.gain[key];
  if (gained > 0) return `+${gained} ${key.toUpperCase()}`;
  if (a.path.length >= 4) return 'CRESCENDO (+2 RES)';
  if (a.path.length === 3) return 'HARMONY (+1 RES)';
  return 'COMMIT HARMONY';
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
    <polyline points="${pts}" fill="none" stroke="#0e0a10" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${pts}" fill="none" stroke="#f7f0e6" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

function ghostHandHtml(guide: number[]) {
  if (guide.length < 2) return '';
  const p0 = cellCenterPct(guide[0]);
  const p1 = cellCenterPct(guide[1]);
  const p2 = cellCenterPct(guide[2] ?? guide[1]);
  const style = `--gx0:${p0.x}%;--gy0:${p0.y}%;--gx1:${p1.x}%;--gy1:${p1.y}%;--gx2:${p2.x}%;--gy2:${p2.y}%;`;
  return `<svg class="ghost-hand" style="${style}" viewBox="0 0 36 36" aria-hidden="true">
    <circle cx="15" cy="11" r="7" fill="none" stroke="#38bdf8" stroke-width="2" opacity="0.7"/>
    <path d="M13 10v13l-3-3a2 2 0 0 0-3 3l7 8h11l2-10a2 2 0 0 0-2-2h-7V10a2.5 2.5 0 0 0-5 0Z" fill="#f7f0e6" stroke="#0e0a10" stroke-width="2" stroke-linejoin="round"/>
  </svg>`;
}

function crownsFor(turns: number, maxTurns: number): number {
  const ratio = turns / Math.max(1, maxTurns);
  if (ratio <= 0.65) return 3;
  if (ratio <= 0.85) return 2;
  return 1;
}

function nearMissReason(a: Active, s: ReturnType<typeof stage>, maxTurns: number): string {
  const key = objectiveKey(s);
  const remaining = Math.max(0, s.goal - a.objectives[key]);
  if (a.objectives.pressure >= 12) return 'Furnace pressure reached 12/12.';
  if (remaining === 1) return `Just 1 ${key.replace(/s$/, '')} short at ${maxTurns}/${maxTurns} turns.`;
  return `${remaining} ${key} remaining at ${maxTurns}/${maxTurns} turns.`;
}

const homeBtn = '<button data-a="home">← SANCTUARY</button>';

function card(html: string) {
  app.innerHTML = `<main class="shell">${html}</main>`;
  bind();
}

function render() {
  document.documentElement.dataset.motion = save.reduced ? 'reduced' : 'full';
  if (view !== 'play' || paused || status() !== 'playing') sound.stop();
  else sound.resume();

  if (view === 'home') {
    return card(
      `<section class="cover">
        <p class="eyebrow">STAINED GLASS &amp; CINDER CATHEDRAL</p>
        <h1>EMBER<br><i>CHOIR</i></h1>
        ${art()}
        <div class="cover-actions">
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
        <small>${save.stars.length}/72 verses · best vigil ${save.bestChain}</small>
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
            <h3>${r.toUpperCase()}</h3>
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
          ['music', 'Choir tones'],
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
      <p>Stained Glass &amp; Cinder Cathedral puzzle. Original vectors, leaded-glass tiles, and synthesized WebAudio choir.</p>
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

  const a = run();
  const s = stage();
  const state = status();
  const maxTurns = limit();
  const turnsLeft = Math.max(0, maxTurns - a.turns);
  const res = a.resonance ?? 0;
  const showGuide =
    !onboardDismissed && a.stage === 0 && a.turns === 0 && a.path.length === 0 && state === 'playing' && !paused;
  const guide = showGuide ? findGuideChain(a.cells, s.family) : [];
  const crowns = state === 'won' ? crownsFor(a.turns, maxTurns) : 0;
  const bonusScore = state === 'won' ? turnsLeft * 120 + a.objectives.score * 25 : 0;

  card(
    `<section class="play">
      <div class="crest-top">
        <header class="crest-header">
          <button class="icon-btn" data-a="pause" aria-label="Pause">Ⅱ</button>
          <div class="crest-title">
            <b>${s.title}</b>
            <small>${
              a.mode === 'daily'
                ? `DAILY ${a.index + 1}/4`
                : a.mode === 'endless'
                  ? `VIGIL ${a.chain + 1}`
                  : `VERSE ${a.stage + 1}/72`
            } · ${s.family.toUpperCase()}</small>
          </div>
          <button class="icon-btn" data-a="home" aria-label="Sanctuary">⌂</button>
        </header>
        <section class="crest-hud" aria-label="Objective and relics">
          <div class="crest-metrics">
            <span class="metric-goal">${goalText(s, a.objectives)}</span>
            <span class="metric-turns ${turnsLeft <= 3 ? 'danger' : ''}">${a.turns}/${maxTurns} TURNS</span>
            ${s.family === 'ember' ? `<span class="metric-heat">HEAT ${a.objectives.pressure}/12</span>` : ''}
          </div>
          <div class="crest-right">
            <div class="resonance-pips" aria-label="Resonance ${res} of 3" title="Resonance">
              ${[0, 1, 2]
                .map((p) => `<span class="res-pip ${p < res ? (res >= 3 ? 'surge' : 'lit') : ''}"></span>`)
                .join('')}
            </div>
            <div class="relic-medallions" aria-label="Equipped relics">
              ${[0, 1, 2]
                .map((idx) => {
                  const r = a.loadout[idx];
                  return `<span class="medallion ${r ? 'active' : ''}">${r ? relicLetter[r] : '·'}</span>`;
                })
                .join('')}
            </div>
          </div>
        </section>
      </div>

      <div class="board-wrap">
        <div class="board" aria-label="Choir board">
          ${a.cells
            .map((c, i) => {
              const stepIdx = a.path.indexOf(i);
              const isGuide = guide.includes(i);
              return `<button data-cell="${i}" aria-label="${c ? c.hue + ' ' + c.kind : 'Empty'} ${i + 1}" class="${
                c ? c.hue + ' ' + c.kind : 'void'
              } ${stepIdx !== -1 ? 'picked' : ''} ${isGuide ? 'guide-cell' : ''}" ${
                !c || state !== 'playing' || paused ? 'disabled' : ''
              }>${c ? face(c) : ''}${
                stepIdx !== -1 ? `<small class="step-badge">${stepIdx + 1}</small>` : ''
              }${
                c && c.kind !== 'choir'
                  ? `<small class="spec">${
                      c.kind === 'seal'
                        ? 'S'
                        : c.kind === 'armor'
                          ? 'A'
                          : c.kind === 'rescue'
                            ? 'R'
                            : c.kind === 'ember'
                              ? 'E'
                              : c.kind === 'boss'
                                ? 'B'
                                : '↯'
                    }${c.hp && c.hp > 1 ? c.hp : ''}</small>`
                  : ''
              }</button>`;
            })
            .join('')}
        </div>
        ${chainSvg(a.path)}
        ${showGuide ? ghostHandHtml(guide) : ''}
      </div>

      <div class="commit-dock ${a.path.length ? '' : 'solo'}">
        ${
          a.path.length
            ? `<button data-a="undo" ${paused || state !== 'playing' ? 'disabled' : ''}>BACKTRACK</button>`
            : ''
        }
        <button data-a="commit" class="commit-pill ${
          a.path.length >= 2 ? 'primary ready-accent' : ''
        }" ${a.path.length < 2 || paused || state !== 'playing' ? 'disabled' : ''}>
          <span class="chain-count">${a.path.length >= 2 ? `COMMIT ${a.path.length}` : a.path.length === 1 ? '1 SELECTED' : 'EMBER CHOIR'}</span>
          <span class="chain-preview">${message && a.path.length === 0 ? message : chainPreviewText(a)}</span>
        </button>
      </div>

      ${
        state !== 'playing' || paused
          ? `<section class="sheet" role="dialog" aria-modal="true">
              <p class="eyebrow">${
                paused ? 'VERSE PAUSED' : state === 'won' ? 'HARMONY RESTORED' : 'THE FLAME FADES'
              }</p>
              <h2>${paused ? 'Hold the note.' : state === 'won' ? 'The verse rises.' : 'Just out of reach.'}</h2>
              ${
                state === 'won'
                  ? `<div class="crown-row" aria-label="${crowns} of 3 crowns">${[1, 2, 3]
                      .map((n) => `<span class="crown ${n <= crowns ? 'earned' : 'empty'}">★</span>`)
                      .join('')}</div>`
                  : ''
              }
              <p>${
                paused
                  ? 'Your board, chain, and relics are saved.'
                  : state === 'won'
                    ? `${a.turns}/${maxTurns} turns · +${bonusScore} leftover bonus`
                    : nearMissReason(a, s, maxTurns)
              }</p>
              <button class="primary ready-accent" data-a="${
                paused ? 'resume' : state === 'won' ? 'claim' : 'retry'
              }">${paused ? 'RESUME' : state === 'won' ? 'CLAIM & CONTINUE' : 'SING AGAIN'}</button>
              <button data-a="retry">RESTART VERSE</button>
              <button data-a="home">SANCTUARY</button>
            </section>`
          : ''
      }
    </section>`,
  );
}

function syncSelectionUI() {
  const a = run();
  const state = status();
  app.querySelectorAll<HTMLButtonElement>('[data-cell]').forEach((btn) => {
    const idx = Number(btn.dataset.cell);
    const stepIdx = a.path.indexOf(idx);
    btn.classList.remove('guide-cell');
    btn.classList.toggle('picked', stepIdx !== -1);
    const existingBadge = btn.querySelector('.step-badge');
    if (stepIdx !== -1) {
      if (existingBadge) existingBadge.textContent = String(stepIdx + 1);
      else {
        const badge = document.createElement('small');
        badge.className = 'step-badge';
        badge.textContent = String(stepIdx + 1);
        btn.appendChild(badge);
      }
    } else if (existingBadge) {
      existingBadge.remove();
    }
  });

  const wrap = app.querySelector<HTMLElement>('.board-wrap');
  if (wrap) {
    wrap.querySelectorAll('.chain-overlay, .ghost-hand').forEach((n) => n.remove());
    if (a.path.length >= 2) wrap.insertAdjacentHTML('beforeend', chainSvg(a.path));
  }

  const dock = app.querySelector<HTMLElement>('.commit-dock');
  if (dock) {
    dock.className = `commit-dock ${a.path.length ? '' : 'solo'}`;
    dock.innerHTML = `${
      a.path.length
        ? `<button data-a="undo" ${paused || state !== 'playing' ? 'disabled' : ''}>BACKTRACK</button>`
        : ''
    }<button data-a="commit" class="commit-pill ${
      a.path.length >= 2 ? 'primary ready-accent' : ''
    }" ${a.path.length < 2 || paused || state !== 'playing' ? 'disabled' : ''}>
      <span class="chain-count">${a.path.length >= 2 ? `COMMIT ${a.path.length}` : a.path.length === 1 ? '1 SELECTED' : 'EMBER CHOIR'}</span>
      <span class="chain-preview">${message && a.path.length === 0 ? message : chainPreviewText(a)}</span>
    </button>`;
    const undoBtn = dock.querySelector<HTMLButtonElement>('[data-a="undo"]');
    if (undoBtn) {
      undoBtn.onclick = () => {
        sound.unlock();
        run().path.pop();
        persist();
        render();
      };
    }
    const commitBtn = dock.querySelector<HTMLButtonElement>('[data-a="commit"]');
    if (commitBtn) {
      commitBtn.onclick = () => {
        sound.unlock();
        commit();
      };
    }
  }
}

function choose(i: number, fromDrag = false) {
  if (paused || status() !== 'playing' || !run().cells[i]) return;
  onboardDismissed = true;
  message = '';
  const p = run().path;
  if (p.at(-1) === i) {
    if (!fromDrag) p.pop();
    else return;
  } else if (p.includes(i)) {
    run().path = p.slice(0, p.indexOf(i) + 1);
  } else if (!p.length || validChain(run().cells, [...p, i])) {
    p.push(i);
  } else if (!fromDrag) {
    message = 'ADJACENT SAME-COLOR ONLY';
  } else {
    return;
  }
  sound.unlock();
  const semitone = Math.max(0, run().path.length - 1);
  sound.tone(261.63 * Math.pow(2, semitone / 12), 0.09, 0.065);
  persist();
  syncSelectionUI();
}

function commit() {
  const a = run();
  if (paused || status() !== 'playing' || !validChain(a.cells, a.path)) return;
  const chainLen = a.path.length;
  const r = resolve(stage(), a.cells, a.path, a.loadout);
  a.cells = r.cells;
  for (const k of Object.keys(a.objectives) as (keyof Objectives)[]) {
    a.objectives[k] = Math.max(0, a.objectives[k] + r.gain[k]);
  }
  a.turns++;
  a.path = [];

  // Resonance combo & risk-reward tension
  let res = a.resonance ?? 0;
  const key = objectiveKey(stage());
  if (chainLen >= 4) res += 2;
  else if (chainLen === 3) res += 1;
  else if (r.gain[key] === 0) res = 0;

  if (res >= 3) {
    a.resonance = res - 3;
    a.bonusTurns = (a.bonusTurns ?? 0) + 1;
    if (stage().family === 'ember') a.objectives.pressure = Math.max(0, a.objectives.pressure - 1);
    message = 'SURGE! +1 BONUS TURN';
    sound.chord([329.63, 440, 523.25, 659.25], 0.28, 0.05);
  } else {
    a.resonance = res;
    message = '';
    sound.chord([261.63, 329.63, 392.0], 0.18, 0.045);
  }

  const nextState = status();
  if (nextState === 'won') {
    sound.chord([261.63, 329.63, 392.0, 523.25], 0.3, 0.055);
  } else if (nextState === 'lost') {
    sound.chord([220, 196, 164.81], 0.32, 0.05);
  }

  persist();
  render();
}

function claim() {
  if (paused || status() !== 'won') return;
  const a = run();
  const c = crownsFor(a.turns, limit());
  const bonus = Math.max(0, limit() - a.turns) * 120 + a.objectives.score * 25;
  save.totalScore = (save.totalScore ?? 0) + bonus;

  if (a.mode === 'career') {
    save.wins++;
    save.bestTurns[a.stage] = save.bestTurns[a.stage]
      ? Math.min(save.bestTurns[a.stage], a.turns)
      : a.turns;
    save.crowns ??= Array(72).fill(0);
    save.crowns[a.stage] = Math.max(save.crowns[a.stage] ?? 0, c);
    if (!save.stars.includes(a.stage)) save.stars.push(a.stage);
    save.unlocked = Math.max(save.unlocked, Math.min(71, a.stage + 1));
    for (const [i, r] of ['spark', 'candle', 'ward'].entries()) {
      if (save.stars.length >= (i + 1) * 12 && !save.relics.includes(r)) save.relics.push(r);
    }
    if (a.stage === 71) {
      save.active = undefined;
      view = 'career-result';
    } else {
      save.active = makeRun(a.stage + 1, 'career');
    }
  } else if (a.mode === 'daily') {
    a.total += a.turns;
    a.index++;
    if (a.index === 4) {
      result = { day: a.day, turns: a.total };
      save.dailyBest[a.day] = Math.min(save.dailyBest[a.day] ?? Infinity, a.total);
      save.active = undefined;
      view = 'daily-result';
    } else {
      save.active = makeRun(daily(a.day)[a.index], 'daily', a);
    }
  } else {
    a.chain++;
    save.bestChain = Math.max(save.bestChain, a.chain);
    save.active = makeRun((a.stage + 17) % 72, 'endless', a);
  }
  message = '';
  persist();
  render();
}

function bind() {
  app.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) => {
    b.onclick = () => {
      sound.unlock();
      const a = b.dataset.a;
      if (a === 'new') {
        begin('career');
        return;
      } else if (a === 'continue' && save.active) {
        view = 'play';
        paused = false;
      } else if (a === 'daily') {
        begin('daily');
        return;
      } else if (a === 'endless') {
        begin('endless');
        return;
      } else if (a === 'pause') {
        paused = true;
        persist();
      } else if (a === 'resume') {
        paused = false;
      } else if (a === 'commit') {
        commit();
        return;
      } else if (a === 'undo') {
        run().path.pop();
        persist();
      } else if (a === 'retry') {
        const old = run();
        save.active =
          old.mode === 'endless' ? makeRun(0, 'endless') : makeRun(old.stage, old.mode, old);
        paused = false;
        message = '';
        persist();
      } else if (a === 'claim') {
        claim();
        return;
      } else if (a === 'home') {
        paused = false;
        view = 'home';
        persist();
      } else {
        view = a!;
      }
      render();
    };
  });

  const board = app.querySelector<HTMLElement>('.board');
  if (board) {
    board.onpointerdown = (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-cell]');
      if (!btn || btn.disabled) return;
      onboardDismissed = true;
      app.querySelectorAll('.ghost-hand').forEach((n) => n.remove());
      app.querySelectorAll('.guide-cell').forEach((n) => n.classList.remove('guide-cell'));
      btn.classList.add('pressing');
      dragging = true;
      dragMoved = false;
    };
    board.onpointermove = (e) => {
      if (!dragging) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const btn = el?.closest<HTMLButtonElement>('[data-cell]');
      if (!btn || btn.disabled) return;
      const idx = Number(btn.dataset.cell);
      if (run().path.at(-1) !== idx) {
        dragMoved = true;
        choose(idx, true);
      }
    };
    const endDrag = () => {
      dragging = false;
      app.querySelectorAll('.pressing').forEach((n) => n.classList.remove('pressing'));
    };
    board.onpointerup = endDrag;
    board.onpointercancel = endDrag;
  }

  app.querySelectorAll<HTMLButtonElement>('[data-cell]').forEach((b) => {
    b.onclick = () => {
      if (dragMoved) {
        dragMoved = false;
        return;
      }
      choose(Number(b.dataset.cell));
    };
  });

  app.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((b) => {
    b.onclick = () => {
      const id = Number(b.dataset.stage);
      if (id <= save.unlocked) begin('career', id);
    };
  });

  app.querySelectorAll<HTMLButtonElement>('[data-t]').forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.t as 'audio' | 'music' | 'reduced';
      save[k] = !save[k];
      sound.settings = { music: save.music, sfx: save.audio, reducedMotion: save.reduced };
      persist();
      render();
    };
  });

  app.querySelectorAll<HTMLButtonElement>('[data-r]').forEach((b) => {
    b.onclick = () => {
      const r = b.dataset.r!;
      if (!save.relics.includes(r)) return;
      if (save.equipped.includes(r)) save.equipped = save.equipped.filter((v) => v !== r);
      else if (save.equipped.length < 3) save.equipped.push(r);
      persist();
      render();
    };
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && view === 'play') {
    paused = true;
    persist();
    render();
  }
});

addEventListener('pagehide', () => {
  persist();
  sound.stop();
});

Object.assign(window as unknown as Record<string, unknown>, {
  __choir: {
    state: () => structuredClone({ view, paused, save, status: view === 'play' ? status() : null }),
  },
});

registerPWA();
render();
