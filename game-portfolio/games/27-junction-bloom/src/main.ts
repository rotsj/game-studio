import './style.css';
import { RailDiagram, nextEdge, stopName, forecast, wagon } from './diagram';
import { STAGES, stage, apply, legalActions, type Stage, type Board, type Action } from './rules';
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
document.documentElement.style.setProperty(
  '--flap-image',
  `url("${new URL('./plates/flip.png', document.baseURI).href}")`,
);
const root = document.querySelector<HTMLDivElement>('#app')!;
const sound = new Sound({ music: save.music, sfx: save.sfx, reducedMotion: save.reduced });
let view = 'home',
  paused = false,
  msg = '',
  firstTouch = true;
let preview: Action | undefined;
let held: { element: HTMLButtonElement; rect: DOMRect; pointer: number } | undefined;
let awaitingPointerClick = false,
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
const familyNames: Record<string, string> = {
  crossing: 'Flower Freight',
  order: 'Pennant Parade',
  bridge: 'Canal Watch',
  depot: 'Seed Deliveries',
  branch: 'One-way Gardens',
  turns: 'Last Light',
};
const number = (n: number) => String(n).padStart(2, '0');
function art(f = 'crossing') {
  return `<img class="plate" src="./plates/${f}.webp" width="720" height="960" alt="A linocut of the ${familyNames[f]} line">`;
}
let graph: RailDiagram | undefined;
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
  const before = active().board;
  const res = host.dispatch({ type: 'APPLY_ACTION', payload: { action: a } });
  save.active = res.snapshot.entities.active ?? undefined;
  const q = active();
  msg = res.snapshot.entities.lastMessage;
  preview = undefined;
  const lost = res.snapshot.entities.lastOutcome === 'loss';
  if (!lost && a.kind === 'dispatch' && !q.board.won) {
    const increase = (q.board.bonus ?? 0) - (before.bonus ?? 0);
    msg = `${stopName(stage(q.stage), q.board.node)} · ${q.board.combo ? 'chain ×' + q.board.combo : 'return visit'}${increase > 0 ? ' · +' + increase + ' detour' : ''}`;
  }
  if (lost) sound.cue('failure');
  else if (a.kind === 'toggle') {
    sound.cue('latch');
    sound.cue('spindle');
  } else if (a.kind === 'wait') sound.cue('wait');
  else {
    const b = q.board;
    sound.combo(Math.max(0, b.combo - 1));
    if (b.won) sound.cue(q.mode === 'career' && q.stage === 47 ? 'cadence' : 'roll');
    else if (b.node === 'seed' || b.node === 'depot') sound.cue('loading');
    else if (b.node === 'bell' || b.node === 'bridge') sound.cue('bell');
    else if (['red', 'cream', 'stamp'].includes(b.node)) sound.cue('punch');
    else sound.cue('dispatch');
    if ((b.bonusStops?.length ?? 0) > (before.bonusStops?.length ?? 0)) sound.cue('detour');
  }
  if (
    !lost &&
    !q.board.won &&
    before.moves !== q.board.moves &&
    stage(q.stage).traffic[q.board.moves % stage(q.stage).traffic.length]
  )
    sound.cue('freight');
  put();
  if (a.kind === 'toggle' && !lost && !q.board.won) {
    const s = stage(q.stage),
      edge = nextEdge(s, q.board)!;
    const step = root.querySelector<HTMLButtonElement>('.actions [data-a=dispatch]')!;
    const hazard = apply(s, q.board, { kind: 'dispatch' }).loss;
    step.classList.toggle('risk', hazard);
    step.querySelector('small')!.textContent = destinationCost(s, edge);
    root.querySelector<HTMLElement>('.lever')!.dataset.position = String(q.board.levers[a.lever!]);
    const state = root.querySelector<HTMLElement>('.live-state')!;
    state.classList.toggle('warning', hazard);
    state.textContent = hazard ? forecast(s, q.board, { kind: 'dispatch' }) : msg;
    updateDiagram();
  } else render();
}
function destinationCost(s: Stage, edge: ReturnType<typeof nextEdge>) {
  const cost = edge?.cost ?? 1;
  return (edge ? stopName(s, edge.to) : 'Bloom') + ' · ' + cost + ' beat' + (cost === 1 ? '' : 's');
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
function cover() {
  const s = stage(save.active?.stage ?? save.unlocked);
  return `<section class="cover"><div class="cover-art">${art(s.family)}
    <div class="plate-caption"><b>${familyNames[s.family]}</b><span>Line ${number(Math.floor(s.id / 8) + 1)} / 06</span></div></div>
    <div class="cover-info"><div class="masthead"><span class="roundel" aria-hidden="true">JB</span><span>Small Worlds<br>Railway</span>${button('settings', icon('settings'), 'icon-button settings-icon')}</div>
    <div class="title-block"><h1><span class="word">Junction</span> <span class="word">Bloom</span><span>.</span></h1><p>Set the points. Read the freight. Bring your train to Bloom on time.</p></div>
    <div class="cover-bottom"><div class="service-line"><span>Career timetable</span><b>${number(save.wins)} / 48</b></div>
    ${button(save.active ? 'continue' : 'new', `<span>${save.active ? 'Continue service' : 'Start service'}</span>${icon('step')}`, 'primary launch')}
    <nav class="home-nav">${button('map', 'Timetables')}${button('daily', 'Daily line')}${button('endless', 'Endless')}</nav>
    <div class="footer-line">${button('ledger', 'Stamp book', 'text-button')}<span>JUNCTION BLOOM • No. 27</span></div></div></div></section>`;
}
function play() {
  const a = active(),
    s = stage(a.stage),
    b = a.board,
    e = nextEdge(s, b);
  const terminal = b.won || !!b.failure,
    available = legalActions(s, b).find((x) => x.kind === 'toggle');
  const next = apply(s, b, { kind: 'dispatch' }),
    hazard = !terminal && next.loss;
  const left = Math.max(0, s.limit - b.moves),
    checked = s.required.filter((r) => b.visits.includes(r)).length;
  const status = preview
    ? forecast(s, b, preview)
    : hazard
      ? forecast(s, b, { kind: 'dispatch' })
      : msg;
  return `<aside class="dispatch-sheet"><header class="game-heading"><div class="service-no">${number(s.id + 1)}</div><div><span class="kicker">${a.mode} timetable</span><h2>${familyNames[s.family]}</h2></div>${button('pause', icon('pause'), 'icon-button')}</header>
  <section class="timetable" aria-label="Required stops and beat clock"><div class="checklist"><div class="kicker">Stops <b>${checked}/${s.required.length}</b></div><div class="stops">${s.required.map((r) => `<span class="stop ${b.visits.includes(r) ? 'done' : ''}"><i>${b.visits.includes(r) ? '✓' : '○'}</i>${words[r] ?? r}</span>`).join('')}</div></div><div class="clock-box"><span class="kicker">Beats left</span><div class="beat-clock" aria-label="${left} beats left">${number(
    left,
  )
    .split('')
    .map(
      (n) =>
        `<span class="flap" style="--x:-${(Number(n) % 5) * 50}px;--y:-${Math.floor(Number(n) / 5) * 128}px"><b>${n}</b></span>`,
    )
    .join('')}</div></div></section>
  <div class="traffic"><span class="kicker">Next freight</span><div class="traffic-beats">${Array.from(
    { length: 4 },
    (_, i) => {
      const beat = b.moves + i + 1,
        busy = !!s.traffic[beat % s.traffic.length];
      return `<span class="${busy ? 'busy' : ''}" aria-label="Beat ${beat}: ${busy ? 'freight' : 'clear'}">${busy ? '<svg viewBox="-13 -9 26 19">' + wagon + '</svg>' : '<i>–</i>'}${number(beat)}</span>`;
    },
  ).join('')}</div></div>
  <div class="service-poster">${art(s.family)}<div class="plate-caption"><b>${familyNames[s.family]}</b><span>${number(s.id + 1)} / 48</span></div></div>
  <div class="service-rules"><span class="kicker">Service orders</span><p>${s.ordered ? 'Visit Red before Ivory. ' : ''}${s.bridgeRequired ? 'Ring Bell within five beats of Bridge. ' : ''}${s.required.includes('depot') ? 'Load Seeds before Depot. ' : ''}${s.required.includes('stamp') ? 'Collect Stamp on the return line. ' : ''}Reach Bloom with every required stop punched.</p></div></aside>
  <section class="rail" aria-label="Transit map"><header class="map-caption"><span><i></i> Signal diagram</span><span>${[b.cargo ? 'Seed load' : '', s.bridgeRequired ? 'Bridge ' + (b.bell && b.bellUntil >= b.moves ? b.bellUntil - b.moves + (b.bellUntil - b.moves === 1 ? ' beat' : ' beats') : 'closed') : '', s.ordered ? 'Red → Ivory' : ''].filter(Boolean).join(' · ') || 'Northbound ↑'}</span></header><div class="graph-slot"><div class="graph-wrap"></div></div><div class="map-key"><span><i class="key-required"></i> Required</span><span><i class="key-set"></i> Set rail</span><span><i class="key-next"></i> Next</span></div></section>
  <section class="dispatch-dock"><div class="score-strip"><span>Line score <b data-testid="score">${String(b.score ?? 0).padStart(4, '0')}</b></span><span>Chain <b data-testid="combo">×${b.combo ?? 0}</b></span></div>
  <div class="switch-row"><span class="switch-label">Points <b>${available ? String.fromCharCode(65 + available.lever!) : '—'}</b></span><button class="junction-switch" ${available ? `data-l="${available.lever}"` : 'disabled'} aria-label="${available ? 'Switch junction ' + String.fromCharCode(65 + available.lever!) : 'Switch available at a junction'}"><span class="lever" data-position="${available ? b.levers[available.lever!] : 0}"><i></i></span><span>${available ? 'Switch points' : 'Points locked'}</span></button></div>
  <div class="live-state ${hazard || b.failure ? 'warning' : ''}" role="status">${status}</div><div class="actions"><button data-a="wait" ${terminal || paused ? 'disabled' : ''}>${icon('wait')}<span>Wait<small>1 beat</small></span></button><button class="primary ${hazard ? 'risk' : ''}" data-a="dispatch" ${terminal || paused ? 'disabled' : ''}>${icon('step')}<span>Step<small>${destinationCost(s, e)}</small></span></button></div></section>
  ${terminal || paused ? result(s, b) : ''}`;
}
function result(s: Stage, b: Board) {
  const remaining = s.required.filter((r) => !b.visits.includes(r)).length;
  const win = b.won && !paused,
    a = active(),
    seq = s.id + 1;
  const advance =
    a.mode === 'daily'
      ? a.index === 3
        ? 'Finish daily line'
        : 'Next daily service'
      : a.mode === 'endless'
        ? 'Next endless service'
        : seq === 48
          ? 'Complete the line'
          : 'Next service · ' + number(seq + 1);
  return `<section class="overlay" role="dialog" aria-modal="true" aria-label="${paused ? 'Paused' : win ? 'Route complete' : 'Service interrupted'}"><div class="result-sheet"><div class="receipt-art">${art(s.family)}<span class="number-stamp"><img src="./plates/${s.family}-stamp.svg" alt=""><b>${number(seq)}</b></span>${b.failure && !paused ? `<div class="hold-slip"><span class="kicker">Held at</span><b>${stopName(s, b.node)}</b><span>Beat ${b.moves}</span></div>` : ''}</div><div class="receipt-body"><div class="result-top"><span>${familyNames[s.family]}</span><span>No. ${number(seq)}</span></div><p class="eyebrow">${paused ? 'TRAIN HELD' : win ? 'ROUTE COMPLETE' : 'SIGNAL HELD'}</p><h2>${paused ? 'At the signal.' : win ? 'Right on time.' : 'Service halted.'}</h2><p class="result-reason">${paused ? 'Your place on the line is saved.' : win ? `Bloom received your train in ${b.moves} beats, with ${s.limit - b.moves} to spare.` : `<b>${stopName(s, b.node)} · Beat ${b.moves}</b><br>${b.failure}`}</p><div class="result-totals"><div><span>Line score</span><b data-settlement-score>${b.score ?? 0}</b></div><div><span>${win ? 'Slack bonus' : 'Stops left'}</span><b data-settlement-bonus>${win ? '+' + Math.max(0, s.limit - b.moves) * 25 : remaining}</b></div><div><span>Best chain</span><b>×${b.peakCombo ?? 0}</b></div></div>${button(paused ? 'resume' : win ? 'claim' : 'retry', paused ? 'Resume service' : win ? advance : 'Retry service', 'primary result-cta')}${button('home', 'Return to station', 'text-button')}${paused ? `<div class="pause-audio">${audioButtons()}</div>` : ''}</div></div></section>`;
}
function map() {
  return `${home()}<h2>Timetables</h2><div class="boards">${Object.entries(familyNames)
    .map(
      ([f, name], index) =>
        `<section class="board-book"><div class="strip-art" style="background-image:url('./plates/timetables.webp');background-position:50% ${index * 20}%" role="img" aria-label="${name} panorama"></div><h3>${name}</h3><div class="map">${STAGES.filter(
          (s) => s.family === f,
        )
          .map(
            (s) =>
              `<button data-stage="${s.id}" ${s.id > save.unlocked ? 'disabled' : ''}><b>${number(s.id + 1)}</b><small>${save.best[s.id] ? '✓ ' + save.best[s.id] : s.id > save.unlocked ? 'Locked' : 'Ready'}</small></button>`,
          )
          .join('')}</div></section>`,
    )
    .join('')}</div>`;
}
function ledger() {
  return `${home()}<p class="eyebrow">THE STATION STAMP BOOK</p><h2>${save.wins}/48<br>On time.</h2><div class="books">${Object.entries(
    familyNames,
  )
    .map(
      ([f, label]) =>
        `<article class="${save.badges.includes(f) ? 'stamped' : ''}"><img width="52" height="52" src="./plates/${f}-stamp.svg" alt=""><b>${label}</b><span>${STAGES.filter((s) => s.family === f && save.best[s.id] > 0).length}/8 services</span></article>`,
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
  return `${home()}<p class="eyebrow">THE CONDUCTOR’S CAB</p><h2>Your<br>railway.</h2><div class="settings">${audioButtons()}<button data-t="reduced" aria-pressed="${save.reduced}">REDUCED MOTION ${save.reduced ? 'ON' : 'OFF'}</button></div><p>Original line posters and mechanical score.<br>Small Worlds · No ads. No purchases.</p>`;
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
  if (view === 'play' && !paused && !active().board.failure && !active().board.won)
    sound.resume(active().stage);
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
  if (view === 'play') {
    let main = root.querySelector<HTMLElement>('.play-screen');
    if (!main) {
      root.innerHTML = '<main class="play-screen"></main>';
      main = root.firstElementChild as HTMLElement;
      window.scrollTo(0, 0);
    }
    const priorDialog = !!main.querySelector('.overlay');
    const digits = Array.from(main.querySelectorAll('.flap'), (leaf) => leaf.textContent);
    const template = document.createElement('template');
    template.innerHTML = content;
    patchChildren(main, template.content);
    const mount = main.querySelector<HTMLElement>('.graph-wrap')!;
    const s = stage(active().stage);
    if (!graph || graph.mount !== mount || graph.service !== s) {
      graph?.dispose();
      graph = new RailDiagram(mount, s);
    }
    updateDiagram();
    main.querySelectorAll('.flap').forEach((leaf, i) => {
      if (digits.length && digits[i] !== leaf.textContent) leaf.classList.add('turn');
    });
    const dialog = main.querySelector<HTMLElement>('.overlay');
    for (const child of Array.from(main.children) as HTMLElement[])
      child.inert = !!dialog && child !== dialog;
    if (dialog && !priorDialog)
      dialog.querySelector<HTMLButtonElement>('.result-cta')?.focus({ preventScroll: true });
    if (!dialog && priorDialog)
      main.querySelector<HTMLButtonElement>('[data-a=pause]')?.focus({ preventScroll: true });
    animateSettlement();
  } else {
    graph?.dispose();
    graph = undefined;
    root.innerHTML = `<main class="${view === 'home' ? 'home-screen' : 'secondary-screen'}">${content}</main>`;
  }
}
function updateDiagram() {
  graph?.update(
    active().board,
    preview,
    firstTouch,
    paused,
    save.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
}
// Keep the capture target, active control, graph and clock leaves mounted between commands.
function patchChildren(parent: ParentNode, fresh: ParentNode) {
  const children = Array.from(fresh.childNodes);
  children.forEach((next, i) => {
    const old = parent.childNodes[i];
    if (!old) {
      parent.appendChild(next);
      return;
    }
    if (old.nodeName !== next.nodeName) {
      parent.replaceChild(next, old);
      return;
    }
    if (old instanceof Element && next instanceof Element) {
      if (old.classList.contains('graph-wrap') && next.classList.contains('graph-wrap')) return;
      for (const { name } of Array.from(old.attributes))
        if (!next.hasAttribute(name)) old.removeAttribute(name);
      for (const { name, value } of Array.from(next.attributes))
        if (old.getAttribute(name) !== value) old.setAttribute(name, value);
      patchChildren(old, next);
    } else if (old.nodeValue !== next.nodeValue) old.nodeValue = next.nodeValue;
  });
  while (parent.childNodes.length > children.length) parent.removeChild(parent.lastChild!);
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
function showPreview(x: HTMLButtonElement) {
  firstTouch = false;
  if (x.dataset.l !== undefined) preview = { kind: 'toggle', lever: Number(x.dataset.l) };
  else if (x.dataset.a === 'dispatch' || x.dataset.a === 'wait') preview = { kind: x.dataset.a };
  if (!preview) return;
  updateDiagram();
  const state = root.querySelector('.live-state'),
    s = stage(active().stage),
    b = active().board;
  if (state) {
    state.textContent = forecast(s, b, preview);
    const risk = apply(s, b, preview).loss;
    state.classList.toggle('warning', risk);
    if (risk) sound.cue('warning');
  }
}
let keyHeld: HTMLButtonElement | undefined;
root.addEventListener('keydown', (e) => {
  awaitingPointerClick = false;
  const x = targetButton(e);
  if (
    view !== 'play' ||
    paused ||
    !x ||
    x.disabled ||
    ![' ', 'Enter'].includes(e.key) ||
    !(x.dataset.l !== undefined || x.dataset.a === 'wait' || x.dataset.a === 'dispatch')
  )
    return;
  e.preventDefault();
  if (e.repeat || keyHeld || held) return;
  sound.unlock();
  keyHeld = x;
  x.classList.add('pressed');
  showPreview(x);
});
root.addEventListener('keyup', (e) => {
  if (!keyHeld || ![' ', 'Enter'].includes(e.key)) return;
  e.preventDefault();
  const x = keyHeld;
  keyHeld = undefined;
  preview = undefined;
  x.classList.remove('pressed');
  if (document.activeElement === x) command(x);
  else render();
});
root.addEventListener('focusout', () => {
  if (!keyHeld) return;
  keyHeld.classList.remove('pressed');
  keyHeld = undefined;
  preview = undefined;
  render();
});
root.addEventListener('pointerdown', (e) => {
  const x = targetButton(e);
  if (!x || x.disabled || keyHeld || held || !e.isPrimary || e.button !== 0) return;
  sound.unlock();
  held = { element: x, rect: x.getBoundingClientRect(), pointer: e.pointerId };
  root.setPointerCapture(e.pointerId);
  x.classList.add('pressed');
  if (view === 'play' && !paused) showPreview(x);
});
root.addEventListener('pointermove', (e) => {
  if (!held || e.pointerId !== held.pointer) return;
  const { rect } = held;
  if (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  ) {
    held.element.classList.remove('pressed');
    held = undefined;
    preview = undefined;
    awaitingPointerClick = true;
    render();
  }
});
root.addEventListener('pointerup', (e) => {
  if (!held || held.pointer !== e.pointerId) return;
  const { element, rect } = held;
  held = undefined;
  preview = undefined;
  awaitingPointerClick = true;
  if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId);
  element.classList.remove('pressed');
  const inside =
    e.clientX >= rect.left &&
    e.clientX <= rect.right &&
    e.clientY >= rect.top &&
    e.clientY <= rect.bottom;
  if (inside) command(element);
  else render();
});
root.addEventListener('pointercancel', (e) => {
  if (!held || e.pointerId !== held.pointer) return;
  held.element.classList.remove('pressed');
  held = undefined;
  preview = undefined;
  awaitingPointerClick = true;
  render();
});
root.addEventListener('click', (e) => {
  // Pointer release already committed or cancelled this press. Some touch engines
  // dispatch the compatibility click later, including after an asynchronous paint.
  if (e.isTrusted && (awaitingPointerClick || e.detail > 0)) {
    awaitingPointerClick = false;
    return;
  }
  const x = targetButton(e);
  if (x) {
    firstTouch = false;
    command(x);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && view === 'play' && !active().board.won && !active().board.failure) {
    sound.silence();
    keyHeld = undefined;
    paused = true;
    preview = undefined;
    held = undefined;
    put();
    render();
  }
});
addEventListener('pagehide', () => {
  put();
  sound.silence();
});
Object.assign(window, {
  __junction: {
    state: () => structuredClone({ view, paused, save, msg, preview, firstTouch, retryMs }),
  },
});
registerPWA();
render();
