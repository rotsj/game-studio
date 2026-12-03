import './style.css';
import {
  STAGES,
  stage,
  freshBoard,
  daily,
  apply,
  legalActions,
  type Stage,
  type Board,
  type Action,
} from './rules';
import { fresh, valid, type Mode, type Active } from './session';
import { readStored, writeStored, Sound, registerPWA } from './platform';
const save = readStored('junction-bloom-save', fresh, valid),
  root = document.querySelector<HTMLDivElement>('#app')!;
const sound = new Sound(
  { music: save.music, sfx: save.sfx, reducedMotion: save.reduced },
  [196, 246.94, 293.66, 392, 329.63],
  'triangle',
);
let view = 'home',
  paused = false,
  msg = '',
  lesson = 0,
  practice = freshBoard(),
  dailyResult = { day: '', total: 0 };
const put = () => writeStored('junction-bloom-save', save),
  today = () => new Date().toISOString().slice(0, 10),
  active = () => save.active!;
const button = (a: string, t: string, c = '') => `<button class="${c}" data-a="${a}">${t}</button>`;
const home = () => button('home', 'RETURN TO STATION', 'back');
const art = () =>
  `<svg class="hero" viewBox="0 0 360 200" aria-hidden="true"><rect width="360" height="200" fill="#b9e8e4"/><circle cx="290" cy="42" r="24" fill="#f4c64e"/><path d="M0 137L79 48 164 129 244 60 360 144V200H0Z" fill="#4e8d62"/><path d="M0 164Q90 120 170 166Q251 204 360 150" fill="none" stroke="#fff3d4" stroke-width="18"/><path d="M0 164Q90 120 170 166Q251 204 360 150" fill="none" stroke="#253c45" stroke-width="5"/><g transform="translate(114 116) rotate(8)"><rect x="0" y="0" width="106" height="43" rx="8" fill="#db5038" stroke="#253c45" stroke-width="4"/><path d="M14 0V-24H58V0M80 0V-15H94V0" fill="#db5038" stroke="#253c45" stroke-width="4"/><path d="M22-17H48V-2H22Z" fill="#b9e8e4"/><circle cx="23" cy="44" r="10" fill="#253c45"/><circle cx="81" cy="44" r="10" fill="#253c45"/><path d="M23 44H81" stroke="#fff3d4" stroke-width="4"/><path d="M4 13H99" stroke="#f4c64e" stroke-width="5"/></g><path d="M199 87Q181 68 198 61Q218 53 207 38" fill="none" stroke="#fff3d4" stroke-width="11"/></svg>`;
function make(id: number, mode: Mode, carry?: Active): Active {
  return {
    stage: id,
    mode,
    board: freshBoard(stage(id)),
    day: carry?.day ?? today(),
    index: carry?.index ?? 0,
    streak: carry?.streak ?? 0,
    total: carry?.total ?? 0,
  };
}
function start(mode: Mode, id = 0) {
  save.active = make(mode === 'daily' ? daily(today())[0] : id, mode);
  paused = false;
  view = 'play';
  msg = 'Dispatch one edge, then set the points at your junction.';
  put();
  render();
}
function action(a: Action) {
  if (paused || view !== 'play') return;
  const q = active(),
    r = apply(stage(q.stage), q.board, a);
  q.board = r.board;
  msg = r.message;
  put();
  sound.unlock();
  sound.tone(a.kind === 'toggle' ? 392 : r.loss ? 110 : 293.66, 0.14);
  render();
}
function claim() {
  const a = active(),
    b = a.board;
  if (!b.won) return;
  if (a.mode === 'career') {
    save.best[a.stage] = save.best[a.stage] ? Math.min(save.best[a.stage], b.moves) : b.moves;
    save.wins = save.best.filter((n) => n > 0).length;
    save.unlocked = Math.max(save.unlocked, Math.min(47, a.stage + 1));
    for (const f of ['crossing', 'order', 'bridge', 'depot', 'branch', 'turns'])
      if (
        STAGES.filter((s) => s.family === f).every((s) => save.best[s.id] > 0) &&
        !save.badges.includes(f)
      )
        save.badges.push(f);
    if (a.stage === 47) {
      save.active = undefined;
      view = 'ending';
    } else save.active = make(a.stage + 1, 'career');
  } else if (a.mode === 'daily') {
    a.total += b.moves;
    a.index++;
    if (a.index === 4) {
      dailyResult = { day: a.day, total: a.total };
      save.daily[a.day] = Math.min(save.daily[a.day] ?? Infinity, a.total);
      save.active = undefined;
      view = 'daily-result';
    } else save.active = make(daily(a.day)[a.index], 'daily', a);
  } else {
    a.streak++;
    save.endlessBest = Math.max(save.endlessBest, a.streak);
    save.active = make((a.stage + 11) % 48, 'endless', a);
  }
  msg = 'A fresh timetable is ready.';
  put();
  render();
}
const words: Record<string, string> = {
  crossing: 'CROSS',
  red: 'RED',
  cream: 'CREAM',
  bell: 'BELL',
  bridge: 'BRIDGE',
  seed: 'SEEDS',
  depot: 'DEPOT',
  stamp: 'STAMP',
};
function diagram(s: Stage, b: Board) {
  const pos = (id: string) => s.nodes.find((n) => n.id === id)!;
  const icons: Record<string, string> = {
    start: 'S',
    junction: '',
    goal: 'GO',
    seed: 'SD',
    depot: 'D',
    bell: 'B',
    bridge: 'BR',
    red: 'R',
    cream: 'C',
    crossing: 'X',
    stamp: 'ST',
    track: '·',
  };
  return `<svg class="graph" viewBox="0 0 340 335" role="img" aria-label="Directed rail network and train location"><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5 0 10Z" fill="#253c45"/></marker></defs>${s.edges
    .map((e) => {
      const a = pos(e.from),
        z = pos(e.to),
        chosen = e.lever !== undefined && b.levers[e.lever] === e.value;
      return `<path d="M${a.x + 10} ${a.y}L${z.x + 10} ${z.y}" stroke="${chosen ? '#db5038' : '#648b83'}" stroke-width="${chosen ? 5 : 3}" fill="none" marker-end="url(#arrow)"/>`;
    })
    .join('')}${s.nodes
    .map((n) => {
      const here = n.id === b.node,
        visited = b.history.includes(n.id);
      return `<g class="node ${here ? 'current' : ''}"><circle cx="${n.x + 10}" cy="${n.y}" r="${here ? 14 : 11}" fill="${here ? '#db5038' : n.kind === 'red' ? '#edb08b' : visited ? '#a4cf87' : '#fff3d4'}" stroke="#253c45" stroke-width="2"/><text x="${n.x + 10}" y="${n.y + 4}" fill="${here ? '#fff3d4' : '#253c45'}">${n.kind === 'junction' ? n.label : (icons[n.kind] ?? '·')}</text>${n.kind !== 'junction' ? `<text class="node-label" x="${n.x + 10}" y="${n.y < 30 ? n.y + 25 : n.y - 16}">${n.label}</text>` : ''}</g>`;
    })
    .join('')}</svg>`;
}
function render() {
  document.documentElement.dataset.motion = save.reduced ? 'reduced' : 'full';
  if (view === 'play' && !paused && !active().board.failure && !active().board.won) sound.resume();
  else sound.stop();
  const content =
    view === 'home'
      ? cover()
      : view === 'lesson'
        ? tutorial()
        : view === 'map'
          ? map()
          : view === 'settings'
            ? settings()
            : view === 'ledger'
              ? ledger()
              : view === 'credits'
                ? credits()
                : view === 'ending'
                  ? `${home()}<p class="eyebrow">ALL 48 TIMETABLES KEPT</p><h1>THE LINE<br>IN BLOOM.</h1>${art()}<p>Six route books completed. Improve your dispatch records, keep a daily timetable, or continue in the Endless Line.</p>${button('endless', 'KEEP THE LINE RUNNING', 'primary')}`
                  : view === 'daily-result'
                    ? `${home()}<p class="eyebrow">${dailyResult.day} · FOUR SERVICES</p><h2>DAILY TIMETABLE<br>STAMPED.</h2>${art()}<p>${dailyResult.total} total beats · best ${save.daily[dailyResult.day]}. The career remains separate.</p>${button('daily', 'REPLAY TODAY', 'primary')}`
                    : play();
  root.innerHTML = `<main class="${view === 'play' ? 'play-screen' : ''}">${content}</main>`;
}
function cover() {
  return `<section class="cover"><p class="eyebrow">RAILWAY DISPATCH PUZZLE</p><h1>JUNCTION<br><i>BLOOM</i></h1>${art()}<p>Dispatch the train, change points at junctions and deliver every required stop on time.</p>${button('new', 'Start the first timetable', 'primary')}${save.active ? button('continue', 'CONTINUE SERVICE') : ''}<nav>${button('map', '48 TIMETABLES')}${button('ledger', 'STAMP BOOK')}${button('daily', 'DAILY TIMETABLE')}${button('endless', 'ENDLESS LINE')}${button('settings', 'SETTINGS')}${button('credits', 'CREDITS')}</nav><small>${save.wins}/48 completed · longest line ${save.endlessBest}</small></section>`;
}
function tutorial() {
  return `${home()}<p class="eyebrow">YOUR FIRST SIGNAL</p><h2>STOP. SWITCH.<br>DISPATCH.</h2>${diagram(STAGES[0], practice)}<p>Dispatch moves one edge. Points can only change while your train is held at their junction. Holding spends one traffic beat; switching is free.</p>${lesson === 0 ? button('practice-dispatch', 'DISPATCH TO POINTS A', 'primary') : lesson === 1 ? button('practice-toggle', 'CHANGE POINTS A', 'primary') : button('start', 'START MY FIRST TIMETABLE', 'primary')}<p>Follow arrows. Visit every stamp named above the map. BELL opens a five-beat bridge window; SEEDS must reach DEPOT; ordered platforms require RED before CREAM. Watch freight predictions and use HOLD to let it pass.</p>`;
}
function play() {
  const a = active(),
    s = stage(a.stage),
    b = a.board,
    legal = legalActions(s, b);
  const terminal = b.won || !!b.failure;
  const upcoming = Array.from(
    { length: 4 },
    (_, i) =>
      `${b.moves + i + 1}:${s.traffic[(b.moves + i + 1) % s.traffic.length] ? 'BUSY' : 'clear'}`,
  ).join(' · ');
  return `<header>${button('home', '⌂', 'icon')}<div><b>${s.title}</b><small>${a.mode === 'daily' ? `DAILY ${a.index + 1}/4 · ${a.day}` : a.mode === 'endless' ? `ENDLESS ${a.streak + 1}` : `SHEET ${a.stage + 1}/48`} · ${b.moves}/${s.limit} BEATS</small></div>${button('pause', 'Ⅱ', 'icon')}</header><div class="stamps">${s.required.map((r) => `<span class="${b.visits.includes(r) ? 'done' : ''}">${b.visits.includes(r) ? '✓ ' : ''}${words[r] ?? r}</span>`).join('')}</div><div class="traffic">CROSSING ${upcoming}<small>${s.bridgeRequired ? 'BRIDGE ' + (b.bell ? Math.max(0, b.bellUntil - b.moves) + ' beats left' : 'needs BELL') : 'Watch the arrows; only switch at a junction.'}${s.ordered ? ' · RED before CREAM' : ''}</small></div><section class="rail">${diagram(s, b)}</section><div class="levers">${Array.from(
    { length: s.levers },
    (_, i) => {
      const e = s.edges.find((e) => e.lever === i && e.value === b.levers[i])!;
      return `<button data-l="${i}" ${paused || !legal.some((x) => x.kind === 'toggle' && x.lever === i) ? 'disabled' : ''}><b>${String.fromCharCode(65 + i)}</b><small>${s.nodes.find((n) => n.id === e.to)!.label}</small></button>`;
    },
  ).join(
    '',
  )}</div><p class="hint" role="status">${msg || 'Plan your stops, then dispatch.'}</p><div class="actions"><button data-a="wait" ${terminal || paused ? 'disabled' : ''}>HOLD 1 TICK</button><button class="primary" data-a="dispatch" ${terminal || paused ? 'disabled' : ''}>DISPATCH</button></div>${terminal || paused ? `<section class="overlay" role="dialog"><div><p class="eyebrow">${paused ? 'TRAIN HELD' : b.won ? 'ROUTE COMPLETE' : 'SIGNAL HELD'}</p><h2>${paused ? 'A quiet siding.' : b.won ? 'Right on time.' : 'Check the line.'}</h2><p>${paused ? 'Your train, points, cargo and timetable are saved.' : (b.failure ?? `${b.moves} beats. Ready for the next sheet?`)}</p>${button(paused ? 'resume' : b.won ? 'claim' : 'retry', paused ? 'RESUME' : b.won ? 'STAMP TIMETABLE' : 'TRY AGAIN', 'primary')}${button('home', 'RETURN TO STATION')}</div></section>` : ''}`;
}
function map() {
  return `${home()}<p class="eyebrow">SIX BOOKS · COMBINED CHALLENGES</p><h2>THE TIMETABLES</h2><div class="map">${STAGES.map((s) => `<button data-stage="${s.id}" ${s.id > save.unlocked ? 'disabled' : ''}><b>${s.id + 1}</b><small>${s.family}</small><i>${save.best[s.id] ? save.best[s.id] + ' beats' : '—'}</i></button>`).join('')}</div>`;
}
function ledger() {
  return `${home()}<p class="eyebrow">THE STATION STAMP BOOK</p><h2>${save.wins}/48<br>ON TIME.</h2>${art()}<p>Best daily (${today()}): ${save.daily[today()] ?? '—'} beats across four services. Longest endless line: ${save.endlessBest}.</p><div class="books">${['crossing', 'order', 'bridge', 'depot', 'branch', 'turns'].map((f) => `<article class="${save.badges.includes(f) ? 'stamped' : ''}"><b>${f.toUpperCase()}</b><span>${STAGES.filter((s) => s.family === f && save.best[s.id] > 0).length}/8 sheets</span></article>`).join('')}</div>`;
}
function settings() {
  return `${home()}<p class="eyebrow">THE CONDUCTOR’S CAB</p><h2>YOUR RAILWAY</h2><div class="settings">${['music', 'sfx', 'reduced'].map((k) => `<button data-t="${k}" aria-pressed="${save[k as 'music']}">${k === 'reduced' ? 'REDUCED MOTION' : k.toUpperCase()}: ${save[k as 'music'] ? 'ON' : 'OFF'}</button>`).join('')}</div><p>Only dispatch and hold advance the timetable. Backgrounding pauses the train and sound. Progress stays on this device.</p>`;
}
function credits() {
  return `${home()}${art()}<h2>JUNCTION BLOOM</h2><p>Original directed rail puzzles, blossom-country vectors and synthesized railway music. Palette research: Railbound’s illustrated landscape readability. No reference assets or puzzles are bundled.</p><p>Small Worlds · Game 27 · No ads or purchases.</p>`;
}
root.addEventListener('click', (e) => {
  const x = (e.target as HTMLElement).closest<HTMLButtonElement>(
    '[data-a],[data-l],[data-stage],[data-t]',
  );
  if (!x || x.disabled) return;
  sound.unlock();
  if (x.dataset.l !== undefined) return action({ kind: 'toggle', lever: Number(x.dataset.l) });
  if (x.dataset.stage !== undefined) {
    const id = Number(x.dataset.stage);
    if (id <= save.unlocked) start('career', id);
    return;
  }
  if (x.dataset.t) {
    const k = x.dataset.t as 'music' | 'sfx' | 'reduced';
    save[k] = !save[k];
    sound.settings = { music: save.music, sfx: save.sfx, reducedMotion: save.reduced };
    put();
    render();
    return;
  }
  switch (x.dataset.a) {
    case 'new':
      view = 'lesson';
      lesson = 0;
      practice = freshBoard(STAGES[0]);
      break;
    case 'practice-dispatch':
      practice = apply(STAGES[0], practice, { kind: 'dispatch' }).board;
      lesson = 1;
      break;
    case 'practice-toggle':
      practice = apply(STAGES[0], practice, { kind: 'toggle', lever: 0 }).board;
      lesson = 2;
      break;
    case 'start':
      start('career');
      return;
    case 'daily':
      start('daily');
      return;
    case 'endless':
      start('endless');
      return;
    case 'continue':
      if (save.active) {
        view = 'play';
        paused = false;
      }
      break;
    case 'pause':
      paused = true;
      put();
      break;
    case 'resume':
      paused = false;
      break;
    case 'wait':
      action({ kind: 'wait' });
      return;
    case 'dispatch':
      action({ kind: 'dispatch' });
      return;
    case 'claim':
      claim();
      return;
    case 'retry': {
      const a = active();
      if (a.mode === 'endless') {
        start('endless');
        return;
      }
      a.board = freshBoard(stage(a.stage));
      paused = false;
      msg = 'A fresh signal sheet.';
      put();
      break;
    }
    default:
      view = x.dataset.a!;
      paused = false;
  }
  render();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && view === 'play') {
    paused = true;
    put();
    render();
  }
});
addEventListener('pagehide', () => {
  put();
  sound.stop();
});
Object.assign(window as unknown as Record<string, unknown>, {
  __junction: { state: () => structuredClone({ view, paused, save, msg }) },
});
registerPWA();
render();
