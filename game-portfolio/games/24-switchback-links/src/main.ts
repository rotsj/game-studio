import './style.css';
import {
  HOLES,
  TECHNIQUES,
  TECH_COST,
  shot,
  tick,
  gatePos,
  type Ball,
  type Technique,
} from './rules';
import {
  freshSession,
  validSession,
  dailyHoles,
  bankScore,
  buy,
  equip,
  type SessionSave,
  type Mode,
} from './session';
import { readStored, writeStored, registerPWA, Sound, defaultAudio } from './platform';
const KEY = 'switchback-links-save',
  app = document.querySelector<HTMLDivElement>('#app')!;
const save = readStored<SessionSave>(
  KEY,
  () => ({ ...freshSession(), reduced: defaultAudio().reducedMotion }),
  validSession,
);
let view = 'home',
  mode: Mode = 'career',
  hole = 0,
  dailyIndex = 0,
  day = '',
  dailyTotal = 0,
  runAlt = false,
  runBag: Technique[] = ['draw', 'punch', 'bank'],
  tech: Technique = 'draw',
  ball: Ball | undefined,
  paused = false,
  notes = false,
  clock = 0,
  raf = 0,
  lastFrame = 0,
  accumulator = 0,
  startedAt = 0,
  drag: { x: number; y: number; endX: number; endY: number } | undefined;
const sound = new Sound(
  { music: save.music, sfx: save.audio, reducedMotion: save.reduced },
  [130.81, 164.81, 196, 261.63],
  'triangle',
);
const utc = () => new Date().toISOString().slice(0, 10),
  current = () => HOLES[hole];
const descriptions: Record<Technique, string> = {
  draw: 'Gentle right curve; full rolling range.',
  punch: 'Low, short flight. Stops quickly on landing.',
  bank: 'Preserves more speed when bouncing off the side rails.',
  skip: 'Crosses one continuous water band per shot.',
  brake: 'Strong braking for a precise short approach.',
  windcut: 'Resists crosswinds across the wind fields.',
};
function syncRun() {
  if (view !== 'play') return;
  save.active = {
    mode,
    hole,
    daily: day,
    dailyIndex,
    bag: [...runBag],
    strokes: ball?.strokes ?? 0,
    startedAt,
    ball: ball ? { ...ball } : undefined,
    clock,
    tech,
    alt: runAlt,
    dailyTotal,
  };
}
function persist() {
  syncRun();
  writeStored(KEY, save);
}
function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
}
function begin(m: Mode, h = 0) {
  mode = m;
  day = utc();
  dailyIndex = 0;
  dailyTotal = 0;
  hole = m === 'daily' ? dailyHoles(day)[0] : h;
  runAlt = m === 'career' && save.alt;
  runBag = m === 'daily' ? ['draw', 'punch', 'bank'] : ([...save.bag] as Technique[]);
  tech = runBag[0];
  ball = undefined;
  clock = 0;
  startedAt = Date.now();
  paused = false;
  notes = false;
  view = 'play';
  persist();
  render();
}
function resumeSaved() {
  const active = save.active;
  if (!active) return;
  mode = active.mode;
  hole = active.hole;
  day = active.daily;
  dailyIndex = active.dailyIndex;
  dailyTotal = active.dailyTotal;
  runAlt = active.alt;
  runBag = [...active.bag] as Technique[];
  tech = active.tech as Technique;
  ball = active.ball ? { ...active.ball } : undefined;
  clock = active.clock;
  startedAt = active.startedAt;
  paused = false;
  notes = false;
  view = 'play';
  render();
}
function coverArt() {
  return `<svg class="landscape" viewBox="0 0 360 218" aria-hidden="true"><rect width="360" height="218" fill="#d5d59a"/><circle cx="291" cy="43" r="27" fill="#ef703d"/><path d="M0 106L90 42l84 39L270 59l90 51v108H0" fill="#777b3b"/><path d="M0 137l90-64 84 39 96-20 90 49v77H0" fill="#a6ad57"/><path d="M0 160l91-63 81 39 97-20 91 49" fill="none" stroke="#eee6bb" stroke-width="6"/><path d="M24 218v-42l76-52 72 35 89-18 73 43v34" fill="#bfd479"/><path d="M59 190c38-76 81 35 145-27 21-20 43-20 57-10" fill="none" stroke="#173b76" stroke-width="3" stroke-dasharray="5 8"/><circle cx="59" cy="190" r="7" fill="#173b76"/><ellipse cx="264" cy="154" rx="13" ry="6" fill="#173b76"/><path d="M264 154v-73l38 15-38 14" fill="#ef703d" stroke="#173b76" stroke-width="3"/></svg>`;
}
const homeButton = '<button data-a="home">← CLUBHOUSE</button>';
function card(body: string) {
  app.innerHTML = `<main class="paper">${body}</main>`;
  bind();
  window.scrollTo(0, 0);
}
function render() {
  stop();
  drag = undefined;
  app.className = save.reduced ? 'quiet' : '';
  if (view !== 'play' || paused || notes) sound.stop();
  if (view === 'home')
    return card(
      `<section class="cover"><p class="kicker">THE POCKET GOLF SOCIETY</p><h1>SWITCHBACK<br><span>LINKS</span></h1>${coverArt()}<p class="lede">Get the ball into the cup in as few shots as possible. Aim, choose a shot and set its power; watch the slopes and wind.</p><button data-a="new" class="primary">START COURSE</button>${save.active ? `<button data-a="continue">CONTINUE ROUND<small>${save.active.mode === 'daily' ? 'DAILY · ' + save.active.daily : 'HOLE ' + (save.active.hole + 1)}</small></button>` : ''}<button data-a="daily">UTC DAILY · SIX HOLES</button><nav><button data-a="map">COURSE MAP</button><button data-a="bag">CLUB BAG</button><button data-a="stats">SCORECARD</button><button data-a="settings">SETTINGS</button><button data-a="credits">CREDITS</button></nav><small>${save.medals.length}/48 medals · ${save.coins} tokens · ${save.holes.length}/48 unlocked</small></section>`,
    );
  if (view === 'map')
    return card(
      `${homeButton}<p class="kicker">SIX LANDSCAPES · FORTY-EIGHT LINES</p><h2>COURSE MAP</h2><p>${save.alt ? 'Alternate' : 'Standard'} tees · best stroke counts below. Finish a hole to open the next.</p><div class="map">${HOLES.map((h, i) => `<button data-hole="${i}" ${save.holes.includes(i) ? '' : 'disabled'}><b>${i + 1}</b><small>${h.terrain}</small><i>${(save.alt ? save.altScores : save.scores)[i] || '—'}</i></button>`).join('')}</div>`,
    );
  if (view === 'bag')
    return card(
      `${homeButton}<p class="kicker">MAKE EACH CLUB COUNT</p><h2>THREE-CLUB BAG <em>${save.coins} tokens</em></h2><p>Choose a slot, then fit an owned club. Your active round keeps its starting bag.</p><div class="slots">${save.bag.map((t, i) => `<button data-slot="${i}" class="${save.equipped === i ? 'on' : ''}">${i + 1} · ${t.toUpperCase()}</button>`).join('')}</div><div class="gear">${TECHNIQUES.map((t) => `<article><h3>${t.toUpperCase()}</h3><p>${descriptions[t]}</p><button ${save.unlocked.includes(t) ? `data-fit="${t}"` : `data-buy="${t}" ${save.coins < TECH_COST[t] ? 'disabled' : ''}`}>${save.unlocked.includes(t) ? (save.bag[save.equipped] === t ? 'FITTED' : save.bag.includes(t) ? 'IN ANOTHER SLOT' : 'FIT THIS SLOT') : `BUY · ${TECH_COST[t]} TOKENS`}</button></article>`).join('')}</div><p>Earn 1/2/3 tokens for clay/silver/gold. Improving a best score pays only the medal difference; alternate tees have separate awards.</p>`,
    );
  if (view === 'stats')
    return card(
      `${homeButton}<p class="kicker">ONE BETTER THAN LAST TIME</p><h2>SCORECARD</h2><p>${save.stats.wins} cups · ${save.stats.shots} shots · ${save.medals.length}/48 medals</p><p>Daily best: ${save.dailyBest[utc()] ?? '—'} strokes (${utc()})</p><button data-a="alt">ALTERNATE TEE · ${save.alt ? 'ON' : 'OFF'}</button><div class="map score">${HOLES.map((h, i) => `<span><b>${i + 1}</b><i>${(save.alt ? save.altScores : save.scores)[i] || '—'}</i><small>PAR ${h.par}</small></span>`).join('')}</div>`,
    );
  if (view === 'settings')
    return card(
      `${homeButton}<p class="kicker">YOUR CLUBHOUSE</p><h2>FIELD NOTES</h2><div class="settings">${[
        ['audio', 'Effects'],
        ['music', 'Course tones'],
        ['reduced', 'Reduced motion'],
      ]
        .map(
          ([k, n]) =>
            `<button data-toggle="${k}" aria-pressed="${save[k as 'audio' | 'music' | 'reduced']}">${n} · ${save[k as 'audio' | 'music' | 'reduced'] ? 'ON' : 'OFF'}</button>`,
        )
        .join(
          '',
        )}</div><p>Hidden windows pause the round and suspend audio. Your saved ball keeps its exact lie and motion.</p>`,
    );
  if (view === 'credits')
    return card(
      `${homeButton}<p class="kicker">SMALL WORLDS · 24</p><h2>SWITCHBACK LINKS</h2>${coverArt()}<p>Original course geometry, vector landscape, canvas materials and triangle-wave score. Visual research: Golf Peaks, for olive terrain, cream scorecards and confident portrait composition. No reference art or course layouts are bundled.</p><p>Forty-eight holes, six terrain families, alternate tees, six club techniques and a six-hole UTC daily. No ads or purchases.</p>`,
    );
  if (view === 'learn')
    return card(
      `${homeButton}<p class="kicker">FIRST TEE</p><h2>REACH THE CUP.<br>USE FEWER STROKES.</h2>${coverArt()}<p>Touch near the ball, pull away from the cup, and release. A longer pull adds power. Wait for the ball to settle, choose a club, then play from its new lie.</p><p>Sink the ball slowly inside the cup rim to finish the hole. Water and the outer boundary cost a stroke and reset the ball, so choose a safer line.</p><button data-a="practice" class="primary">Practice one swing</button><button data-a="skiplearn">Start the first hole</button>`,
    );
  if (view === 'career-result')
    return card(
      `${homeButton}<p class="kicker">FORTY-EIGHT HOLES COMPLETE</p><h2>THE LONG WAY<br>HOME.</h2>${coverArt()}<p>You completed all six landscapes. Improve your medals, refit your bag, and try the alternate tees for another set of lines.</p><button data-a="stats" class="primary">SCORECARD</button><button data-a="map">CHOOSE A HOLE</button>`,
    );
  if (view === 'daily-result')
    return card(
      `${homeButton}<p class="kicker">${day} · SIX HOLES COMPLETE</p><h2>SCORECARD</h2><div class="result-number">${dailyTotal}<small>STROKES</small></div><p>Daily best: ${save.dailyBest[day]} strokes. Standard tees and the starter bag keep this daily comparable.</p><button data-a="daily" class="primary">PLAY TODAY AGAIN</button>`,
    );
  const h = current(),
    label = mode === 'daily' ? `DAILY ${dailyIndex + 1}/6` : `HOLE ${hole + 1}/48`;
  app.innerHTML = `<main class="play"><header><button data-a="pause" aria-label="Pause">Ⅱ</button><b>${label}<small>${h.terrain.toUpperCase()} · PAR ${h.par}${runAlt ? ' · ALT' : ''}${mode === 'daily' ? ' · ' + day : ''}</small></b><button data-a="home" aria-label="Clubhouse">⌂</button></header><section class="hud"><span>STROKES <b>${ball?.strokes ?? 0}</b></span><span>${ball?.holed ? 'CUP MADE' : ball?.wet ? 'OUT — RETRY' : ball && !ball.resting ? 'BALL IN MOTION' : 'PULL FROM BALL'}</span></section><canvas data-testid="course" width="640" height="860" aria-label="Golf course"></canvas><div class="clubs">${runBag.map((t, i) => `<button data-tech="${t}" class="${tech === t ? 'on' : ''}" ${ball && !ball.resting && !ball.holed && !ball.wet ? 'disabled' : ''}>${t.toUpperCase()}<small>${i + 1}</small></button>`).join('')}</div><p class="club-note">${descriptions[tech]}</p><div class="actions"><button data-a="retry">RETRY HOLE</button>${ball?.holed ? '<button data-a="bank" class="primary">BANK SCORE</button>' : '<button data-a="notes">READ GREEN</button>'}</div>${paused || notes ? `<section class="sheet" role="dialog"><p class="kicker">${notes ? 'READ THE GREEN' : 'ROUND PAUSED'}</p><h2>${notes ? h.terrain.toUpperCase() : 'Hold the line.'}</h2><p>${notes ? 'Sand brakes hard. Ice carries far. Water needs a skip or a route around. Side rails reward bank shots. Moving bars change their position while the ball rolls. Pull away from your intended direction.' : 'Your exact ball and club are saved.'}</p><button data-a="resume">RESUME</button><button data-a="retry">RESTART HOLE</button><button data-a="home">CLUBHOUSE</button></section>` : ''}</main>`;
  bind();
  draw();
  if (!paused && !notes) {
    sound.resume();
    loop();
  }
}
function bank() {
  if (!ball?.holed) return;
  if (mode === 'daily') {
    dailyTotal += ball.strokes;
    dailyIndex++;
    if (dailyIndex === 6) {
      save.dailyBest[day] = Math.min(save.dailyBest[day] ?? Infinity, dailyTotal);
      save.active = undefined;
      view = 'daily-result';
      ball = undefined;
      writeStored(KEY, save);
      render();
      return;
    }
    hole = dailyHoles(day)[dailyIndex];
  } else {
    bankScore(save, hole, ball.strokes, current().par, runAlt);
    if (hole === 47) {
      save.active = undefined;
      view = 'career-result';
      ball = undefined;
      writeStored(KEY, save);
      render();
      return;
    }
    hole++;
  }
  ball = undefined;
  clock = 0;
  persist();
  render();
}
function bind() {
  app.querySelectorAll<HTMLButtonElement>('button').forEach(
    (b) =>
      (b.onclick = () => {
        sound.unlock();
        const a = b.dataset.a;
        if (a === 'new') view = 'learn';
        else if (a === 'practice' || a === 'skiplearn') {
          begin('career');
          return;
        } else if (a === 'continue') {
          resumeSaved();
          return;
        } else if (a === 'daily') {
          begin('daily');
          return;
        } else if (a === 'home') {
          persist();
          view = 'home';
        } else if (['map', 'bag', 'stats', 'settings', 'credits'].includes(a ?? '')) view = a!;
        else if (a === 'pause') {
          paused = true;
          persist();
        } else if (a === 'resume') {
          paused = false;
          notes = false;
        } else if (a === 'retry') {
          ball = undefined;
          clock = 0;
          paused = false;
          notes = false;
          persist();
        } else if (a === 'bank') {
          bank();
          return;
        } else if (a === 'alt') {
          save.alt = !save.alt;
          persist();
        } else if (a === 'notes') {
          notes = true;
          persist();
        } else if (b.dataset.hole !== undefined) {
          const id = Number(b.dataset.hole);
          if (save.holes.includes(id)) begin('career', id);
          return;
        } else if (b.dataset.tech) {
          if (!ball || ball.resting) {
            tech = b.dataset.tech as Technique;
            persist();
          }
        } else if (b.dataset.slot !== undefined) {
          save.equipped = Number(b.dataset.slot);
          persist();
        } else if (b.dataset.buy) {
          buy(save, b.dataset.buy);
          persist();
        } else if (b.dataset.fit) {
          equip(save, save.equipped, b.dataset.fit);
          persist();
        } else if (b.dataset.toggle) {
          const k = b.dataset.toggle as 'audio' | 'music' | 'reduced';
          save[k] = !save[k];
          sound.settings = { sfx: save.audio, music: save.music, reducedMotion: save.reduced };
          persist();
        }
        render();
      }),
  );
  const c = app.querySelector<HTMLCanvasElement>('canvas');
  if (!c) return;
  const point = (e: PointerEvent) => {
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * 320) / r.width, y: ((e.clientY - r.top) * 430) / r.height };
  };
  c.onpointerdown = (e) => {
    if (paused || notes || (ball && (ball.holed || ball.wet || !ball.resting))) return;
    const p = point(e),
      origin = ball ?? {
        x: runAlt ? current().alt.x : current().tee,
        y: runAlt ? current().alt.y : current().teeY,
      };
    if (Math.hypot(p.x - origin.x, p.y - origin.y) > 36) return;
    e.preventDefault();
    drag = { ...p, endX: p.x, endY: p.y };
    c.setPointerCapture(e.pointerId);
  };
  c.onpointermove = (e) => {
    if (!drag) return;
    const p = point(e);
    drag.endX = p.x;
    drag.endY = p.y;
    draw();
  };
  c.onpointercancel = () => {
    drag = undefined;
    draw();
  };
  c.onpointerup = (e) => {
    if (!drag || paused || notes) return;
    const p = point(e),
      dx = drag.x - p.x,
      dy = p.y - drag.y;
    drag = undefined;
    if (Math.hypot(dx, dy) < 8) {
      draw();
      return;
    }
    ball = shot(
      current(),
      Math.atan2(dx, dy),
      Math.min(1, Math.hypot(dx, dy) / 130),
      tech,
      ball,
      runAlt,
    );
    save.stats.shots++;
    persist();
    sound.tone(220, 0.08, 0.08);
    render();
  };
}
function loop() {
  stop();
  if (view !== 'play' || paused || notes || !ball || ball.holed || ball.wet || ball.resting) return;
  lastFrame = performance.now();
  accumulator = 0;
  const frame = (now: number) => {
    if (view !== 'play' || paused || notes || !ball) return;
    accumulator += Math.min(50, Math.max(0, now - lastFrame));
    lastFrame = now;
    while (accumulator >= 1000 / 60 && !ball.holed && !ball.wet && !ball.resting) {
      tick(ball, current(), tech, clock / 60);
      clock++;
      accumulator -= 1000 / 60;
    }
    draw();
    if (!ball.holed && !ball.wet && !ball.resting) raf = requestAnimationFrame(frame);
    else {
      sound.tone(ball.holed ? 660 : ball.wet ? 90 : 330, 0.15, 0.06);
      persist();
      render();
    }
  };
  raf = requestAnimationFrame(frame);
}
function draw() {
  const c = app.querySelector<HTMLCanvasElement>('canvas');
  if (!c) return;
  const x = c.getContext('2d')!,
    h = current();
  x.setTransform(2, 0, 0, 2, 0, 0);
  x.clearRect(0, 0, 320, 430);
  x.fillStyle = '#eee6bb';
  x.fillRect(0, 0, 320, 430);
  x.fillStyle = '#173b76';
  x.fillRect(14, 18, 292, 394);
  const colors = {
    fairway: '#a6ad57',
    sand: '#d9854d',
    water: '#2767a2',
    ice: '#a6d9d4',
    bank: '#777b3b',
    wind: '#bfd479',
  };
  for (const z of h.zones) {
    x.fillStyle = colors[z.kind];
    x.fillRect(z.x, z.y, z.w, z.h);
    x.save();
    x.beginPath();
    x.rect(z.x, z.y, z.w, z.h);
    x.clip();
    x.lineWidth = 1;
    x.strokeStyle = z.kind === 'water' ? '#65a8bb' : z.kind === 'sand' ? '#f0be74' : '#eee6bb55';
    if (z.kind === 'water' || z.kind === 'ice') {
      for (let y = z.y + 8; y < z.y + z.h; y += 13) {
        x.beginPath();
        for (let px = z.x; px <= z.x + z.w; px += 4) {
          const py = y + Math.sin(px / 12) * 2;
          px === z.x ? x.moveTo(px, py) : x.lineTo(px, py);
        }
        x.stroke();
      }
    } else if (z.kind === 'sand') {
      x.fillStyle = '#f0be74';
      for (let py = z.y + 5; py < z.y + z.h; py += 10)
        for (let px = z.x + 5; px < z.x + z.w; px += 13) x.fillRect(px + (py % 3) * 2, py, 2, 2);
    } else if (z.kind === 'fairway') {
      for (let y = 40; y < 410; y += 27) {
        x.beginPath();
        x.moveTo(20, y);
        x.bezierCurveTo(120, y - 28, 220, y + 28, 300, y);
        x.stroke();
      }
    } else if (z.kind === 'wind') {
      for (let py = z.y + 18; py < z.y + z.h; py += 38) {
        x.beginPath();
        x.moveTo(60, py);
        x.lineTo(220, py);
        x.lineTo(h.wind >= 0 ? 210 : 70, py - 5);
        x.stroke();
      }
    }
    x.restore();
  }
  for (const g of h.gates) {
    const p = gatePos(g, clock / 60);
    x.fillStyle = '#173b76';
    x.fillRect(p.x - 17, p.y - 7, 34, 14);
    x.fillStyle = '#ef703d';
    x.fillRect(p.x - 15, p.y - 5, 30, 10);
  }
  const tee = { x: runAlt ? h.alt.x : h.tee, y: runAlt ? h.alt.y : h.teeY };
  x.fillStyle = '#eee6bb';
  x.fillRect(tee.x - 13, tee.y + 11, 26, 4);
  x.strokeStyle = '#173b76';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(h.cup, h.cupY);
  x.lineTo(h.cup, h.cupY - 35);
  x.stroke();
  x.fillStyle = '#ef703d';
  x.beginPath();
  x.moveTo(h.cup, h.cupY - 35);
  x.lineTo(h.cup + 24, h.cupY - 27);
  x.lineTo(h.cup, h.cupY - 18);
  x.fill();
  x.fillStyle = '#173b76';
  x.beginPath();
  x.ellipse(h.cup, h.cupY, 11, 8, 0, 0, Math.PI * 2);
  x.fill();
  const b = ball ?? tee;
  if (!ball?.holed) {
    x.fillStyle = '#173b7655';
    x.beginPath();
    x.ellipse(b.x + 3, b.y + 5, 9, 5, 0, 0, 7);
    x.fill();
    x.fillStyle = ball?.wet ? '#ef703d' : '#173b76';
    x.beginPath();
    x.arc(b.x, b.y, 6, 0, 7);
    x.fill();
    x.fillStyle = '#eee6bb';
    x.beginPath();
    x.arc(b.x - 2, b.y - 2, 2, 0, 7);
    x.fill();
  }
  if (drag) {
    x.strokeStyle = '#173b76';
    x.lineWidth = 2;
    x.setLineDash([5, 4]);
    x.beginPath();
    x.moveTo(b.x, b.y);
    x.lineTo(drag.endX, drag.endY);
    x.stroke();
    x.setLineDash([]);
    x.strokeStyle = '#ef703d';
    x.beginPath();
    x.moveTo(b.x, b.y);
    x.lineTo(b.x + (drag.x - drag.endX) * 0.6, b.y + (drag.y - drag.endY) * 0.6);
    x.stroke();
  }
  x.fillStyle = '#173b76';
  x.font = 'bold 10px ui-monospace';
  x.fillText(`${String(h.id + 1).padStart(2, '0')} / ${h.terrain.toUpperCase()}`, 26, 397);
  if (ball?.holed) {
    x.fillStyle = '#eee6bb';
    x.fillRect(68, 178, 184, 62);
    x.fillStyle = '#173b76';
    x.textAlign = 'center';
    x.font = 'bold 24px Georgia';
    x.fillText('A fine line.', 160, 208);
    x.font = '11px ui-monospace';
    x.fillText(`${ball.strokes} STROKES · PAR ${h.par}`, 160, 226);
    x.textAlign = 'left';
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && view === 'play') {
    paused = true;
    persist();
    render();
  }
});
window.addEventListener('pagehide', () => {
  persist();
  stop();
  sound.stop();
});
Object.assign(window as unknown as Record<string, unknown>, {
  __switchbackSnapshot: () =>
    structuredClone({
      view,
      mode,
      hole,
      dailyIndex,
      dailyTotal,
      day,
      tech,
      ball,
      bag: runBag,
      alt: runAlt,
      paused,
      clock,
      save,
    }),
});
registerPWA();
render();
