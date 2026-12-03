import './style.css';
import {
  STAGES,
  resolve,
  won,
  goalText,
  daily,
  validChain,
  emptyObjectives,
  type Cell,
  type Objectives,
} from './rules';
import { fresh, valid, type Save, type Active } from './session';
import { readStored, writeStored, registerPWA, Sound, defaultAudio } from './platform';
const KEY = 'ember-choir-save',
  app = document.querySelector<HTMLDivElement>('#app')!;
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
let view = 'home',
  paused = false,
  lesson = 0,
  message = '',
  result = { day: '', turns: 0 };
const today = () => new Date().toISOString().slice(0, 10),
  persist = () => writeStored(KEY, save),
  run = () => save.active!,
  stage = () => STAGES[run().stage];
const limit = () =>
  stage().limit +
  (run().loadout.includes('candle') ? 2 : 0) -
  (run().mode === 'endless' ? Math.min(3, Math.floor(run().chain / 12)) : 0);
const status = () =>
  won(stage(), run().objectives)
    ? 'won'
    : run().turns >= limit() || run().objectives.pressure >= 12
      ? 'lost'
      : 'playing';
const relics = ['chorister', 'spark', 'candle', 'ward'];
const relicText: Record<string, string> = {
  chorister: 'Long chains break one extra layer of armor or seal.',
  spark: 'Cleared embers relieve additional pressure.',
  candle: 'Adds two turns to every verse.',
  ward: 'Seals begin with one fewer layer.',
};
function makeRun(id: number, mode: Active['mode'], carry?: Active): Active {
  const loadout = mode === 'daily' ? ['chorister'] : [...save.equipped],
    cells = STAGES[id].cells.map((c) => (c ? { ...c } : null));
  if (loadout.includes('ward'))
    for (const c of cells) if (c?.kind === 'seal' && c.hp) c.hp = Math.max(1, c.hp - 1);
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
  };
}
function begin(mode: Active['mode'], id = 0) {
  save.active = makeRun(mode === 'daily' ? daily(today())[0] : id, mode);
  paused = false;
  view = 'play';
  message = 'Tap neighboring voices of one colour.';
  persist();
  render();
}
function art() {
  return `<svg class="art" viewBox="0 0 360 190" aria-hidden="true"><rect width="360" height="190" fill="#241239"/><circle cx="180" cy="92" r="76" fill="#ff3c9e" opacity=".28"/><path d="M19 169V84l26-23 27 23v85M288 169V84l27-23 26 23v85" fill="#54204f" stroke="#ffc548" stroke-width="3"/><path d="M74 170V89l49-51 49 51v81M188 170V89l49-51 49 51v81" fill="#39184c" stroke="#d7ff32" stroke-width="4"/><path d="M128 169c-31-40 24-57 8-89 45 21 24 37 44 48 10-35 42-49 31-91 74 67 46 109 23 132" fill="#ff3c9e" stroke="#ffc548" stroke-width="4"/><path d="M161 165c-17-23 15-37 16-57 22 17 10 35 27 39 5-16 13-27 21-33 10 30-7 45-11 51" fill="#d7ff32"/><g fill="#241239"><ellipse cx="166" cy="130" rx="4" ry="7"/><ellipse cx="197" cy="130" rx="4" ry="7"/></g></svg>`;
}
function face(c: Cell) {
  const shapes = {
    pink: 'M8 40L14 12 23 22 32 6 40 22 50 12 56 40Q54 59 32 59Q10 59 8 40',
    lime: 'M6 38L17 14 29 20 47 12 58 38 49 57 16 57Z',
    gold: 'M9 35L18 10 31 18 44 8 57 35 45 58 19 58Z',
    wild: 'M32 5L58 32 32 59 6 32Z',
  };
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${shapes[c.hue]}" fill="currentColor"/><g fill="#241239"><ellipse cx="23" cy="34" rx="3" ry="5"/><ellipse cx="41" cy="34" rx="3" ry="5"/><path d="M26 46Q32 51 38 46" fill="none" stroke="#241239" stroke-width="2"/></g></svg>`;
}
const home = '<button data-a="home">← SANCTUARY</button>';
function card(html: string) {
  app.innerHTML = `<main class="shell">${html}</main>`;
  bind();
}
function render() {
  document.documentElement.dataset.motion = save.reduced ? 'reduced' : 'full';
  if (view !== 'play' || paused || status() !== 'playing') sound.stop();
  else sound.resume();
  if (view === 'home')
    return card(
      `<section class="cover"><p class="eyebrow">TACTICAL COLOUR-CHAIN PUZZLE</p><h1>EMBER<br><i>CHOIR</i></h1>${art()}<p>Chain adjacent creatures of one colour, then Commit to meet the board goal.</p><button class="primary" data-a="new">Start the first board</button>${save.active ? `<button data-a="continue">CONTINUE VERSE <small>${save.active.mode === 'daily' ? save.active.day : 'VERSE ' + (save.active.stage + 1)}</small></button>` : ''}<nav><button data-a="map">THE 72 VERSES</button><button data-a="relics">RELIQUARY</button><button data-a="daily">DAILY REFRAIN</button><button data-a="endless">ENDLESS VIGIL</button><button data-a="stats">CHRONICLE</button><button data-a="settings">SETTINGS</button><button data-a="credits">CREDITS</button></nav><small>${save.stars.length}/72 verses restored · best vigil ${save.bestChain}</small></section>`,
    );
  if (view === 'learn')
    return card(
      `${home}<p class="eyebrow">THE FIRST HARMONY</p><h2>ONE COLOUR.<br>MANY VOICES.</h2>${art()}<p>Tap neighboring voices of one colour, then Commit. Wild runes can join that colour. Tap the last voice to step back. Seals and armor need repeat hits; marked goals matter more than a long chain.</p><div class="lesson">${[0, 1, 2].map((n) => `<button data-lesson="${n}" class="${n < lesson ? 'picked' : ''}" aria-label="Practice voice ${n + 1}">♪</button>`).join('')}</div><p>Practice: select these three voices in order.</p><button data-a="start" class="primary" ${lesson < 3 ? 'disabled' : ''}>ENTER THE FIRST VERSE</button>`,
    );
  if (view === 'map')
    return card(
      `${home}<p class="eyebrow">SIX CHAPTERS · DISTINCT OBJECTIVES</p><h2>THE HYMNAL</h2><div class="map">${STAGES.map((s) => `<button data-stage="${s.id}" ${s.id > save.unlocked ? 'disabled' : ''}><b>${s.id + 1}</b><small>${s.family}</small><i>${save.bestTurns[s.id] ? save.bestTurns[s.id] + ' turns' : '—'}</i></button>`).join('')}</div>`,
    );
  if (view === 'relics')
    return card(
      `${home}<p class="eyebrow">THREE SLOTS · A CHOICE OF GIFTS</p><h2>RELIQUARY</h2><p>${save.equipped.length}/3 fitted. A started verse keeps its loadout. Relics arrive after 12, 24 and 36 unique career victories.</p>${relics.map((r, i) => `<article class="relic"><h3>${r.toUpperCase()}</h3><p>${relicText[r]}</p><button data-r="${r}" ${!save.relics.includes(r) ? 'disabled' : ''}>${save.equipped.includes(r) ? 'UNEQUIP' : save.relics.includes(r) ? 'EQUIP' : `RESTORE ${i * 12} VERSES`}</button></article>`).join('')}`,
    );
  if (view === 'stats')
    return card(
      `${home}<p class="eyebrow">THE CHRONICLE</p><h2>LIGHT REMAINS.</h2><p>${save.wins} career victories · ${save.stars.length}/72 unique verses · best endless chain ${save.bestChain}</p><p>Daily best (${today()}): ${save.dailyBest[today()] ?? '—'} turns for four verses.</p><div class="map">${save.bestTurns.map((n, i) => `<span><b>${i + 1}</b><i>${n || '—'}</i></span>`).join('')}</div>`,
    );
  if (view === 'settings')
    return card(
      `${home}<p class="eyebrow">QUIET THE CATHEDRAL</p><h2>YOUR REFRAIN</h2><div class="settings">${[
        ['audio', 'Effects'],
        ['music', 'Choir tones'],
        ['reduced', 'Reduced motion'],
      ]
        .map(
          ([k, n]) =>
            `<button data-t="${k}" aria-pressed="${save[k as 'audio' | 'music' | 'reduced']}">${n} · ${save[k as 'audio' | 'music' | 'reduced'] ? 'ON' : 'OFF'}</button>`,
        )
        .join(
          '',
        )}</div><p>Progress stays on this device. Backgrounding pauses the verse and suspends the choir.</p>`,
    );
  if (view === 'credits')
    return card(
      `${home}${art()}<h2>EMBER CHOIR</h2><p>Original flame creatures, cathedral vectors, tile markers and synthesized choir. Visual research: Grindstone's vivid colour-chain readability; no reference art, levels or sounds are bundled.</p><p>Small Worlds · Game 26 · Offline · No ads or purchases.</p>`,
    );
  if (view === 'daily-result')
    return card(
      `${home}<p class="eyebrow">${result.day} · FOUR VERSES RESTORED</p><h2>DAILY REFRAIN<br>COMPLETE</h2>${art()}<p>${result.turns} turns · best ${save.dailyBest[result.day]}. Daily uses the starting relic and never unlocks career verses.</p><button data-a="daily" class="primary">REPEAT TODAY'S REFRAIN</button>`,
    );
  if (view === 'career-result')
    return card(
      `${home}<p class="eyebrow">ALL 72 VERSES RESTORED</p><h2>THE CHOIR<br>AWAKENS.</h2>${art()}<p>Refit your relics, improve your turn records, or keep the flame alive in the Endless Vigil.</p><button data-a="map">REVISIT THE HYMNAL</button><button data-a="endless" class="primary">ENDLESS VIGIL</button>`,
    );
  const a = run(),
    s = stage(),
    state = status();
  card(
    `<section class="play"><header><button data-a="pause" aria-label="Pause">Ⅱ</button><b>${s.title}<small>${a.mode === 'daily' ? `DAILY ${a.index + 1}/4 · ${a.day}` : a.mode === 'endless' ? `VIGIL ${a.chain + 1}` : `VERSE ${a.stage + 1}/72`} · ${s.family.toUpperCase()}</small></b><button data-a="home" aria-label="Sanctuary">⌂</button></header><section class="hud"><span>${goalText(s, a.objectives)}</span><span>${a.turns}/${limit()} TURNS${s.family === 'ember' ? ` · HEAT ${a.objectives.pressure}/12` : ''}</span></section><div class="board" aria-label="Choir board">${a.cells.map((c, i) => `<button data-cell="${i}" aria-label="${c ? c.hue + ' ' + c.kind : 'Empty'} ${i + 1}" class="${c ? c.hue + ' ' + c.kind : 'void'} ${a.path.includes(i) ? 'picked' : ''}" ${!c || state !== 'playing' || paused ? 'disabled' : ''}>${c ? face(c) : ''}${c && c.kind !== 'choir' ? `<small>${c.kind === 'seal' ? 'S' : c.kind === 'armor' ? 'A' : c.kind === 'rescue' ? 'R' : c.kind === 'ember' ? 'E' : c.kind === 'boss' ? 'B' : '↯'}${c.hp && c.hp > 1 ? c.hp : ''}</small>` : ''}</button>`).join('')}</div><p class="hint" role="status">${message || 'Link matching neighbors. Wilds join your colour.'}</p><div class="actions"><button data-a="undo" ${!a.path.length || paused || state !== 'playing' ? 'disabled' : ''}>BACKTRACK</button><button data-a="commit" class="primary" ${a.path.length < 2 || paused || state !== 'playing' ? 'disabled' : ''}>COMMIT ${a.path.length || ''}</button></div>${state !== 'playing' || paused ? `<section class="sheet" role="dialog"><p class="eyebrow">${paused ? 'VERSE PAUSED' : state === 'won' ? 'HARMONY RESTORED' : 'THE FLAME FADES'}</p><h2>${paused ? 'Hold the note.' : state === 'won' ? 'The verse rises.' : 'The ash remains.'}</h2><p>${paused ? 'Your board, selected path and loadout are saved.' : state === 'won' ? `${a.turns} turns · ${a.objectives.score} voices freed` : 'Try a different route, or refit a relic.'}</p><button class="primary" data-a="${paused ? 'resume' : state === 'won' ? 'claim' : 'retry'}">${paused ? 'RESUME' : state === 'won' ? 'CLAIM & CONTINUE' : 'SING AGAIN'}</button><button data-a="retry">RESTART VERSE</button><button data-a="home">SANCTUARY</button></section>` : ''}</section>`,
  );
}
function choose(i: number) {
  if (paused || status() !== 'playing' || !run().cells[i]) return;
  const p = run().path;
  if (p.at(-1) === i) p.pop();
  else if (p.includes(i)) run().path = p.slice(0, p.indexOf(i) + 1);
  else if (!p.length || validChain(run().cells, [...p, i])) p.push(i);
  else message = 'Choose a neighboring voice of the same colour.';
  sound.unlock();
  sound.tone(280 + run().path.length * 28, 0.08);
  persist();
  render();
}
function commit() {
  const a = run();
  if (paused || status() !== 'playing' || !validChain(a.cells, a.path)) return;
  const r = resolve(stage(), a.cells, a.path, a.loadout);
  a.cells = r.cells;
  for (const k of Object.keys(a.objectives) as (keyof Objectives)[])
    a.objectives[k] = Math.max(0, a.objectives[k] + r.gain[k]);
  a.turns++;
  a.path = [];
  message = r.message;
  persist();
  render();
}
function claim() {
  if (paused || status() !== 'won') return;
  const a = run();
  if (a.mode === 'career') {
    save.wins++;
    save.bestTurns[a.stage] = save.bestTurns[a.stage]
      ? Math.min(save.bestTurns[a.stage], a.turns)
      : a.turns;
    if (!save.stars.includes(a.stage)) save.stars.push(a.stage);
    save.unlocked = Math.max(save.unlocked, Math.min(71, a.stage + 1));
    for (const [i, r] of ['spark', 'candle', 'ward'].entries())
      if (save.stars.length >= (i + 1) * 12 && !save.relics.includes(r)) save.relics.push(r);
    if (a.stage === 71) {
      save.active = undefined;
      view = 'career-result';
    } else save.active = makeRun(a.stage + 1, 'career');
  } else if (a.mode === 'daily') {
    a.total += a.turns;
    a.index++;
    if (a.index === 4) {
      result = { day: a.day, turns: a.total };
      save.dailyBest[a.day] = Math.min(save.dailyBest[a.day] ?? Infinity, a.total);
      save.active = undefined;
      view = 'daily-result';
    } else save.active = makeRun(daily(a.day)[a.index], 'daily', a);
  } else {
    a.chain++;
    save.bestChain = Math.max(save.bestChain, a.chain);
    save.active = makeRun((a.stage + 17) % 72, 'endless', a);
  }
  message = 'A fresh verse awaits.';
  persist();
  render();
}
function bind() {
  app.querySelectorAll<HTMLButtonElement>('[data-a]').forEach(
    (b) =>
      (b.onclick = () => {
        sound.unlock();
        const a = b.dataset.a;
        if (a === 'new') {
          view = 'learn';
          lesson = 0;
        } else if (a === 'start') {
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
        } else if (a === 'resume') paused = false;
        else if (a === 'commit') {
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
          message = 'Try a different line.';
          persist();
        } else if (a === 'claim') {
          claim();
          return;
        } else if (a === 'home') {
          paused = false;
          view = 'home';
          persist();
        } else view = a!;
        render();
      }),
  );
  app
    .querySelectorAll<HTMLButtonElement>('[data-cell]')
    .forEach((b) => (b.onclick = () => choose(Number(b.dataset.cell))));
  app.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach(
    (b) =>
      (b.onclick = () => {
        const id = Number(b.dataset.stage);
        if (id <= save.unlocked) begin('career', id);
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-lesson]').forEach(
    (b) =>
      (b.onclick = () => {
        if (Number(b.dataset.lesson) === lesson) lesson++;
        render();
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-t]').forEach(
    (b) =>
      (b.onclick = () => {
        const k = b.dataset.t as 'audio' | 'music' | 'reduced';
        save[k] = !save[k];
        sound.settings = { music: save.music, sfx: save.audio, reducedMotion: save.reduced };
        persist();
        render();
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-r]').forEach(
    (b) =>
      (b.onclick = () => {
        const r = b.dataset.r!;
        if (!save.relics.includes(r)) return;
        if (save.equipped.includes(r)) save.equipped = save.equipped.filter((v) => v !== r);
        else if (save.equipped.length < 3) save.equipped.push(r);
        persist();
        render();
      }),
  );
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
