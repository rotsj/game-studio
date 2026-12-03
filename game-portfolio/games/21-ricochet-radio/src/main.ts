import { Table, fresh, valid, stationFor, stations, advance, type Save } from './rules';
import { readStored, writeStored, Sound, registerPWA } from './platform';
import './style.css';
const app = document.querySelector<HTMLDivElement>('#app')!;
let save = readStored<Save>('ricochet-radio-save', fresh, valid),
  table = new Table(save),
  screen: 'menu' | 'how' | 'play' | 'settings' | 'credits' = 'menu',
  paused = false,
  raf = 0,
  last = 0,
  accumulated = 0,
  selected = save.station;
let trails: { x: number; y: number }[][] = [];
const sound = new Sound(save.settings, [130.81, 196, 146.83, 220], 'square');
function persist() {
  save.physics = table.snapshot();
  writeStored('ricochet-radio-save', save);
}
function begin(station = selected, mode: Save['mode'] = 'campaign', tutorial = true) {
  save = {
    ...fresh(station),
    unlocked: save.unlocked,
    tuned: save.tuned,
    circuits: [...save.circuits],
    daily: { ...save.daily },
    chain:
      mode === 'endless' && save.mode === 'endless' && save.ended === 'won' ? save.chain + 1 : 0,
    bestChain: save.bestChain,
    active: true,
    best: [...save.best],
    settings: save.settings,
    mode,
  };
  table = new Table(save);
  trails = [];
  paused = false;
  screen = tutorial ? 'how' : 'play';
  sound.resume();
  persist();
  render();
}
function radioArt() {
  return `<svg viewBox="0 0 360 250" aria-hidden="true"><rect width="360" height="250" fill="#f5e8bb"/><path d="M30 210V44H330V210" fill="#063443" stroke="#ef5139" stroke-width="10"/><circle cx="180" cy="119" r="67" fill="#f5e8bb" stroke="#f3b62d" stroke-width="9"/><path d="M70 154c46-75 174-75 220 0M92 173c36-49 140-49 176 0" fill="none" stroke="#007f89" stroke-width="12"/><circle cx="180" cy="122" r="10" fill="#ef5139"/><path d="M52 42h256M78 220h204" stroke="#ef5139" stroke-width="7" stroke-dasharray="18 8"/></svg>`;
}
function render() {
  cancelAnimationFrame(raf);
  app.className = save.settings.reducedMotion ? 'quiet' : '';
  const st = screen === 'menu' ? stations[selected] : stationFor(save);
  if (screen === 'menu') {
    sound.stop();
    app.innerHTML = `<main class="cover"><p class="micro">CARRIER SIGNAL · 1938</p><h1>RICOCHET<br><span>RADIO</span></h1>${radioArt()}<p class="tag">Launch a ball and use the flippers to hit the numbered targets in order. Finish the mission before you lose all your balls.</p><div class="dial"><button data-action="prev" aria-label="Previous station">‹</button><p><b>${st.title}</b><small>${st.family.toUpperCase()} · ${selected + 1}/42</small></p><button data-action="next" aria-label="Next station">›</button></div><p class="mission">${st.note}</p><button data-testid="new-game" class="primary">Play this table</button>${save.active ? '<button data-testid="continue">CONTINUE SIGNAL</button>' : ''}<div class="mode"><button data-action="daily">DAILY SIGNAL</button><button data-action="endless">OPEN CHANNEL</button></div><nav><button data-testid="settings">Settings</button><button data-testid="credits">Station notes</button></nav><p class="micro">${save.unlocked + 1}/42 STATIONS · ${save.tuned} TRANSMISSIONS TUNED</p><p class="micro">CIRCUITS: ${save.circuits.length ? save.circuits.join(' · ') : 'Complete four broadcasts for the first circuit'}</p><p class="micro">DAILY BEST: ${Object.values(save.daily).length ? Math.max(...Object.values(save.daily)) : 0} · LONGEST CHANNEL: ${save.bestChain}</p></main>`;
  } else if (screen === 'how')
    app.innerHTML = `<main class="page"><p class="micro">FIRST TRANSMISSION</p><h2>Two thumbs.<br>One signal.</h2><p>Tap the lower left or right field to fire that flipper. Drag upward from the central field to aim and launch; drag farther for more power. Relaunch when a carrier returns to the lower field. The numbered bulbs at the top are the mission; hit them in order, then clear the station target.</p><div class="lesson"><button data-action="practice">TAP A FLIPPER</button><span id="lesson">The cabinet is waiting.</span></div><button data-testid="tutorial-start" disabled>OPEN THE AIR</button></main>`;
  else if (screen === 'settings')
    app.innerHTML = `<main class="page"><p class="micro">ENGINEER'S PANEL</p><h2>Set the<br>receiver.</h2>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label>${k === 'music' ? 'Broadcast tone' : k === 'sfx' ? 'Cabinet mechanics' : 'Reduced motion'}<input data-testid="${k}" type="checkbox" ${save.settings[k] ? 'checked' : ''}></label>`).join('')}<button data-testid="back">Return to radio</button></main>`;
  else if (screen === 'credits')
    app.innerHTML = `<main class="page"><p class="micro">STATION NOTES</p><h2>Signals are<br>made, not found.</h2><p>Ricochet Radio is an original signal-routing pinball campaign. Forty-two broadcast stations change objectives: ordered relays, gates, storms, echoes, signal choices and multiball. Matter.js drives its collision bodies; cabinet art, stories and tones are original.</p><p>Earned circuits: Vector Coil increases flipper force by 32%; Amber Limiter adds 15% launch power; Echo Valve extends a phrase from 15 to 20 seconds; Storm Lens extends the scoring window from 2 to 4 seconds. The daily board uses stock equipment.</p><p>Visual study: INKS by State of Play, consulted for its portrait composition and paint-like confidence, not copied art or mechanics.</p><button data-testid="back">Return</button></main>`;
  else {
    const familyStatus =
      st.family === 'gates'
        ? `GATES ${save.gate}/2`
        : st.family === 'echo'
          ? `ECHO ${save.echo ? Math.ceil(save.echo / 60) + 's' : 'OUT'}`
          : st.family === 'storm'
            ? `STORM ${save.combo ? 'LIVE' : 'ARM'}`
            : st.family === 'choice'
              ? `BAND ${save.branch ?? 'CHOOSE'}`
              : st.family === 'multiball'
                ? `CARRIERS ${table.balls.length}`
                : `ORDER LOCKED`;
    app.innerHTML = `<main class="game" data-testid="game-board"><header><button data-testid="pause" aria-label="Pause">Ⅱ</button><span>STATION ${st.title}<small>${st.family.toUpperCase()} BAND</small></span><b id="score">${save.score}<small>SIGNAL</small></b></header><div class="strip"><b>RELAY ${save.mission}/${st.relay.length}</b><span>${st.relay.map((r, i) => `<i class="${i < save.mission ? 'live' : ''}">${r + 1}</i>`).join('')}</span><b id="family-status">${familyStatus}</b></div><canvas id="table" width="720" height="1140" aria-label="Signal-routing pinball table"></canvas><p class="objective">${st.note}<span>Target ${st.target} · ${save.lives} carriers left · ${save.circuits.length ? save.circuits.at(-1) : 'no circuit fitted'}</span></p><div class="flippers"><button data-action="flip-left" aria-label="Left flipper">LEFT<br><small>FLIP</small></button><button data-action="plunger" aria-label="Launch carrier">LAUNCH</button><button data-action="flip-right" aria-label="Right flipper">RIGHT<br><small>FLIP</small></button></div>${paused || save.ended ? `<section class="overlay" role="dialog"><p class="micro">${save.ended === 'won' ? 'BROADCAST RECEIVED' : save.ended === 'lost' ? 'CARRIER LOST' : 'AIR HELD'}</p><h2>${save.ended === 'won' ? 'Signal carried.' : save.ended === 'lost' ? 'Static takes it.' : 'Pause the dial.'}</h2><p>${save.ended === 'won' ? `+1 tuned · ${save.circuits.at(-1) ?? 'next circuit at four transmissions'}` : 'Your signal is stored locally.'}</p><button data-testid="resume">${save.ended === 'won' ? (save.mode === 'endless' ? 'Next transmission' : save.mode === 'daily' ? 'Retry daily' : save.station === 41 ? 'Encore final station' : 'Next station') : save.ended === 'lost' ? 'Retune station' : 'Resume'}</button><button data-testid="restart">Restart</button><button data-testid="back">Station board</button></section>` : ''}</main>`;
    draw();
    if (!paused && !save.ended) {
      sound.resume();
      run();
    } else sound.stop();
  }
  bind();
  window.scrollTo(0, 0);
}
function draw() {
  const c = document.querySelector<HTMLCanvasElement>('#table');
  if (!c) return;
  const x = c.getContext('2d')!,
    s = 2,
    st = stationFor(save);
  x.save();
  x.scale(s, s);
  x.clearRect(0, 0, 360, 570);
  x.fillStyle = '#062d3b';
  x.fillRect(0, 0, 360, 570);
  x.strokeStyle = '#f5e8bb';
  x.lineWidth = 5;
  x.beginPath();
  x.moveTo(140, 556);
  x.lineTo(11, 556);
  x.lineTo(11, 11);
  x.lineTo(349, 11);
  x.lineTo(349, 556);
  x.lineTo(220, 556);
  x.stroke();
  x.fillStyle = '#ef5139';
  x.font = 'bold 9px ui-monospace';
  x.textAlign = 'center';
  x.fillText('DRAIN ↓', 180, 564);
  x.textAlign = 'left';
  x.strokeStyle = '#2e556180';
  x.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    x.beginPath();
    x.arc(180, 300, 65 + i * 24, Math.PI * 0.15, Math.PI * 0.85);
    x.stroke();
  }
  x.fillStyle = '#46677488';
  x.font = 'bold 30px Georgia';
  x.textAlign = 'center';
  x.fillText('RICOCHET', 180, 350);
  x.font = '11px ui-monospace';
  x.fillText('CARRIER ' + String(st.id + 1).padStart(2, '0'), 180, 371);
  x.textAlign = 'left';
  if (!save.settings.reducedMotion) {
    for (const [i, b] of table.balls.entries()) {
      const path = (trails[i] ??= []);
      if (
        !paused &&
        (!path.length || path.at(-1)!.x !== b.position.x || path.at(-1)!.y !== b.position.y)
      )
        path.push({ x: b.position.x, y: b.position.y });
      if (path.length > 32) path.shift();
      for (let n = 1; n < path.length; n++) {
        x.strokeStyle = i ? '#ef5139' : '#f3b62d';
        x.globalAlpha = (n / path.length) * 0.55;
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(path[n - 1].x, path[n - 1].y);
        x.lineTo(path[n].x, path[n].y);
        x.stroke();
      }
      trails[i] = path;
    }
    x.globalAlpha = 1;
  }
  x.fillStyle = '#ef5139';
  x.fillRect(17, 17, 326, 18);
  x.fillStyle = '#f3b62d';
  x.fillRect(166, 38, 28, 16);
  for (const body of table.world.bodies.filter(
    (b) => b.isStatic && !b.isSensor && b.collisionFilter.mask !== 0,
  )) {
    x.beginPath();
    body.vertices.forEach((v, i) => (i ? x.lineTo(v.x, v.y) : x.moveTo(v.x, v.y)));
    x.closePath();
    x.fillStyle = table.gates.includes(body) ? '#ef5139' : '#007f89';
    x.fill();
    x.strokeStyle = '#f5e8bb';
    x.lineWidth = 1;
    x.stroke();
  }
  table.relays.forEach((r) => {
    x.strokeStyle = '#007f89';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(r.position.x, r.position.y, 24, 0, Math.PI * 2);
    x.stroke();
    x.beginPath();
    x.arc(r.position.x, r.position.y, 16, 0, 7);
    const id = Number(r.label.slice(6));
    x.fillStyle =
      id === st.relay[save.mission] ? '#f3b62d' : save.relay.includes(id) ? '#00a0a5' : '#88a4a8';
    x.fill();
    x.fillStyle = '#062d3b';
    x.font = 'bold 14px system-ui';
    x.fillText(String(id + 1), r.position.x - 4, r.position.y + 5);
  });
  table.gates.forEach((g, i) => {
    if (!save.gateKeys.includes(i)) {
      x.fillStyle = '#ef5139';
      x.fillRect(g.position.x - 5, g.position.y - 55, 10, 110);
    }
  });
  for (const p of table.sensors.filter((q) => !q.label.startsWith('relay:'))) {
    x.beginPath();
    x.arc(p.position.x, p.position.y, 18, 0, 7);
    x.fillStyle =
      p.label === 'amber'
        ? '#f3b62d'
        : p.label === 'teal'
          ? '#00a0a5'
          : p.label === 'storm'
            ? '#ef5139'
            : '#f5e8bb';
    x.fill();
    x.fillStyle = '#062d3b';
    x.font = 'bold 8px system-ui';
    x.fillText(p.label.toUpperCase(), p.position.x - 14, p.position.y + 3);
  }
  for (const b of table.balls) {
    x.beginPath();
    x.arc(b.position.x, b.position.y, 10, 0, 7);
    x.fillStyle = '#f5e8bb';
    x.fill();
    x.strokeStyle = '#ef5139';
    x.stroke();
  }
  x.strokeStyle = '#00a0a5';
  x.lineWidth = 9;
  x.beginPath();
  x.moveTo(48, 495);
  x.lineTo(145, 545);
  x.moveTo(312, 495);
  x.lineTo(215, 545);
  x.stroke();
  x.fillStyle = '#f5e8bb';
  x.font = 'bold 10px system-ui';
  x.fillText(`${st.family.toUpperCase()} · ${save.branch ?? 'DRAG ↑ TO AIM'}`, 20, 550);
  x.restore();
}
function tick(t: number) {
  if (paused || screen !== 'play' || save.ended) return;
  const d = Math.min(50, t - last);
  last = t;
  accumulated += d;
  while (accumulated >= 1000 / 60 && !save.ended) {
    const events = advance(table);
    accumulated -= 1000 / 60;
    for (const e of events) sound.tone(e.type === 'storm' ? 520 : 300, 0.06);
  }
  if (save.ended) {
    persist();
    render();
    return;
  }
  draw();
  document.querySelector('#score')!.innerHTML = `${save.score}<small>SIGNAL</small>`;
  const st = stationFor(save);
  document.querySelector('.strip b')!.textContent = `RELAY ${save.mission}/${st.relay.length}`;
  document.querySelector('#family-status')!.textContent =
    st.family === 'gates'
      ? `KEYS ${save.gate}/2`
      : st.family === 'storm'
        ? `LENS ${save.stormHits} / ${Math.ceil(save.combo / 60)}s`
        : st.family === 'echo'
          ? `ECHO ${Math.ceil(save.echo / 60)}s`
          : st.family === 'choice'
            ? `BAND ${save.branch ?? 'CHOOSE'}`
            : st.family === 'multiball'
              ? `SIGNALS ${save.carrierHits.length}/2`
              : 'ORDER LOCKED';
  document.querySelector('.objective span')!.textContent =
    `Target ${st.target} · ${save.lives} carriers left · ${save.circuits.at(-1) ?? 'stock circuit'}`;
  document
    .querySelectorAll('.strip i')
    .forEach((el, i) => el.classList.toggle('live', i < save.mission));
  raf = requestAnimationFrame(tick);
}
function run() {
  last = performance.now();
  accumulated = 0;
  raf = requestAnimationFrame(tick);
}
function bind() {
  app.querySelectorAll<HTMLButtonElement>('button').forEach(
    (b) =>
      (b.onclick = () => {
        const a = b.dataset.testid ?? b.dataset.action;
        sound.unlock();
        if (a === 'new-game') begin(selected, 'campaign');
        else if (a === 'continue') {
          screen = 'play';
          paused = false;
          render();
        } else if (a === 'daily') {
          const day = new Date().toISOString().slice(0, 10);
          let n = 0;
          for (const c of day) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0;
          begin(n % 42, 'daily', false);
        } else if (a === 'endless') begin(selected, 'endless', false);
        else if (a === 'prev' || a === 'next') {
          selected = Math.max(0, Math.min(save.unlocked, selected + (a === 'next' ? 1 : -1)));
          render();
        } else if (a === 'practice') {
          b.textContent = 'SIGNAL FOUND';
          document.querySelector<HTMLButtonElement>('[data-testid="tutorial-start"]')!.disabled =
            false;
        } else if (a === 'tutorial-start') {
          screen = 'play';
          render();
        } else if (a === 'settings' || a === 'credits') {
          screen = a;
          render();
        } else if (a === 'back') {
          paused = false;
          screen = 'menu';
          selected = save.station;
          persist();
          render();
        } else if (a === 'pause') {
          paused = true;
          persist();
          render();
        } else if (a === 'resume') {
          if (save.ended) {
            begin(
              save.ended === 'won'
                ? save.mode === 'endless'
                  ? (save.station + 1) % 42
                  : save.mode === 'daily'
                    ? save.station
                    : Math.min(41, save.station + 1)
                : save.station,
              save.mode,
              false,
            );
          } else {
            paused = false;
            render();
          }
        } else if (a === 'restart') begin(save.station, save.mode, false);
        else if (a === 'flip-left' || a === 'flip-right') {
          table.flip(a === 'flip-left');
          sound.tone(160, 0.04);
        } else if (a === 'plunger') {
          table.plunger();
          sound.tone(360, 0.08);
        }
      }),
  );
  app.querySelectorAll<HTMLInputElement>('input').forEach(
    (i) =>
      (i.onchange = () => {
        save.settings[i.dataset.testid as keyof Save['settings']] = i.checked;
        sound.settings = save.settings;
        persist();
      }),
  );
  const c = document.querySelector<HTMLCanvasElement>('#table');
  let launchStart: { x: number; y: number } | undefined;
  c?.addEventListener('pointerdown', (e) => {
    if (paused || save.ended) return;
    c.setPointerCapture(e.pointerId);
    const p = (e as PointerEvent).offsetX / (c.clientWidth / 360);
    if (p < 120) table.flip(true);
    else if (p > 240) table.flip(false);
    else launchStart = { x: p, y: (e as PointerEvent).offsetY / (c.clientHeight / 570) };
  });
  c?.addEventListener('pointercancel', () => {
    launchStart = undefined;
  });
  c?.addEventListener('pointerup', (e) => {
    if (!launchStart || paused || save.ended) return;
    const end = e as PointerEvent;
    table.aimLaunch(
      end.offsetX / (c.clientWidth / 360) - launchStart.x,
      end.offsetY / (c.clientHeight / 570) - launchStart.y,
    );
    table.plunger();
    launchStart = undefined;
    sound.tone(360, 0.08);
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'play' && !save.ended) {
    paused = true;
    persist();
    render();
  }
});
(window as unknown as { __radio: { state: () => Save } }).__radio = {
  state: () => ({ ...structuredClone(save), physics: table.snapshot() }),
};
window.addEventListener('pagehide', () => {
  persist();
  sound.stop();
  cancelAnimationFrame(raf);
});
registerPWA();
render();
