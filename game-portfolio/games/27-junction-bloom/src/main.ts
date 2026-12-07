import './style.css';
import {
  STAGES,
  stage,
  apply,
  legalActions,
  type Stage,
  type Board,
  type Action,
} from './rules';
import { fresh, valid, type Mode } from './session';
import { createJunctionHost } from './sim/kernel';
import { readStored, writeStored, Sound, registerPWA } from './platform';

const KERNEL_KEY = 'junction-bloom-kernel-v1';
const save = readStored('junction-bloom-save', fresh, valid);
const host = createJunctionHost();
try {
  const rawKernel = localStorage.getItem(KERNEL_KEY);
  const loaded = rawKernel ? host.load(rawKernel) : undefined;
  if (!loaded || JSON.stringify(loaded.entities.active) !== JSON.stringify(save.active ?? null)) {
    host.dispatch({ type: 'HYDRATE_RUN', payload: { active: save.active ?? null } });
  }
} catch {
  host.dispatch({ type: 'HYDRATE_RUN', payload: { active: save.active ?? null } });
}
const root = document.querySelector<HTMLDivElement>('#app')!;
const sound = new Sound(
  { music: save.music, sfx: save.sfx, reducedMotion: save.reduced },
  [196, 293.66, 246.94, 392],
  'sine',
);
let view = 'home',
  paused = false,
  msg = '',
  firstTouch = true;
let preview: Action | undefined;
let held: { element: HTMLButtonElement; rect: DOMRect; pointer: number } | undefined;
let suppressClickUntil = 0,
  retryMs = 0,
  settlementFrame = 0;
let dailyResult = { day: '', total: 0 };
const put = () => {
  writeStored('junction-bloom-save', save);
  try {
    localStorage.setItem(KERNEL_KEY, host.save());
  } catch {
    // Ignore storage quota errors on secondary kernel checkpoint.
  }
};
const today = () => new Date().toISOString().slice(0, 10);
const active = () => save.active!;
const icon = (name: string) => {
  const paths: Record<string, string> = {
    settings: '<path d="M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6M10 15v6"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    step: '<path d="m7 4 10 8-10 8Z"/><path d="M20 4v16"/>',
    wait: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
    back: '<path d="m14 5-7 7 7 7M7 12h14"/>',
    switch: '<path d="M7 21V13L18 3M7 13V3M14 3h4v4"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    cross: '<path d="m6 6 12 12M18 6 6 18"/>',
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] ?? paths.step}</svg>`;
};
const button = (a: string, text: string, c = '') =>
  `<button class="${c}" data-a="${a}"${a === 'pause' ? ' aria-label="Pause service"' : a === 'settings' ? ' aria-label="Settings"' : a === 'home' ? ' aria-label="Return to station"' : ''}>${text}</button>`;
const home = () =>
  `<div class="page-top">${button('home', icon('back'), 'icon-button')}<span>JUNCTION BLOOM</span><span class="route-mark">27</span></div>`;
const train = (x: number, y: number, ghost = false) =>
  `<g class="train ${ghost ? 'ghost-train' : ''}" transform="translate(${x} ${y})"><rect x="-13" y="-17" width="26" height="34" rx="8"/><path d="M-7-10H7V0H-7ZM-7 10h2m10 0h2M-8 17l-3 5m19-5 3 5"/></g>`;
function art() {
  return `<svg class="hero" viewBox="0 0 400 320" aria-hidden="true"><path class="hero-track" d="M-20 290H110Q142 290 142 258V122Q142 90 174 90H260Q292 90 292 122V198Q292 230 260 230H88Q56 230 56 198V62Q56 30 88 30H208"/><path class="hero-branch" d="M142 320V160Q142 128 174 128H320Q352 128 352 96V-20"/><g class="hero-stations"><circle cx="56" cy="91" r="11"/><circle cx="142" cy="193" r="11"/><circle cx="292" cy="176" r="11"/><circle cx="221" cy="230" r="11"/></g><circle class="hero-terminal" cx="208" cy="30" r="25"/><path class="hero-flower" d="M198 30h20m-10-10v20m-7-17 14 14m0-14-14 14"/>${train(142, 275)}<text x="78" y="96">LOCAL</text><text x="235" y="277">EVERY STOP COUNTS.</text></svg>`;
}
function start(mode: Mode, id = 0) {
  const res = host.dispatch({ type: 'START_RUN', payload: { mode, stage: id, day: today() } });
  save.active = res.snapshot.entities.active ?? undefined;
  paused = false;
  view = 'play';
  msg = '';
  preview = undefined;
  firstTouch = true;
  put();
  render();
}
function action(a: Action) {
  if (paused || view !== 'play') return;
  const res = host.dispatch({ type: 'APPLY_ACTION', payload: { action: a } });
  save.active = res.snapshot.entities.active ?? undefined;
  const q = active();
  msg = res.snapshot.entities.lastMessage;
  preview = undefined;
  sound.unlock();
  const lost = res.snapshot.entities.lastOutcome === 'loss';
  if (a.kind === 'dispatch' && !lost) sound.combo(Math.max(0, q.board.combo - 1));
  else sound.tone(lost ? 110 : a.kind === 'toggle' ? 392 : 196, 0.12);
  put();
  render();
}
function claim() {
  const a = active(),
    b = a.board;
  if (!b.won) return;
  const res = host.dispatch({ type: 'CLAIM_STAGE', payload: {} });
  const claimed = res.snapshot.entities.lastClaimed;
  if (!claimed) return;
  if (claimed.mode === 'career') {
    save.best[claimed.stage] = save.best[claimed.stage]
      ? Math.min(save.best[claimed.stage], claimed.moves)
      : claimed.moves;
    save.scores ??= Array(48).fill(0);
    save.scores[claimed.stage] = Math.max(save.scores[claimed.stage] ?? 0, claimed.score ?? 0);
    save.wins = save.best.filter((n) => n > 0).length;
    save.unlocked = Math.max(save.unlocked, Math.min(47, claimed.stage + 1));
    for (const f of ['crossing', 'order', 'bridge', 'depot', 'branch', 'turns']) {
      if (
        STAGES.filter((s) => s.family === f).every((s) => save.best[s.id] > 0) &&
        !save.badges.includes(f)
      )
        save.badges.push(f);
    }
    if (claimed.careerFinished) {
      save.active = undefined;
      view = 'ending';
    } else save.active = res.snapshot.entities.active ?? undefined;
  } else if (claimed.mode === 'daily') {
    if (claimed.dailyFinished && claimed.dailyTotal !== undefined) {
      dailyResult = { day: claimed.day, total: claimed.dailyTotal };
      save.daily[claimed.day] = Math.min(save.daily[claimed.day] ?? Infinity, claimed.dailyTotal);
      save.active = undefined;
      view = 'daily-result';
    } else save.active = res.snapshot.entities.active ?? undefined;
  } else {
    save.endlessBest = Math.max(save.endlessBest, claimed.streak);
    save.active = res.snapshot.entities.active ?? undefined;
  }
  msg = '';
  firstTouch = true;
  put();
  render();
}
const words: Record<string, string> = {
  crossing: 'CROSS',
  red: 'RED',
  cream: 'IVORY',
  bell: 'BELL',
  bridge: 'BRIDGE',
  seed: 'SEEDS',
  depot: 'DEPOT',
  stamp: 'STAMP',
};
const familyNames: Record<string, string> = {
  crossing: 'Freight crossing',
  order: 'Ordered platforms',
  bridge: 'Bridge window',
  depot: 'Seed deliveries',
  branch: 'One-way gardens',
  turns: 'Last light express',
};
const coord = (s: Stage, id: string) => {
  const n = s.nodes.find((n) => n.id === id)!;
  return { x: 22 + n.x * 1.08, y: 30 + n.y * 1.26 };
};
function nextEdge(s: Stage, b: Board) {
  return s.edges.find(
    (e) => e.from === b.node && (e.lever === undefined || b.levers[e.lever] === e.value),
  );
}
function diagram(s: Stage, b: Board) {
  const current = coord(s, b.node),
    next = nextEdge(s, b);
  const simulated = preview ? apply(s, b, preview) : undefined;
  const shown = simulated?.board ?? b;
  const chosenNext = nextEdge(s, shown);
  const target = next ? coord(s, next.to) : undefined;
  const terminal = b.won || !!b.failure;
  const path = (from: string, to: string) => {
    const a = coord(s, from),
      z = coord(s, to);
    if (from === 'stamp' && to === 'j0')
      return `M${a.x} ${a.y}V${z.y + 38}H${z.x - (a.x < z.x ? 28 : -28)}L${z.x} ${z.y}`;
    return `M${a.x} ${a.y}L${z.x} ${z.y}`;
  };
  return `<svg class="graph" viewBox="0 0 400 450" role="img" aria-label="Directed rail network. Train at ${s.nodes.find((n) => n.id === b.node)!.label}."><defs><marker id="direction" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="3" markerHeight="3" orient="auto"><path d="M1 1L6 4 1 7"/></marker></defs>
  ${s.edges.map((e) => `<path class="track" d="${path(e.from, e.to)}"/>`).join('')}
  ${s.edges
    .filter((e) => e.lever === undefined || shown.levers[e.lever] === e.value)
    .map(
      (e) =>
        `<path class="route ${b.history.includes(e.from) && b.history.includes(e.to) ? 'travelled' : ''}" d="${path(e.from, e.to)}" marker-mid="url(#direction)"/>`,
    )
    .join('')}
  ${s.edges
    .filter((e) => e.from !== 'stamp')
    .map((e) => {
      const a = coord(s, e.from),
        z = coord(s, e.to);
      return `<path class="rail-arrow" d="M${(a.x + z.x) / 2 - (z.x - a.x) * 0.01} ${(a.y + z.y) / 2 - (z.y - a.y) * 0.01}L${(a.x + z.x) / 2} ${(a.y + z.y) / 2}" marker-end="url(#direction)"/>`;
    })
    .join('')}
  ${next && !terminal ? `<path class="next-route ${firstTouch ? 'invitation' : ''} ${simulated?.loss ? 'danger-route' : ''}" d="${path(b.node, preview?.kind === 'toggle' && chosenNext ? chosenNext.to : next.to)}"/>` : ''}
  ${s.nodes
    .map((n) => {
      const p = coord(s, n.id),
        visited = b.history.includes(n.id),
        required = s.required.includes(n.kind),
        here = n.id === b.node;
      const glyphs: Record<string, string> = {
        junction: n.label,
        goal: '',
        seed: 'S',
        red: 'R',
        cream: 'I',
        bell: 'B',
        depot: 'D',
        bridge: '=',
        crossing: '×',
        stamp: '+',
      };
      const label =
        n.kind === 'junction' || n.kind === 'track' ? '' : n.kind === 'cream' ? 'IVORY' : n.label;
      return `<g class="station ${required ? 'required' : ''} ${visited ? 'visited' : ''} ${n.kind === 'goal' ? 'destination' : ''}"><circle cx="${p.x}" cy="${p.y}" r="${required ? 14 : 11}"/>${n.kind === 'goal' ? `<path class="bloom-mark" d="M${p.x - 7} ${p.y}h14m-7-7v14m-5-12 10 10m0-10-10 10"/>` : ''}${!here ? `<text class="station-symbol" x="${p.x}" y="${p.y + 4}">${visited && required ? '✓' : (glyphs[n.kind] ?? '')}</text>` : ''}${s.bonusStops.includes(n.kind) && !b.bonusStops?.includes(n.id) ? `<text class="bonus-label" x="${p.x}" y="${p.y + 29}">+30</text>` : ''}${label ? `<rect class="label-paper" x="${p.x - (label.length * 6.8 + 6) / 2}" y="${p.y + (n.id === 'start' ? 35 : -22) - 11}" width="${label.length * 6.8 + 6}" height="14"/><text class="node-label" x="${p.x}" y="${p.y + (n.id === 'start' ? 35 : -22)}">${label}</text>` : ''}</g>`;
    })
    .join('')}
  ${target && firstTouch && !terminal ? `<circle class="target-pulse" cx="${target.x}" cy="${target.y}" r="23"/><g class="ghost-hand" transform="translate(${target.x + 14} ${target.y + 12})"><path d="M0 19V2a4 4 0 0 1 8 0v9l3-3 5 3 5 0 4 5-2 17H7L-4 23q-3-7 4-4Z"/></g>` : ''}
  ${train(current.x, current.y)}
  ${simulated && preview?.kind === 'dispatch' ? train(coord(s, simulated.board.node).x, coord(s, simulated.board.node).y, true) : ''}
  </svg>${next && !terminal && !paused ? `<button class="station-target" data-a="dispatch" aria-label="Step to ${s.nodes.find((n) => n.id === next.to)!.label}" style="left:${target!.x / 4}%;top:${target!.y / 4.5}%"></button>` : ''}`;
}
function cover() {
  return `<section class="cover"><div class="masthead"><span class="route-mark">27</span><span>SMALL WORLDS<br>TRANSIT AUTHORITY</span>${button('settings', icon('settings'), 'icon-button settings-icon')}</div><div class="title-block"><p class="eyebrow">A railway in your hands.</p><h1>Junction<br>Bloom<span class="title-dot">.</span></h1><div class="title-sub"><span>MAKE THE CONNECTION.</span><span>EST. 0027</span></div></div>${art()}<div class="cover-bottom"><div class="service-line"><span class="service-round">●</span><b>48 stops. One beautiful line.</b><span class="mono">${String(save.wins).padStart(2, '0')}/48</span></div>${button(save.active ? 'continue' : 'new', `<span>${save.active ? 'Continue service' : 'Start service'}</span>${icon('step')}`, 'primary launch')}<nav class="home-nav">${button('map', 'Timetables')}${button('daily', 'Daily line')}${button('endless', 'Endless')}</nav><div class="footer-line">${button('ledger', 'Stamp book', 'text-button')}<span>LOCAL · EXPRESS · BLOOM</span></div></div></section>`;
}
function play() {
  const a = active(),
    s = stage(a.stage),
    b = a.board;
  const terminal = b.won || !!b.failure,
    available = legalActions(s, b).find((x) => x.kind === 'toggle');
  const destination = nextEdge(s, b)?.to;
  const outcome = preview ? apply(s, b, preview) : undefined;
  const nextResult = apply(s, b, { kind: 'dispatch' });
  const hazard = nextResult.loss && !terminal;
  const tally = s.required.filter((r) => b.visits.includes(r)).length;
  return `<header class="game-heading"><div class="route-identity"><span class="route-mark">${String(s.id + 1).padStart(2, '0')}</span><div><b>${familyNames[s.family]}</b><span class="eyebrow">${a.mode === 'career' ? 'SERVICE' : a.mode.toUpperCase()} ${String(s.id + 1).padStart(2, '0')} / 48</span></div></div>${button('pause', icon('pause'), 'icon-button')}</header>
  <section class="timetable" aria-label="Stop checklist and beat clock"><div class="time-head"><span>REQUIRED STOPS ${tally}/${s.required.length}</span><span>BEATS LEFT</span></div><div class="time-body"><div class="stops">${s.required.map((r, i) => `<span class="stop ${b.visits.includes(r) ? 'done' : ''}"><i>${b.visits.includes(r) ? '✓' : String(i + 1).padStart(2, '0')}</i>${words[r] ?? r}</span>`).join('')}</div><div class="beat-clock" aria-label="${s.limit - b.moves} beats left">${String(
    Math.max(0, s.limit - b.moves),
  )
    .padStart(2, '0')
    .split('')
    .map((n) => `<span>${n}</span>`)
    .join('')}</div></div></section>
  <div class="traffic"><span>FREIGHT</span><div class="traffic-beats">${Array.from(
    { length: 4 },
    (_, i) => {
      const beat = b.moves + i + 1,
        busy = !!s.traffic[beat % s.traffic.length];
      return `<span class="${busy ? 'busy' : ''}" aria-label="Beat ${beat}: ${busy ? 'freight' : 'clear'}"><b>${busy ? '×' : '·'}</b><small>${String(beat).padStart(2, '0')}</small></span>`;
    },
  ).join(
    '',
  )}</div><span class="bridge-indicator">${s.bridgeRequired ? `BRIDGE ${b.bell ? Math.max(0, b.bellUntil - b.moves) : '—'}` : s.ordered ? 'R → I' : 'LOCAL / 27'}</span></div>
  <section class="rail" aria-label="Transit map"><div class="map-caption"><span>NORTHBOUND</span><span>${String(s.id + 1).padStart(2, '0')} — ${s.family.toUpperCase()}</span></div><div class="graph-wrap">${diagram(s, b)}</div></section>
  <section class="dispatch-dock"><div class="score-strip"><div><span>LINE SCORE</span><b data-testid="score">${String(b.score ?? 0).padStart(4, '0')}</b></div><div class="chain"><b data-testid="combo">×${b.combo ?? 0}</b><span>${(b.combo ?? 0) > 1 ? 'IN THE FLOW' : b.combo ? 'CONNECTION' : 'CHAIN READY'}</span></div><div class="chain-track" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<i class="${i < (b.combo ?? 0) ? 'filled' : ''}"></i>`).join('')}</div></div>
  <div class="switch-row"><span class="switch-label">JUNCTION<br><b>${available ? String.fromCharCode(65 + available.lever!) : '—'}</b></span><button class="junction-switch" ${available ? `data-l="${available.lever}"` : 'disabled'} aria-label="${available ? `Switch junction ${String.fromCharCode(65 + available.lever!)}` : 'Switch available at a junction'}">${icon('switch')}<span>${destination ? (destination === 'cream' ? 'IVORY' : s.nodes.find((n) => n.id === destination)!.label) : 'TERMINAL'}</span><span class="switch-state">${available ? '⇄' : '—'}</span></button></div>
  <div class="live-state ${outcome?.loss || hazard ? 'warning' : ''}" role="status">${preview ? (outcome?.loss ? outcome.message : preview.kind === 'wait' ? '1 beat · chain resets' : preview.kind === 'toggle' ? 'Points preview' : `+${(outcome?.board.score ?? 0) - (b.score ?? 0)} · ${s.nodes.find((n) => n.id === outcome?.board.node)?.label}`) : hazard ? nextResult.message : b.moves > 0 ? (b.combo > 1 ? `${b.combo} connections · keep the line moving` : msg) : ''}</div>
  <div class="actions"><button data-a="wait" ${terminal || paused ? 'disabled' : ''}>${icon('wait')}<span>Wait<small>1 BEAT</small></span></button><button class="primary ${hazard ? 'risk' : ''}" data-a="dispatch" ${terminal || paused ? 'disabled' : ''}>${icon('step')}<span>Step<small>${hazard ? 'SIGNAL AT RISK' : 'NEXT STATION'}</small></span></button></div></section>
  ${terminal || paused ? result(s, b) : ''}`;
}
function result(s: Stage, b: Board) {
  const remaining = s.required.filter((r) => !b.visits.includes(r)).length;
  return `<section class="overlay" role="dialog" aria-modal="true" aria-label="${paused ? 'Paused' : b.won ? 'Route complete' : 'Service interrupted'}"><div class="result-sheet"><div class="result-top"><span>JUNCTION BLOOM</span><span class="route-mark">${String(s.id + 1).padStart(2, '0')}</span></div><div class="result-symbol ${b.won ? 'success' : ''}">${icon(paused ? 'pause' : b.won ? 'check' : 'cross')}</div><p class="eyebrow">${paused ? 'TRAIN HELD' : b.won ? 'ROUTE COMPLETE' : 'SIGNAL HELD'}</p><h2>${paused ? 'Take a\nbreather.' : b.won ? 'A beautiful\nconnection.' : 'So close.\nRun it back.'}</h2><p class="result-reason">${paused ? 'Your service is saved at this signal.' : b.won ? `${s.limit - b.moves} spare beats. Every one counts.` : b.failure}</p><div class="result-totals"><div><span>LINE SCORE</span><b data-settlement-score>${b.score ?? 0}</b></div><div><span>${b.won ? 'BEAT BONUS' : 'STOPS LEFT'}</span><b data-settlement-bonus>${b.won ? '+' + Math.max(0, s.limit - b.moves) * 25 : remaining}</b></div><div><span>BEST CHAIN</span><b>×${b.peakCombo ?? 0}</b></div></div>${button(paused ? 'resume' : b.won ? 'claim' : 'retry', paused ? 'Resume service' : b.won ? (s.id === 47 ? 'Complete the line' : `Next service · ${String(s.id + 2).padStart(2, '0')}`) : 'Retry service', 'primary result-cta')}${button('home', 'Return to station', 'text-button')}${paused ? `<div class="pause-audio">${audioButtons()}</div>` : ''}</div></section>`;
}
function map() {
  return `${home()}<p class="eyebrow">SIX LINES. FORTY-EIGHT SERVICES.</p><h2>Your next<br>connection.</h2><div class="map">${STAGES.map((s) => `<button data-stage="${s.id}" ${s.id > save.unlocked ? 'disabled' : ''}><b>${String(s.id + 1).padStart(2, '0')}</b><small>${save.best[s.id] ? '✓ ' + save.best[s.id] : s.id > save.unlocked ? '—' : 'READY'}</small></button>`).join('')}</div>`;
}
function ledger() {
  return `${home()}<p class="eyebrow">THE STATION STAMP BOOK</p><h2>${save.wins}/48<br>On time.</h2><div class="books">${Object.entries(
    familyNames,
  )
    .map(
      ([f, label]) =>
        `<article class="${save.badges.includes(f) ? 'stamped' : ''}"><b>${label}</b><span>${STAGES.filter((s) => s.family === f && save.best[s.id] > 0).length}/8 services</span></article>`,
    )
    .join(
      '',
    )}</div><p>Daily best: ${save.daily[today()] ?? '—'} beats<br>Longest endless line: ${save.endlessBest} services</p>`;
}
function audioButtons() {
  return ['music', 'sfx']
    .map(
      (k) =>
        `<button data-t="${k}" aria-pressed="${save[k as 'music']}">${k.toUpperCase()} ${save[k as 'music'] ? 'ON' : 'OFF'}</button>`,
    )
    .join('');
}
function settings() {
  return `${home()}<p class="eyebrow">THE CONDUCTOR’S CAB</p><h2>Your<br>railway.</h2><div class="settings">${audioButtons()}<button data-t="reduced" aria-pressed="${save.reduced}">REDUCED MOTION ${save.reduced ? 'ON' : 'OFF'}</button></div><p>Original transit artwork and synthesized station tones.<br>Small Worlds · No ads. No purchases.</p>`;
}
function animateSettlement() {
  const b = active().board,
    s = stage(active().stage);
  if (
    !b.won ||
    paused ||
    save.reduced ||
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !b.score
  )
    return;
  const score = root.querySelector<HTMLElement>('[data-settlement-score]');
  const bonus = root.querySelector<HTMLElement>('[data-settlement-bonus]');
  if (!score || !bonus) return;
  const beats = Math.max(0, s.limit - b.moves),
    total = beats * 25;
  const started = performance.now();
  const tick = (now: number) => {
    const paid = Math.min(beats, Math.floor((beats * (now - started)) / 280));
    score.textContent = String(b.score - total + paid * 25);
    bonus.textContent = '+' + paid * 25;
    if (paid < beats) settlementFrame = requestAnimationFrame(tick);
  };
  tick(started);
}
function render() {
  cancelAnimationFrame(settlementFrame);
  document.documentElement.dataset.motion = save.reduced ? 'reduced' : 'full';
  if (view === 'play' && !paused && !active().board.failure && !active().board.won) sound.resume();
  else sound.stop();
  const content =
    view === 'home'
      ? cover()
      : view === 'map'
        ? map()
        : view === 'settings'
          ? settings()
          : view === 'ledger'
            ? ledger()
            : view === 'ending'
              ? `${home()}<p class="eyebrow">ALL 48 TIMETABLES KEPT</p><h2>The line<br>in bloom.</h2>${art()}${button('endless', 'Keep the line running', 'primary launch')}`
              : view === 'daily-result'
                ? `${home()}<p class="eyebrow">${dailyResult.day} · FOUR SERVICES</p><h2>A day<br>well run.</h2>${art()}<p>${dailyResult.total} beats · best ${save.daily[dailyResult.day]}</p>${button('daily', 'Replay today', 'primary launch')}`
                : play();
  const wasPlay = root.querySelector('.play-screen');
  root.innerHTML = `<main class="${view === 'play' ? 'play-screen' : view === 'home' ? 'home-screen' : 'secondary-screen'}">${content}</main>`;
  if (view === 'play' && !wasPlay) window.scrollTo(0, 0);
  if (view === 'play') animateSettlement();
}
function command(x: HTMLButtonElement) {
  if (x.disabled) return;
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
        firstTouch = active().board.moves === 0;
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
      const before = performance.now();
      const res = host.dispatch({ type: 'RETRY_STAGE', payload: {} });
      save.active = res.snapshot.entities.active ?? undefined;
      paused = false;
      msg = '';
      firstTouch = true;
      put();
      render();
      requestAnimationFrame(() => {
        retryMs = performance.now() - before;
      });
      return;
    }
    default:
      view = x.dataset.a ?? 'home';
      paused = false;
  }
  render();
}
const targetButton = (e: Event) => (e.target as Element).closest<HTMLButtonElement>('button');
root.addEventListener('pointerdown', (e) => {
  const x = targetButton(e);
  if (!x || x.disabled || !e.isPrimary || e.button !== 0) return;
  sound.unlock();
  held = { element: x, rect: x.getBoundingClientRect(), pointer: e.pointerId };
  root.setPointerCapture(e.pointerId);
  x.classList.add('pressed');
  if (view === 'play' && !paused) {
    firstTouch = false;
    if (x.dataset.l !== undefined) preview = { kind: 'toggle', lever: Number(x.dataset.l) };
    if (x.dataset.a === 'dispatch' || x.dataset.a === 'wait') preview = { kind: x.dataset.a };
    if (preview) {
      const rail = root.querySelector('.graph-wrap');
      if (rail) rail.innerHTML = diagram(stage(active().stage), active().board);
      const state = root.querySelector('.live-state');
      const r = apply(stage(active().stage), active().board, preview);
      if (state) {
        state.textContent = r.loss
          ? r.message
          : preview.kind === 'wait'
            ? '1 beat · chain resets'
            : preview.kind === 'toggle'
              ? 'Points preview'
              : `+${r.board.score - (active().board.score ?? 0)} · ${stage(active().stage).nodes.find((n) => n.id === r.board.node)!.label}`;
        state.classList.toggle('warning', r.loss);
      }
    }
  }
});
root.addEventListener('pointerup', (e) => {
  if (!held || held.pointer !== e.pointerId) return;
  const { element, rect } = held;
  held = undefined;
  preview = undefined;
  suppressClickUntil = Date.now() + 500;
  if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId);
  element.classList.remove('pressed');
  const inside =
    e.clientX >= rect.left - 8 &&
    e.clientX <= rect.right + 8 &&
    e.clientY >= rect.top - 8 &&
    e.clientY <= rect.bottom + 8;
  if (inside) command(element);
  else render();
});
root.addEventListener('pointercancel', () => {
  held = undefined;
  preview = undefined;
  suppressClickUntil = Date.now() + 500;
  render();
});
root.addEventListener('click', (e) => {
  if (Date.now() < suppressClickUntil) return;
  const x = targetButton(e);
  if (x) {
    firstTouch = false;
    command(x);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && view === 'play') {
    paused = true;
    preview = undefined;
    held = undefined;
    put();
    render();
  }
});
addEventListener('pagehide', () => {
  put();
  sound.stop();
});
Object.assign(window, {
  __junction: {
    state: () => structuredClone({ view, paused, save, msg, preview, firstTouch, retryMs }),
  },
});
registerPWA();
render();
