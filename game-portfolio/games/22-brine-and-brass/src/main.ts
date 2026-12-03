import './style.css';
import {
  COMMISSIONS,
  RIGS,
  REGIONS,
  REGION_RULES,
  SPECIES,
  buy,
  equip,
  fallback,
  settle,
  start,
  step,
  steer,
  valid,
  release,
  turn,
  redive,
  cargo,
  haulValue,
  progress,
  fishX,
  hazardX,
  current,
  dailySeed,
  type Expedition,
  type Shape,
} from './rules';
import { Sound, readStored, registerPWA, writeStored } from './platform';
const KEY = 'brine-brass-save',
  app = document.querySelector<HTMLDivElement>('#app')!;
let data = readStored(KEY, fallback, valid),
  screen = 'menu',
  last = 0,
  acc = 0,
  raf = 0,
  holding = false,
  phase = '',
  lastMessage = '',
  lesson = 0,
  practiced = false,
  settingsBack = 'menu',
  region = 0,
  commission = 0;
const sound = new Sound(data.settings, [98, 146.83, 196, 164.81, 110, 146.83], 'sine');
const save = () => writeStored(KEY, data),
  btn = (text: string, action: string, extra = '') =>
    `<button data-action="${action}" ${extra}>${text}</button>`;
const top = (text: string) =>
  `<header><span class="brand-mark">B<span>+</span>B</span><strong>${text}</strong>${screen === 'game' ? btn('Ⅱ', 'pause', 'data-testid="pause" aria-label="Pause dive"') : btn('‹', 'menu', 'aria-label="Return to dock"')}</header>`;
const money = (n: number) => Math.floor(n).toLocaleString('en');
function show(next: string) {
  cancelAnimationFrame(raf);
  raf = 0;
  holding = false;
  sound.stop();
  if (screen === 'game') save();
  screen = next;
  render();
  window.scrollTo(0, 0);
  if (next === 'game') {
    last = performance.now();
    acc = 0;
    sound.resume();
    raf = requestAnimationFrame(draw);
  }
}
function launch(mode: Expedition['mode'] = 'survey') {
  const day = new Date().toISOString().slice(0, 10),
    seed = mode === 'daily' ? dailySeed(day) : Date.now() >>> 0;
  data.run = start(
    seed,
    mode === 'daily' ? seed % 6 : region,
    mode === 'daily' ? [] : data.loadout,
    mode === 'daily' ? (seed % 6) * 8 : commission,
    mode,
  );
  save();
  lesson = 0;
  practiced = false;
  show(data.seen ? 'game' : 'tutorial');
}
function menu() {
  return `${top('THE SALVAGE OFFICE')}<main class="cover"><div class="cover-art"><div class="wordmark"><small>ABYSSAL FIELD COMPANY</small><h1>BRINE<br><em>& BRASS</em></h1></div><svg class="trawler" viewBox="0 0 400 240" aria-hidden="true"><path fill="#ff6957" d="M72 91L292 91L266 139L107 139Z"/><path fill="#e9bb48" d="M141 55H227V91H141ZM172 25H183V55H172Z"/><path stroke="#67e2da" stroke-width="3" fill="none" d="M21 147Q67 130 111 149T202 149T295 149T393 147M30 170Q74 153 126 171T236 171T380 171M48 196Q91 180 153 197T286 197T397 197M281 102V221Q281 235 297 235Q316 235 316 218"/><path stroke="#142c3d" stroke-width="6" d="M157 66H169M181 66H193M205 66H217"/><circle cx="322" cy="42" r="24" fill="#e9bb48"/></svg></div><p class="tagline">Catch visible specimens, avoid coral, then reel them up without snapping the line.</p><div class="dock-log"><span>${data.codex.length}<small>SPECIES</small></span><span>${data.completed.length}<small>WARRANTS</small></span><span>${money(data.credits)}<small>BRASS NOTES</small></span></div>${data.run ? btn(`Continue · ${REGIONS[data.run.region]}`, 'continue', 'data-testid="continue" class="continue"') : ''}${btn('Start the first dive', 'new', 'class="gold" data-testid="new-game"')}${btn('View regions and warrants', 'ledger', 'class="chart-link"')}<div class="mode-row">${btn('Daily voyage', 'daily')}${btn('Endless salvage', 'endless')}</div><footer>${btn('Settings', 'settings', 'data-testid="settings"')}${btn('Credits', 'credits', 'data-testid="credits"')}</footer></main>`;
}
function tutorial() {
  return `${top('APPRENTICE FIELD NOTES')}<main class="paper tutorial"><small>LESSON ${lesson + 1} OF 2</small><h1>${lesson === 0 ? 'Follow the<br><em>living light.</em>' : 'Mind the<br><em>brass line.</em>'}</h1><p>${lesson === 0 ? 'Drag anywhere in the water to move your line. A visible specimen is caught when it crosses the hook. Red moving coral shears damage the rig.' : 'Hold REEL to rise quickly. Release before tension reaches the red zone. A heavy haul heats the winch faster. Released fish make room and count toward rescue warrants.'}</p><div class="training"><span class="training-line ${practiced ? 'moved' : ''}"></span><b>${lesson === 0 ? '◈' : '64%'}</b></div>${btn(lesson === 0 ? 'Try steering to the lantern' : 'Try releasing a hot winch', 'practice', 'data-testid="practice"')}${practiced ? `<p class="success">${lesson === 0 ? 'The line follows your intent. Currents can still push it aside.' : 'Tension falls to 36%. Reeling again now is safer.'}</p>` : ''}${btn(lesson === 0 ? 'NEXT FIELD NOTE' : 'LOWER THE HOOK', 'lesson', `class="gold" ${practiced ? '' : 'disabled'} ${lesson === 1 ? 'data-testid="tutorial-start"' : 'data-testid="lesson-next"'}`)}</main>`;
}
function game() {
  return `${top(REGIONS[data.run!.region].toUpperCase())}<main class="dive"><div class="instruments"><span>DEPTH<b id="depth"></b></span><span>RIG<b id="integrity"></b></span><span>CARGO<b id="cargo"></b></span></div><div class="chart-wrap"><canvas data-testid="game-board" aria-label="Drag the line to visible sea specimens"></canvas><div id="outcome" class="outcome" hidden></div></div><div class="warrant"><small id="warrant-name"></small><b id="warrant-progress"></b></div><p class="dispatch" id="dispatch" role="status"></p><div class="tension"><i id="heat"></i><span id="heat-text"></span></div><div class="deck-controls" id="active-controls"><button data-testid="reel" data-action="reel" class="reel">REEL <small>HOLD TO RISE</small></button>${btn('Surface early', 'surface', 'data-testid="surface"')}${btn('Release last fish', 'release', 'data-testid="release"')}</div><div class="deck-controls" id="bank-controls" hidden>${btn('BANK THE HAUL', 'bank', 'data-testid="bank" class="gold"')}${btn('Risk another descent', 'redive', 'data-testid="redive"')}</div><div id="loss-controls" hidden>${btn('Try this depth again', 'restart', 'data-testid="retry" class="gold"')}${btn('Return to the dock', 'menu')}</div><p class="field-note" id="field-note"></p></main>`;
}
function ledger() {
  return `${top('CHARTS & WARRANTS')}<main class="ledger"><h1>Six living<br><em>depths.</em></h1><p>Complete two different warrants in a region to earn the next permit. A successful bank preserves tagged discoveries, including fish you released.</p><div class="regions">${REGIONS.map((name, i) => btn(`<b>0${i + 1}</b><span>${name}<small>${REGION_RULES[i].depth}m · ${data.completed.filter((id) => COMMISSIONS[id].region === i).length}/8 warrants</small></span>`, `region:${i}`, `${i > data.unlocked ? 'disabled' : ''} ${region === i ? 'aria-pressed="true"' : ''}`)).join('')}</div><h2>${REGIONS[region]}</h2><p>${REGION_RULES[region].rule}</p><div class="commissions">${COMMISSIONS.filter(
    (c) => c.region === region,
  )
    .map((c) =>
      btn(
        `<b>${data.completed.includes(c.id) ? '✓ ' : ''}${c.label}</b><span>${c.kind === 'tag' ? `Tag ${c.goal} different local species` : c.kind === 'salvage' ? `Land ${c.goal} notes of cargo` : c.kind === 'release' ? `Release ${c.goal} living specimens` : `Reach ${c.goal}m and land 2 specimens`}</span><small>${c.reward} notes · ${data.completed.includes(c.id) ? 'completed' : 'unclaimed'}</small>`,
        `commission:${c.id}`,
        `${commission === c.id ? 'aria-pressed="true"' : ''} data-commission="${c.id}"`,
      ),
    )
    .join(
      '',
    )}</div>${btn('SAIL THIS WARRANT', 'sail', 'class="gold" data-testid="sail"')}<h2>The rig locker <small>${money(data.credits)} notes</small></h2><p>Fit one hook, one line and one lantern. Each rig trades one strength for another.</p><div class="rigs">${RIGS.map((r) => `<article><b>${r.name}</b><p>${r.detail}</p>${data.loadout.includes(r.id) ? '<strong class="fitted">FITTED</strong>' : data.rigs.includes(r.id) ? btn('Fit this rig', `equip:${r.id}`) : btn(`${r.cost} notes`, `buy:${r.id}`, data.credits < r.cost ? 'disabled' : '')}</article>`).join('')}</div><h2>Specimen codex <small>${data.codex.length}/36</small></h2><div class="codex">${SPECIES.map((s) => `<article class="${data.codex.includes(s.id) ? 'found' : ''}"><b>${data.codex.includes(s.id) ? s.name : 'Uncharted specimen'}</b><small>${REGIONS[s.region]} · ${s.trait}</small></article>`).join('')}</div><h2>Logbook</h2><p>${data.stats.dives} banked voyages · ${data.stats.catches} landed specimens · ${data.stats.lost} lost rigs · ${Math.floor(data.stats.bestDepth)}m record · ${data.stats.bestChain} descents in one haul.</p>${Object.entries(
    data.stats.daily,
  )
    .slice(-7)
    .map(([d, n]) => `<p>${d}: ${money(n)} notes</p>`)
    .join('')}${btn('Return to dock', 'menu')}</main>`;
}
function settings() {
  return `${top('BRIDGE SETTINGS')}<main class="paper"><h1>The quieter<br><em>water.</em></h1>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label>${k === 'sfx' ? 'Rig sounds' : k === 'music' ? 'Deep-water music' : 'Reduced motion'}<input type="checkbox" data-setting="${k}" data-testid="${k}" ${data.settings[k] ? 'checked' : ''}></label>`).join('')}<p>Sound begins only after a gesture. The rig pauses when you leave this window.</p>${btn('Return', 'settings-back', 'data-testid="back" class="gold"')}</main>`;
}
function render() {
  document.documentElement.classList.toggle('quiet', data.settings.reducedMotion);
  app.innerHTML =
    screen === 'menu'
      ? menu()
      : screen === 'tutorial'
        ? tutorial()
        : screen === 'game'
          ? game()
          : screen === 'ledger'
            ? ledger()
            : screen === 'settings'
              ? settings()
              : screen === 'pause'
                ? `${top('THE LINE IS HELD')}<main class="paper"><h1>Let the<br><em>water wait.</em></h1>${btn('Continue the dive', 'resume', 'class="gold" data-testid="resume"')}${btn('Restart this voyage', 'restart', 'data-testid="restart"')}${btn('Settings', 'settings', 'data-testid="settings"')}${btn('Return to dock', 'menu')}</main>`
                : `${top('CREW MANIFEST')}<main class="paper"><h1>Brine<br><em>& Brass.</em></h1><p>An original portrait salvage game. Sea creatures, research warrants, ship illustration, underwater geometry, audio and writing were created for this project.</p><p>Visual research: Ridiculous Fishing EX, official App Store screenshots. Bold portrait action and saturated light informed the composition. No reference-game assets are bundled.</p><p>Canvas 2D and TypeScript. Independent installation, offline play and local saves. No purchases, ads or accounts.</p>${btn('Return to dock', 'menu')}</main>`;
  if (screen === 'game') {
    phase = '';
    lastMessage = '';
    hud();
    const canvas = app.querySelector('canvas')!;
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      move(e);
    };
    canvas.onpointermove = move;
    const reel = app.querySelector<HTMLButtonElement>('[data-testid=reel]')!;
    reel.onpointerdown = (e) => {
      holding = true;
      reel.setPointerCapture(e.pointerId);
      sound.unlock();
    };
    reel.onpointerup = reel.onpointercancel = () => {
      holding = false;
    };
  }
}
function move(e: PointerEvent) {
  if (screen !== 'game' || !data.run) return;
  const box = app.querySelector('canvas')!.getBoundingClientRect();
  steer(data.run, (e.clientX - box.left) / box.width);
}
app.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-action]');
  if (!b || b.disabled) return;
  sound.unlock();
  const a = b.dataset.action!;
  if (a === 'reel') return;
  if (a === 'new' || a === 'sail') launch();
  else if (a === 'daily' || a === 'endless') launch(a);
  else if (a === 'continue' || a === 'resume') {
    if (data.run) {
      region = data.run.region;
      commission = data.run.commission;
    }
    show('game');
  } else if (a === 'pause') show('pause');
  else if (a === 'restart') {
    if (data.run)
      data.run = start(
        data.run.seed,
        data.run.region,
        data.loadout,
        data.run.commission,
        data.run.mode,
      );
    save();
    show('game');
  } else if (a === 'practice') {
    practiced = true;
    render();
    sound.tone(294);
  } else if (a === 'lesson') {
    if (!practiced) return;
    if (lesson === 0) {
      lesson++;
      practiced = false;
      render();
    } else {
      data.seen = true;
      save();
      show('game');
    }
  } else if (a === 'surface') {
    if (data.run) turn(data.run);
    hud();
  } else if (a === 'release') {
    if (data.run) release(data.run);
    hud();
    save();
  } else if (a === 'bank') {
    const earned = settle(data);
    app.dataset.lastBank = String(earned);
    data.run = null;
    save();
    show('ledger');
    sound.unlock();
    sound.tone(660, 0.25);
  } else if (a === 'redive') {
    if (data.run) data.run = redive(data.run) ?? data.run;
    save();
    show('game');
  } else if (a.startsWith('region:')) {
    const n = Number(a.slice(7));
    if (n <= data.unlocked) {
      region = n;
      commission = n * 8;
      render();
    }
  } else if (a.startsWith('commission:')) {
    commission = Number(a.slice(11));
    render();
  } else if (a.startsWith('buy:')) {
    buy(data, Number(a.slice(4)));
    save();
    render();
  } else if (a.startsWith('equip:')) {
    equip(data, Number(a.slice(6)));
    save();
    render();
  } else if (a === 'settings') {
    settingsBack = screen;
    show('settings');
  } else if (a === 'settings-back') show(settingsBack);
  else show(a);
});
app.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.setting) {
    data.settings[el.dataset.setting as keyof typeof data.settings] = el.checked;
    sound.settings = data.settings;
    save();
    document.documentElement.classList.toggle('quiet', data.settings.reducedMotion);
  }
});
function hud() {
  const r = data.run;
  if (screen !== 'game' || !r) return;
  const text = (id: string, v: string) => {
    document.getElementById(id)!.textContent = v;
  };
  text('depth', `${Math.floor(r.depth)}m`);
  text('integrity', `${Math.round(r.integrity)}%`);
  text('cargo', `${cargo(r)}/${r.gear.capacity}`);
  const c = COMMISSIONS[r.commission];
  text(
    'warrant-name',
    r.mode === 'survey' ? c.label : r.mode === 'daily' ? 'DAILY VOYAGE' : 'ENDLESS SALVAGE',
  );
  text(
    'warrant-progress',
    r.mode === 'survey' ? `${Math.floor(progress(r))} / ${c.goal}` : `${haulValue(r)} notes`,
  );
  text('dispatch', r.message);
  text('heat-text', `TENSION ${Math.round(r.tension)}%`);
  const heat = document.getElementById('heat')!;
  heat.style.width = `${Math.min(100, r.tension)}%`;
  heat.classList.toggle('hot', r.tension > 70);
  text(
    'field-note',
    r.phase === 'descent'
      ? `${REGION_RULES[r.region].rule} Drag toward visible specimens.`
      : r.phase === 'ascent'
        ? 'Hold to reel. Release before the coral zone.'
        : `Signature ${r.seed} · ${r.chain} descent${r.chain === 1 ? '' : 's'} · ${haulValue(r)} notes`,
  );
  app.querySelector<HTMLButtonElement>('[data-testid=release]')!.disabled = !r.catches.length;
  app.querySelector<HTMLButtonElement>('[data-testid=surface]')!.disabled = r.phase !== 'descent';
  app.querySelector<HTMLButtonElement>('[data-testid=reel]')!.disabled = r.phase !== 'ascent';
  if (r.message !== lastMessage) {
    lastMessage = r.message;
    if (r.message.includes('·')) sound.tone(330, 0.12);
  }
  if (phase !== r.phase) {
    phase = r.phase;
    holding = false;
    document.getElementById('active-controls')!.hidden = ['landed', 'lost'].includes(phase);
    document.getElementById('bank-controls')!.hidden = phase !== 'landed';
    document.getElementById('loss-controls')!.hidden = phase !== 'lost';
    const out = document.getElementById('outcome')!;
    out.hidden = !['landed', 'lost'].includes(phase);
    out.dataset.outcome = phase;
    out.innerHTML =
      phase === 'landed'
        ? `<small>DECK SECURED</small><h2>${r.catches.length} living stories.</h2><p>${haulValue(r)} brass notes aboard</p>`
        : phase === 'lost'
          ? '<small>THE LINE WENT DARK</small><h2>The sea keeps this haul.</h2>'
          : '';
    if (phase === 'lost') save();
    if (['landed', 'lost'].includes(phase)) {
      save();
      sound.stop();
    }
  }
}
function specimen(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  shape: Shape,
  color: string,
  scale = 1,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (shape === 'ray') {
    ctx.moveTo(-26, 0);
    ctx.quadraticCurveTo(0, -30, 26, 0);
    ctx.quadraticCurveTo(8, 5, 0, 15);
    ctx.quadraticCurveTo(-8, 5, -26, 0);
  } else if (shape === 'eel') {
    ctx.moveTo(-26, 2);
    ctx.bezierCurveTo(-6, -19, 7, 17, 29, -5);
    ctx.lineTo(27, 4);
    ctx.bezierCurveTo(7, 26, -4, -10, -26, 9);
  } else if (shape === 'orb') {
    ctx.arc(0, 0, 17, Math.PI, 0);
    ctx.lineTo(17, 7);
    ctx.lineTo(-17, 7);
    for (let n = -12; n <= 12; n += 8) {
      ctx.moveTo(n, 7);
      ctx.quadraticCurveTo(n + 8, 18, n, 26);
    }
  } else if (shape === 'crab') {
    ctx.ellipse(0, 0, 18, 12, 0, 0, 7);
    for (const n of [-1, 1]) {
      ctx.moveTo(n * 12, 0);
      ctx.lineTo(n * 28, -11);
      ctx.lineTo(n * 24, -22);
      ctx.moveTo(n * 12, 6);
      ctx.lineTo(n * 28, 16);
    }
  } else if (shape === 'crown') {
    ctx.moveTo(-25, 7);
    ctx.lineTo(-22, -17);
    ctx.lineTo(-9, -7);
    ctx.lineTo(0, -24);
    ctx.lineTo(10, -7);
    ctx.lineTo(24, -17);
    ctx.lineTo(25, 7);
    ctx.quadraticCurveTo(0, 22, -25, 7);
  } else {
    ctx.moveTo(-25, 0);
    ctx.quadraticCurveTo(-3, -19, 24, 0);
    ctx.quadraticCurveTo(-3, 19, -25, 0);
    ctx.lineTo(-34, -11);
    ctx.lineTo(-34, 11);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#062337';
  ctx.beginPath();
  ctx.arc(9, -3, 3, 0, 7);
  ctx.fill();
  ctx.restore();
}
function draw(t: number) {
  raf = 0;
  if (screen !== 'game' || !data.run) return;
  const r = data.run;
  acc += Math.min(250, t - last);
  last = t;
  while (acc >= 100) {
    const before = r.phase;
    step(r, holding);
    if (before !== 'lost' && r.phase === 'lost') data.stats.lost++;
    acc -= 100;
  }
  hud();
  const canvas = app.querySelector('canvas')!,
    box = canvas.getBoundingClientRect(),
    ctx = canvas.getContext('2d')!,
    dpr = Math.min(devicePixelRatio, 2);
  if (
    canvas.width !== Math.round(box.width * dpr) ||
    canvas.height !== Math.round(box.height * dpr)
  ) {
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const w = box.width,
    h = box.height,
    hy = h * 0.55,
    scale = h / 65;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, ['#126276', '#7d383e', '#334c8c', '#144564', '#3c365c', '#0a3546'][r.region]);
  g.addColorStop(1, '#041626');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let n = 0; n < 22; n++) {
    const y = (((n * 41 - r.depth * scale) % h) + h) % h;
    ctx.strokeStyle = '#5de7d225';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(w - 12, y);
    ctx.stroke();
    if (n % 3 === 0 && y > 35 && r.depth + (y - hy) / scale >= 0) {
      ctx.fillStyle = '#a5d9d2';
      ctx.font = '9px system-ui';
      ctx.fillText(`${Math.floor(r.depth + (y - hy) / scale)}m`, 6, y - 3);
    }
  }
  for (let n = 0; n < 9; n++) {
    const y = (n * 57 + (data.settings.reducedMotion ? 0 : r.tick * 2)) % h,
      x = 25 + ((n * 73) % Math.max(1, w - 50));
    ctx.strokeStyle = '#68e1de44';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + current(r) * 700, y - 5);
    ctx.stroke();
  }
  const sonar = (r.region === 4 ? 15 : 35) * r.gear.vision,
    nextFish = r.fish.find((f) => !f.taken && f.depth >= r.depth);
  for (const f of r.fish) {
    const y = hy + (f.depth - r.depth) * scale;
    if (f.taken || y < 0 || y > h || Math.abs(f.depth - r.depth) > sonar) continue;
    const s = SPECIES[f.species],
      x = fishX(r, f) * w;
    specimen(
      ctx,
      x,
      y,
      s.shape,
      ['#5fe9d2', '#ff8b79', '#b2a1ff', '#ffdb62', '#ffa35d', '#f69dde'][f.species % 6],
      0.7,
    );
    ctx.fillStyle = '#e7f2ce';
    ctx.font = '9px system-ui';
    ctx.textAlign = 'center';
    if (f === nextFish) ctx.fillText(s.name, Math.max(65, Math.min(w - 65, x)), y + 26);
  }
  ctx.textAlign = 'left';
  const hx = hazardX(r) * w;
  ctx.strokeStyle = '#ff6557';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(hx - 14, hy + 20);
  ctx.lineTo(hx, hy - 8);
  ctx.lineTo(hx + 14, hy + 20);
  ctx.stroke();
  ctx.strokeStyle = '#efc255';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 0);
  ctx.quadraticCurveTo(r.line * w + current(r) * 500, hy * 0.6, r.line * w, hy);
  ctx.stroke();
  ctx.fillStyle = '#f8cb57';
  ctx.beginPath();
  ctx.arc(r.line * w, hy, 8, 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#fff0c1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(r.line * w, hy, r.gear.radius * w, 0, 7);
  ctx.stroke();
  ctx.fillStyle = '#f1d795';
  ctx.font = 'bold 11px system-ui';
  ctx.fillText(r.phase === 'ascent' ? '↑ ASCENT' : '↓ DESCENT', 12, 22);
  ctx.fillStyle = '#061d2ed9';
  ctx.fillRect(0, h - 29, w, 29);
  ctx.fillStyle = '#f1d795';
  ctx.fillText(`WARRANT ${r.commission + 1} · HAUL ${r.chain}`, 12, h - 11);
  if (!['landed', 'lost'].includes(r.phase)) raf = requestAnimationFrame(draw);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'game') show('pause');
});
window.addEventListener('pagehide', () => {
  save();
  sound.stop();
  cancelAnimationFrame(raf);
});
(window as unknown as { __brine: { state: () => typeof data } }).__brine = {
  state: () => structuredClone(data),
};
registerPWA();
render();
