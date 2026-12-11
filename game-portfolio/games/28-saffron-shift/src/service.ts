import {
  RECIPES,
  SHIFTS,
  isOpen,
  legalActions,
  type Action,
  type State,
  type Station,
} from './rules';
import { dish, mark } from './art';
import type { Active } from './session';

const stations: Station[] = ['grill', 'oven', 'pot'];
const family = {
  normal: 'Market',
  rush: 'Lantern',
  delicate: 'Copper',
  allergy: 'Jasmine',
  blackout: 'Midnight',
  vip: 'Royal',
};
const escapeText = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const number = (id: number) => String(id + 1).padStart(2, '0');
export type Call = {
  text: string;
  detail?: string;
  station?: Station;
  effect?: string;
  scorched?: Partial<Record<Station, number>>;
};

export function actionCall(a: Action, before: State, g: State): Call {
  const failed = g.orders.filter(
    (o) => o.state === 'failed' && before.orders[o.id].state !== 'failed',
  );
  const source =
    a.type === 'start'
      ? RECIPES[g.orders[a.order].recipe].station
      : a.type === 'wait'
        ? undefined
        : a.station;
  const messages: string[] = [];
  let detail = '';
  if (a.type === 'serve') {
    const o = before.orders[before.jobs[a.station]!.order];
    const pts = g.score - before.score,
      base = (before.combo + 1) * 100;
    const parallel = stations.filter((s) => s !== a.station && before.jobs[s]).length * 25;
    const timing = pts - base - parallel - (o.vip ? 50 : 0);
    messages.push(`Served Nº ${number(o.id)} · +${pts}`);
    detail = [
      `Chain ${base}`,
      parallel && `parallel +${parallel}`,
      timing && `timing +${timing}`,
      o.vip && 'VIP +50',
    ]
      .filter(Boolean)
      .join(' · ');
  } else if (a.type === 'start') messages.push(`Fired ${RECIPES[g.orders[a.order].recipe].name}.`);
  else if (a.type === 'clean') messages.push(`Cleaned ${a.station}.`);
  else messages.push('Waited one beat.');
  if (!before.backupUsed && g.backupUsed) messages.push('Backup burner used.');
  const scorched: Partial<Record<Station, number>> = {};
  for (const o of failed) {
    const st = before.orders[o.id].station;
    const burned = st && before.jobs[st]?.order === o.id && before.jobs[st]!.burnAt <= g.turn;
    if (st && burned) scorched[st] = o.id;
    messages.push(`Nº ${number(o.id)} ${burned ? 'burned' : 'missed deadline'}.`);
  }
  return { text: messages.join(' '), detail, station: source, effect: a.type, scorched };
}

export function score(g: State) {
  return (
    (g.score > 0 ? g.score : g.served * 100) + g.lives * 25 + Math.max(0, g.limit - g.turn) * 15
  );
}

function sheet(g: State, lesson: boolean, paused: boolean, best: number, call?: Call) {
  const ended = !paused && g.status !== 'playing';
  const entries = g.orders.filter((o) => o.state === 'failed' || o.state === 'served');
  const reason =
    g.status === 'lost'
      ? g.lives === 0
        ? 'Three missed tickets ended service.'
        : 'The kitchen reached its closing beat.'
      : 'The house quota is served.';
  return `<section class="overlay" role="dialog" aria-modal="true" aria-labelledby="sheet-name"><div class="modal-card">
    <div class="receipt-head"><span>SAFFRON SHIFT</span><span>Nº ${number(g.shift ? g.shift - 1 : 0)}</span></div>
    <p class="eyebrow">${paused ? 'Service paused' : 'Service sheet · closed'}</p>
    <h2 id="sheet-name">${paused ? 'Take a breath.' : g.status === 'won' ? 'Full house.' : 'Kitchen closed.'}</h2>
    <p>${paused ? 'Your tickets and station clocks are held.' : reason}</p>
    ${ended && g.status === 'lost' ? `<p class="last-call">${escapeText(call?.text ?? g.log.at(-1) ?? '')}</p>` : ''}
    <div class="score-breakdown"><div><span>Served</span><b>${g.served} / ${g.required}</b></div><div><span>Best chain</span><b>${g.maxCombo}×</b></div><div><span>Beat bonus</span><b>+${Math.max(0, g.limit - g.turn) * 15}</b></div><div><span>Service score</span><b>${score(g)}</b></div>${best ? `<div><span>Career best</span><b>${best}</b></div>` : ''}</div>
    ${ended && entries.length ? `<ol class="bill">${entries.map((o) => `<li><span>Nº ${number(o.id)}</span><b>${RECIPES[o.recipe].name}</b><em>${o.state === 'failed' ? 'Missed' : 'Served'}</em></li>`).join('')}</ol>` : ''}
    <button class="primary" data-a="${paused ? 'resume' : lesson ? 'graduate' : g.status === 'won' ? 'claim' : 'retry'}">${paused ? 'RESUME' : lesson ? 'START CAREER' : g.status === 'won' ? 'NEXT SHIFT →' : 'INSTANT RETRY'}</button>
    <button data-nav="home">CAFÉ PASS</button></div></section>`;
}

export function service(
  g: State,
  lesson: boolean,
  paused: boolean,
  selected: number,
  active: Active | undefined,
  guide: boolean,
  call: Call | undefined,
  best: number,
) {
  const legal = legalActions(g);
  const choices = g.orders.filter((o) => o.state === 'waiting');
  const sel = choices.find((o) => o.id === selected);
  const rec = sel ? RECIPES[sel.recipe] : undefined;
  const priority = g.orders
    .filter((o) => o.vip && o.state === 'ready')
    .sort((a, b) => a.deadline - b.deadline)[0];
  const nextServe = legal.some((a) => a.type === 'serve'),
    nextClean = legal.some((a) => a.type === 'clean');
  const running = g.status === 'playing' && !paused;
  const guideStart = legal.find((a) => a.type === 'start' && a.order === selected);
  const header = lesson
    ? 'First Service'
    : active?.mode === 'endless'
      ? 'Endless service'
      : SHIFTS[g.shift - 1]?.title;
  const context = lesson
    ? 'Training'
    : active?.mode === 'daily'
      ? `Daily ${active.index + 1}/3`
      : active?.mode === 'endless'
        ? `Streak ${active.chain}`
        : `Shift ${g.shift}/48`;
  const rail = choices
    .map((o) => {
      const r = RECIPES[o.recipe],
        left = o.deadline - g.turn;
      return `<button class="ticket ${selected === o.id ? 'selected' : ''} ${left <= 6 ? 'urgent' : ''}" data-key="ticket-${o.id}" data-order="${o.id}" aria-pressed="${selected === o.id}" aria-label="Ticket ${o.id + 1}, ${r.name}, ${r.station}, ${left} beats left${o.vip ? ', VIP' : ''}${o.allergy ? ', allergy clearance needed' : ''}">
      <span class="clip"></span><span class="ticket-top"><span>Nº ${number(o.id)}</span><span>${left}B</span></span>${dish(o.recipe)}
      <b>${r.name}</b><small>${o.vip ? mark('vip') + ' VIP · ' : ''}${o.allergy ? mark('allergy') + ' Clean · ' : ''}${r.station}</small></button>`;
    })
    .join('');
  const benches = stations
    .map((st) => {
      const job = g.jobs[st],
        order = job ? g.orders[job.order] : undefined;
      const ready = order?.state === 'ready',
        target = rec?.station === st && !!sel;
      const canAct = job
        ? legal.some((a) => a.type === 'serve' && a.station === st)
        : target && !!guideStart;
      const clean = legal.some((a) => a.type === 'clean' && a.station === st);
      const preview = !job && target,
        id = order?.recipe ?? (preview ? sel?.recipe : undefined);
      const open = isOpen(g, st);
      const lostId = call?.scorched?.[st];
      const burned = lostId !== undefined && !job ? g.orders[lostId] : undefined;
      const risk = !!(
        job &&
        order &&
        ready &&
        Math.min(job.burnAt - g.turn, order.deadline - g.turn + 1) <= 1
      );
      const vipBlock = ready && !canAct && priority;
      const denied = job
        ? vipBlock
          ? `Serve VIP Nº ${number(priority.id)} at ${priority.station} first.`
          : `Cooking until beat ${job.readyAt}.`
        : target
          ? !open
            ? 'Blackout. Wait for power.'
            : 'Allergy ticket. Clean this station first.'
          : 'Select a matching ticket.';
      const dirty = g.dirty[st];
      const label = order
        ? RECIPES[order.recipe].name
        : burned
          ? RECIPES[burned.recipe].name
          : preview
            ? rec!.name
            : !open
              ? 'No power'
              : dirty
                ? 'Used station'
                : 'Standby';
      const info =
        job && order
          ? ready
            ? `${risk ? 'Last call' : 'Ready'} · ${job.burnAt - g.turn}B to burn`
            : `Cook · ${job.readyAt - g.turn}B`
          : burned
            ? 'Scorched'
            : preview
              ? canAct
                ? `${Math.max(1, rec!.duration - Number(g.loadout.includes('sharp')))}B to cook`
                : !open
                  ? 'Blackout'
                  : 'Clean first'
              : dirty
                ? 'Scrub available'
                : 'Clean surface';
      return `<article data-key="station-${st}" class="station ${job ? 'occupied' : ''} ${ready ? 'ready' : ''} ${risk ? 'risk' : ''} ${!open && !job ? 'blackout' : ''} ${preview ? 'preview-target' : ''} ${dirty ? 'dirty' : ''}">
      <div class="st-head">${mark(st)}<b>${st}</b></div>
      <div class="cooker art-${st}" aria-hidden="true"><span class="light"></span>${preview ? `<span class="queue-tag">Nº ${number(sel!.id)}</span>` : ''}${burned ? dish(burned.recipe, 'scorch') : id !== undefined && !preview ? dish(id, ready ? 'ready' : 'cook') : ''}${job && !ready ? `<i data-key="steam-${g.turn}" class="steam"></i>` : ''}${call?.station === st ? `<i data-key="event-${g.turn}" class="fx fx-${call.effect}"></i>` : ''}</div>
      <div class="st-copy"><small>${order ? `${order.vip ? (order.state === 'ready' && order.deadline === priority?.deadline ? 'VIP first · ' : 'VIP · ') : ''}Nº ${number(order.id)}` : burned ? `Lost Nº ${number(burned.id)}` : preview ? `Nº ${number(sel!.id)} · queued` : !open ? 'Power off' : dirty ? 'Surface used' : 'At rest'}</small>
      <strong>${label}</strong><span class="clock">${info}</span>${order ? `<small class="due">Due in ${order.deadline - g.turn}B</small>` : ''}</div>
      <div class="station-buttons"><button class="st-btn ${canAct ? (job ? 'serve-btn' : 'cook-btn') : ''}" data-kitchen="${st}" aria-disabled="${!canAct || !running}" data-reason="${denied}" ${!running ? 'disabled' : ''}>${job ? (vipBlock ? 'VIP first' : ready ? 'Serve' : 'Cooking') : 'Cook'}${guide && canAct ? ' →' : ''}</button>
      ${clean ? `<button class="clean" data-clean="${st}" aria-label="Clean ${st}">Clean</button>` : ''}</div></article>`;
    })
    .join('');
  const arriving = g.orders.find((o) => o.state === 'upcoming');
  return `<div class="worktop family-${g.family}" data-key="worktop" ${running ? '' : 'inert'}>
    <header class="top-bar"><button class="icon-btn" data-a="pause" aria-label="Pause">${mark('pause')}</button><div class="shift-meta play-heading"><small>${context} · ${family[g.family]} district</small><h1>${header}</h1></div><button class="icon-btn" data-nav="home" aria-label="Café home">${mark('home')}</button></header>
    <div class="hud">${[
      ['Beat', g.turn + '/' + g.limit],
      ['Served', g.served + '/' + g.required],
      ['Score', g.score + (g.combo > 1 ? ' · ' + g.combo + '×' : '')],
    ]
      .map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`)
      .join(
        '',
      )}<div><small>Passes</small><b class="pips" aria-label="${g.lives} chances">${[0, 1, 2].map((i) => `<i class="${i < g.lives ? 'on' : ''}"></i>`).join('')}</b></div></div>
    <div class="rail-heading"><h2>Order rail</h2><span>${choices.length} waiting${arriving ? ` · Next +${arriving.release - g.turn}B` : ''}</span></div>
    <div class="tickets" role="region" aria-label="Active tickets" tabindex="0">${rail || `<span class="no-ticket">${arriving ? 'Next ticket in ' + (arriving.release - g.turn) + ' beats' : 'All tickets are on the line'}</span>`}</div>
    <div class="bench-heading"><h2>The hot line</h2><span>${g.family === 'normal' ? 'Steady service' : g.family + ' service'}</span></div>
    <div class="stations">${benches}</div>
    <div class="pass-status" role="status"><span class="log-line">${call?.text ?? (lesson ? 'Choose a ticket, then cook at its station.' : escapeText(g.log.at(-1) || 'Pass open.'))}</span>${call?.detail ? `<small>${call.detail}</small>` : ''}</div>
    <div class="pass-bar"><button data-pass="serve" ${nextServe && running ? '' : 'disabled'}>Serve</button><button data-pass="clean" ${nextClean && running ? '' : 'disabled'}>Clean</button><button data-a="wait" ${running ? '' : 'disabled'}>Wait <span>+1B</span></button></div>
    ${lesson && g.served >= 1 ? '<button class="primary graduate" data-a="graduate">START SHIFT 1 →</button>' : ''}</div>
    ${!running ? sheet(g, lesson, paused, best, call) : ''}`;
}
