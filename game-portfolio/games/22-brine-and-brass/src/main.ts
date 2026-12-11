import './style.css';
import {
  COMMISSIONS,
  RIGS,
  REGIONS,
  REGION_RULES,
  SPECIES,
  fallback,
  valid,
  cargo,
  haulValue,
  progress,
  fishX,
  dailySeed,
  type Expedition,
  type Save,
  comboMultiplier,
  safeReturnBonus,
} from './rules';
import { bathysphere, hand, icon, paintSea } from './art';
import { leaveSea, prepareSea, sightings } from './sea';
import { Sound, readStored, scheduleOffline, writeStored } from './platform';
import { restoreBrineHost, type BrineAction } from './sim/kernel';
const KEY = 'brine-brass-save',
  app = document.querySelector<HTMLDivElement>('#app')!;
const stored = readStored(
  KEY,
  () => {
    const data = fallback();
    data.settings.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return data;
  },
  valid,
);
const host = restoreBrineHost(stored);
let data: Readonly<Save> = host.getState().entities;
let screen = 'menu',
  last = 0,
  acc = 0,
  raf = 0,
  holding = false,
  phase = '',
  lastMessage = '',
  owner: number | null = null,
  prior: Expedition | null = null,
  bankReceipt: number | null = null,
  note = '',
  guided = false,
  touching = false,
  preview: number | null = null,
  lastCaught = 0,
  settingsBack = 'menu',
  region = 0,
  commission = 0;
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const quiet = () => data.settings.reducedMotion || motionPreference.matches;
const sound = new Sound(data.settings);
const save = () => writeStored(KEY, { ...data, kernel: host.save() }),
  btn = (text: string, action: string, extra = '') =>
    `<button data-action="${action}" ${extra}>${text}</button>`;
const top = (text: string) =>
  `<header><span class="brand-mark">B<span>&</span>B</span><strong>${text}</strong>${screen === 'game' ? btn(icon('pause'), 'pause', 'data-testid="pause" aria-label="Pause dive"') : btn(icon('back'), 'menu', 'aria-label="Return to dock"')}</header>`;
const money = (n: number) => Math.floor(n).toLocaleString('en');
function dispatch(action: BrineAction) {
  const before = data.run;
  const result = host.dispatch(action);
  if (action.type === 'STEER' && action.payload.acknowledge) scheduleOffline(400);
  data = result.snapshot.entities;
  sound.settings = data.settings;
  const r = data.run;
  if (action.type === 'STEP' && before && r) {
    prior = before;
    if (r.integrity < before.integrity && r.phase === 'descent') {
      sound.cue('scrape');
      note = 'Coral strike · −' + Math.round(before.integrity - r.integrity) + ' hull';
      if (!quiet())
        app
          .querySelector('.chart-wrap')
          ?.animate([{ boxShadow: 'inset 4px 0 #ff4d4d' }, { boxShadow: 'none' }], 120);
    }
    if (before.tension <= 90 && r.tension > 90) {
      sound.cue('snap');
      note = 'Overheat · specimens damaged';
    } else if (before.tension <= 70 && r.tension > 70) sound.cue('strain');
    if (before.catchCombo > 0 && r.catchCombo === 0 && r.integrity === before.integrity) {
      sound.cue('miss');
      note = 'Specimen passed · chain ended';
    }
  }
  return result.events;
}
function show(next: string) {
  cancelAnimationFrame(raf);
  raf = 0;
  holding = false;
  touching = false;
  preview = null;
  sound.stop();
  owner = null;
  prior = null;
  note = '';
  app.dataset.pressed = 'false';
  if (screen === 'game') {
    save();
    leaveSea();
  }
  screen = next;
  if (next === 'game') {
    sound.resume();
    scheduleOffline();
  }
  render();
  window.scrollTo(0, 0);
  if (next === 'game') {
    last = performance.now();
    acc = 0;
    raf = requestAnimationFrame(draw);
  }
}
function launch(mode: Expedition['mode'] = 'survey') {
  bankReceipt = null;
  const day = new Date().toISOString().slice(0, 10),
    seed = mode === 'daily' ? dailySeed(day) : !data.seen ? 22022 : Date.now() >>> 0;
  dispatch({
    type: 'START',
    payload: {
      seed,
      region: mode === 'daily' ? seed % 6 : region,
      commission: mode === 'daily' ? (seed % 6) * 8 : commission,
      mode,
    },
  });
  save();
  guided = !data.seen;
  show('game');
  sound.cue('deploy');
}
function menu() {
  return `<main class="cover"><div class="cover-heading"><span class="edition">ABYSSAL FIELD COMPANY</span>${btn(icon('gear'), 'settings', 'class="round" data-testid="settings" aria-label="Settings"')}</div><div class="wordmark"><p>THE EXPEDITION LOG</p><h1>BRINE<span>& BRASS</span></h1></div><div class="cover-art">${bathysphere()}<span class="plate plate-left">BB—22<br>RESEARCH VESSEL</span><span class="plate plate-right">MAX DEPTH<br>390 M</span></div><div class="voyage-map" aria-label="${data.unlocked + 1} of 6 regions unlocked">${REGIONS.map((_, i) => `<i class="${i <= data.unlocked ? 'open' : ''}">${String(i + 1).padStart(2, '0')}</i>`).join('')}</div><div class="cover-caption"><b>Salvage expedition</b><span>Steer to tag specimens. Land your haul before the line gives way.</span></div><div class="dock-log"><span>${data.codex.length}<small>SPECIES</small></span><span>${data.completed.length}<small>WARRANTS</small></span><span>${money(data.credits)}<small>BRASS</small></span></div><div class="launch-actions">${data.run ? btn('Resume expedition <span>↗</span>', 'continue', 'data-testid="continue" class="gold"') : ''}${btn(`Lower the hook ${icon('arrow')}`, 'new', `class="${data.run ? 'continue' : 'gold'}" data-testid="new-game"`)}${btn('Charts & rig locker <span>↗</span>', 'ledger', 'class="chart-link"')}</div><div class="mode-row">${btn('Daily voyage', 'daily')}${btn('Endless salvage', 'endless')}</div><footer><span>EXPEDITION LOG · SAVED LOCALLY</span>${btn('Crew credits', 'credits', 'data-testid="credits"')}</footer></main>`;
}
function game() {
  const r = data.run!;
  return `${top(`<span>REGION ${String(r.region + 1).padStart(2, '0')} / 06</span>${REGIONS[r.region]}`)}<main class="dive"><div class="instruments"><span>DEPTH<b id="depth"></b></span><span>HULL<b id="integrity"></b></span><span>CARGO<b id="cargo"></b></span></div><div class="voyage-strip"><span><b id="warrant-name"></b><small id="stage-rule"></small></span><strong id="warrant-progress"></strong></div><div class="chart-wrap"><canvas data-testid="game-board" tabindex="0" aria-label="Steer the hook toward fish. Left and right arrow keys steer."></canvas><div class="guide" data-testid="first-move" aria-hidden="true">${hand}</div><div id="preview" hidden aria-hidden="true"></div><div class="combo-readout"><span id="combo-label">CATCH CHAIN</span><b id="combo">×1.00</b><div id="combo-pips"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div><div id="outcome" class="outcome" hidden></div></div><div class="haul-strip"><span id="dispatch" role="status" aria-live="polite"></span><details class="hold-drawer"><summary id="haul" aria-label="Inspect unbanked cargo"></summary><div class="hold-sheet"><small>UNBANKED CARGO</small><p id="hold-list"></p></div></details></div><section class="winch-console"><div class="gauge-caption"><span>WINCH / THERMAL TENSION</span><b id="heat-text"></b></div><div class="tension"><i id="heat"></i><span class="danger-zone"></span><i class="limit"></i></div><div class="gauge-scale"><span>COOL</span><span>70</span><span>100</span></div><div id="active-controls"><button data-testid="reel" data-action="reel" class="reel">${icon('hook')}<span id="pedal-label">WINCH<small>HOLD TO REEL</small></span><b>↑</b></button><div class="utility-controls">${btn('Surface early ↑', 'surface', 'data-testid="surface"')}${btn('Release catch ↘', 'release', 'data-testid="release"')}</div></div><div id="bank-controls" hidden>${btn('BANK THE HAUL <span>↗</span>', 'bank', 'data-testid="bank" class="gold"')}${btn('Risk another descent', 'redive', 'data-testid="redive"')}</div><div id="loss-controls" hidden>${btn('Dive again <span>↻</span>', 'restart', 'data-testid="retry" class="gold"')}${btn('Return to the dock', 'menu')}</div></section><p class="field-note" id="field-note"></p><aside class="ship-log"><div class="log-plate"></div><small>SPECIMEN REGISTER</small><h2 id="observed"></h2><p id="trait"></p><hr><small>UNBANKED CARGO</small><div id="manifest"></div></aside></main>`;
}
function cut(id: number) {
  return `background-image:url(./plates/diary-${Math.floor(id / 6)}.webp);background-position:${(id % 3) * 50}% ${Math.floor((id % 6) / 3) * 100}%`;
}
function ledger() {
  return `${top('CHARTS & WARRANTS')}<main class="ledger">${bankReceipt !== null ? `<p class="bank-receipt" role="status">Banked · +${money(bankReceipt)} brass</p>` : ''}<h1>Six living<br><em>depths.</em></h1><p>Complete two different warrants in a region to earn the next permit. A successful bank preserves tagged discoveries, including fish you released.</p><div class="regions">${REGIONS.map((name, i) => btn(`<b>0${i + 1}</b><span>${name}<small>${REGION_RULES[i].depth}m · ${data.completed.filter((id) => COMMISSIONS[id].region === i).length}/8 warrants</small></span>`, `region:${i}`, `${i > data.unlocked ? 'disabled' : ''} ${region === i ? 'aria-pressed="true"' : ''}`)).join('')}</div><h2>${REGIONS[region]}</h2><p>${REGION_RULES[region].rule}</p><div class="commissions">${COMMISSIONS.filter(
    (c) => c.region === region,
  )
    .map((c) =>
      btn(
        `<i class="warrant-symbol" aria-hidden="true">${{ tag: '◎', release: '↝', salvage: '▤', deep: '↓' }[c.kind]}</i><b>${data.completed.includes(c.id) ? '✓ ' : ''}${c.label}</b><span>${c.kind === 'tag' ? `Tag ${c.goal} different local species` : c.kind === 'salvage' ? `Land ${c.goal} notes of cargo` : c.kind === 'release' ? `Release ${c.goal} living specimens` : `Reach ${c.goal}m and land 2 specimens`}</span><small>${c.reward} notes · ${data.completed.includes(c.id) ? 'completed' : 'unclaimed'}</small>`,
        `commission:${c.id}`,
        `${commission === c.id ? 'aria-pressed="true"' : ''} data-commission="${c.id}"`,
      ),
    )
    .join(
      '',
    )}</div>${btn('SAIL THIS WARRANT', 'sail', 'class="gold" data-testid="sail"')}<h2>The rig locker <small>${money(data.credits)} notes</small></h2><p>Fit one hook, one line and one lantern. Each rig trades one strength for another.</p><div class="rigs">${RIGS.map((r) => `<article><i aria-hidden="true" class="swatch" style="background-position:${(r.id % 6) * 20}% ${Math.floor(r.id / 6) * 50}%"></i><b>${r.name}</b><p>${r.detail}</p>${data.loadout.includes(r.id) ? '<strong class="fitted">FITTED</strong>' : data.rigs.includes(r.id) ? btn('Fit this rig', `equip:${r.id}`) : btn(`${r.cost} notes`, `buy:${r.id}`, data.credits < r.cost ? 'disabled' : '')}</article>`).join('')}</div><h2>Specimen codex <small>${data.codex.length}/36</small></h2><div class="codex">${SPECIES.map((s) => `<article class="${data.codex.includes(s.id) ? 'found' : ''}"><i class="diary-cut" style="${cut(s.id)}"></i><b>${data.codex.includes(s.id) ? s.name : 'Uncharted specimen'}</b><small>${REGIONS[s.region]} · ${s.trait}</small></article>`).join('')}</div><h2>Logbook</h2><p>${data.stats.dives} banked voyages · ${data.stats.catches} landed specimens · ${data.stats.lost} lost rigs · ${Math.floor(data.stats.bestDepth)}m record · ${data.stats.bestChain} descents in one haul.</p>${Object.entries(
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
  document.documentElement.classList.toggle('quiet', quiet());
  app.dataset.screen = screen;
  app.innerHTML =
    screen === 'menu'
      ? menu()
      : screen === 'game'
        ? game()
        : screen === 'ledger'
          ? ledger()
          : screen === 'settings'
            ? settings()
            : screen === 'pause'
              ? `${top('THE LINE IS HELD')}<main class="paper"><h1>Let the<br><em>water wait.</em></h1>${btn('Continue the dive', 'resume', 'class="gold" data-testid="resume"')}${btn('Restart this voyage', 'restart', 'data-testid="restart"')}${btn('Settings', 'settings', 'data-testid="settings"')}${btn('Return to dock', 'menu')}</main>`
              : `${top('CREW MANIFEST')}<main class="paper"><h1>Brine<br><em>& Brass.</em></h1><p>An original portrait salvage game. Sea creatures, research warrants, bathysphere artwork, underwater geometry, audio and writing were created for this project.</p><p>Visual research: Ridiculous Fishing EX, official App Store screenshots. Bold portrait action and saturated light informed the composition. No reference-game assets are bundled.</p><p>PixiJS, Canvas 2D and TypeScript. Independent installation, offline play and local saves. No purchases, ads or accounts.</p>${btn('Return to dock', 'menu')}</main>`;
  if (screen === 'game') {
    guided = !data.seen && data.run!.tick === 0;
    phase = '';
    lastMessage = '';
    lastCaught = data.run!.fish.filter((f) => f.taken).length;
    hud();
    const canvas = app.querySelector('canvas')!;
    canvas.onpointerdown = (e) => {
      if (owner !== null) return;
      owner = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
      sound.unlock();
      if (guided) sound.cue('sighting');
      touching = true;
      app.dataset.pressed = 'true';
      app.querySelector<HTMLElement>('.guide')!.hidden = true;
      move(e);
      paint();
    };
    canvas.onpointermove = move;
    canvas.onpointerup = (e) => {
      if (!touching || e.pointerId !== owner) return;
      move(e);
      if (preview !== null)
        dispatch({ type: 'STEER', payload: { position: preview, acknowledge: true } });
      guided = false;
      owner = null;
      touching = false;
      document.getElementById('preview')!.hidden = true;
      preview = null;
      app.dataset.pressed = 'false';
      save();
      hud();
      paint();
    };
    canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
      if (e.pointerId !== owner) return;
      owner = null;
      document.getElementById('preview')!.hidden = true;
      touching = false;
      preview = null;
      app.dataset.pressed = 'false';
      hud();
      paint();
    };
    const reel = app.querySelector<HTMLButtonElement>('[data-testid=reel]')!;
    let pedalOwner: number | null = null;
    reel.onpointerdown = (e) => {
      if (reel.disabled || pedalOwner !== null) return;
      pedalOwner = e.pointerId;
      holding = true;
      reel.classList.add('pressed');
      reel.setPointerCapture(e.pointerId);
      sound.cue('coil');
      sound.unlock();
    };
    reel.onpointerup =
      reel.onpointercancel =
      reel.onlostpointercapture =
        (e) => {
          if (e.pointerId !== pedalOwner) return;
          pedalOwner = null;
          holding = false;
          reel.classList.remove('pressed');
        };
    reel.onkeydown = (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!holding) sound.cue('coil');
        holding = true;
        reel.classList.add('pressed');
      }
    };
    reel.onkeyup = () => {
      holding = false;
      reel.classList.remove('pressed');
    };
    canvas.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      guided = false;
      dispatch({
        type: 'STEER',
        payload: {
          position: data.run!.target + (e.key === 'ArrowLeft' ? -0.07 : 0.07),
          acknowledge: true,
        },
      });
      hud();
      paint();
    };
    paint();
  }
}
function move(e: PointerEvent) {
  if (screen !== 'game' || !data.run) return;
  if (owner !== null && e.pointerId !== owner) return;
  const box = app.querySelector('canvas')!.getBoundingClientRect();
  const x = Math.max(0.04, Math.min(0.96, (e.clientX - box.left) / box.width));
  if (touching) preview = x;
  if (!guided) dispatch({ type: 'STEER', payload: { position: x } });
  const el = document.getElementById('preview')!;
  el.hidden = !touching;
  el.dataset.target = String(x);
  if (touching) paint();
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
    dispatch({ type: 'RESTART', payload: {} });
    save();
    show('game');
  } else if (a === 'surface') {
    dispatch({ type: 'SURFACE', payload: {} });
    hud();
  } else if (a === 'release') {
    const specimen = data.run?.catches.at(-1);
    if (specimen) {
      note = 'Released ' + SPECIES[specimen.species].name;
      sound.cue('release');
    }
    dispatch({ type: 'RELEASE', payload: {} });
    hud();
    save();
  } else if (a === 'bank') {
    const banked = dispatch({
      type: 'BANK',
      payload: { day: new Date().toISOString().slice(0, 10) },
    }).find((event) => event.type === 'BANKED');
    const earned = banked ? (banked.data as { earned: number }).earned : 0;
    region = data.unlocked;
    commission =
      COMMISSIONS.find((c) => c.region === region && !data.completed.includes(c.id))?.id ??
      region * 8;
    bankReceipt = earned;
    app.dataset.lastBank = String(earned);
    save();
    show('ledger');
    sound.unlock();
    sound.cue('bank');
  } else if (a === 'redive') {
    dispatch({ type: 'REDIVE', payload: {} });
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
    sound.cue('clasp');
    dispatch({ type: 'BUY', payload: { id: Number(a.slice(4)) } });
    save();
    render();
  } else if (a.startsWith('equip:')) {
    sound.cue('clasp');
    dispatch({ type: 'EQUIP', payload: { id: Number(a.slice(6)) } });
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
    dispatch({
      type: 'SETTINGS',
      payload: {
        key: el.dataset.setting as keyof Save['settings'],
        value: el.checked,
      },
    });
    save();
    document.documentElement.classList.toggle('quiet', quiet());
  }
});
function hud() {
  const r = data.run;
  if (screen !== 'game' || !r) return;
  const text = (id: string, value: string) => {
    const el = document.getElementById(id)!;
    if (el.textContent !== value) el.textContent = value;
  };
  app.dataset.guided = String(guided);
  const guide = app.querySelector<HTMLElement>('.guide')!;
  guide.hidden = !guided || touching;
  const first = sightings(r).find((f) => f.depth >= r.depth);
  if (first) {
    guide.style.left = `${Math.min(83, fishX(r, first) * 100)}%`;
    guide.style.top = `${Math.min(77, 48 + ((first.depth - r.depth) / 65) * 100)}%`;
  }
  if (!first) {
    guide.style.left = '50%';
    guide.style.top = '48%';
  }
  text('depth', `${Math.floor(r.depth)}m`);
  text('integrity', `${Math.round((r.integrity / r.gear.strength) * 100)}%`);
  document
    .getElementById('integrity')!
    .classList.toggle('warning', r.integrity / r.gear.strength < 0.3);
  text('cargo', `${cargo(r)}/${r.gear.capacity}`);
  const c = COMMISSIONS[r.commission];
  text(
    'warrant-name',
    r.mode === 'survey' ? c.label : r.mode === 'daily' ? 'Daily voyage' : `Descent ${r.chain}`,
  );
  text(
    'stage-rule',
    [
      'ROLLING TIDE',
      'THERMAL VENTS',
      'MIRROR CURRENTS',
      'CHOIR PULSES',
      'LIMITED SONAR',
      'PREDATOR RIFTS',
    ][r.region],
  );
  text(
    'warrant-progress',
    r.mode === 'survey'
      ? `${Math.min(c.goal, Math.floor(progress(r)))} / ${c.goal}${progress(r) >= c.goal ? ' ✓' : ''}`
      : `×${(1 + (r.chain - 1) * 0.15).toFixed(2)}`,
  );
  text('combo', `×${comboMultiplier(r.catchCombo ?? 0).toFixed(2)}`);
  text('combo-label', (r.catchCombo ?? 0) > 1 ? `${r.catchCombo} CATCH CHAIN` : 'CATCH CHAIN');
  document
    .querySelectorAll('#combo-pips i')
    .forEach((pip, i) => pip.classList.toggle('lit', i < (r.catchCombo ?? 0)));
  const lastFish = r.catches.at(-1)?.species;
  const observed = lastFish ?? first?.species;
  app.querySelector<HTMLElement>('.log-plate')!.hidden = observed === undefined;
  if (observed === undefined) {
    text('observed', 'No sighting');
    text('trait', 'Searching the water');
  }
  if (observed !== undefined) {
    const s = SPECIES[observed];
    text('observed', s.name);
    text('trait', s.trait);
    const plate = app.querySelector<HTMLElement>('.log-plate')!;
    if (plate.dataset.id !== String(s.id)) {
      plate.style.cssText = cut(s.id);
      plate.dataset.id = String(s.id);
    }
  }
  // Attribute each marginal brass piece exactly as the bank does, including
  // damaged legacy catches and the redive multiplier on the entire load.
  let subtotal = 0;
  const manifest = r.catches
    .map((c, index) => {
      const total = haulValue({ ...r, catches: r.catches.slice(0, index + 1) });
      const value = total - subtotal;
      subtotal = total;
      return SPECIES[c.species].name + ' · ' + value + ' brass' + (c.damaged ? ' · damaged' : '');
    })
    .join('\n');
  text('hold-list', manifest || 'Hold empty');
  text('manifest', manifest || 'Hold empty');
  if (['ascent', 'descent'].includes(r.phase)) sound.waters(r.region, r.depth, r.phase);
  text('haul', `${haulValue(r)} BRASS`);
  text(
    'dispatch',
    guided
      ? first
        ? 'Touch a specimen to lower the hook'
        : 'Drag the line to begin the descent'
      : r.phase === 'descent'
        ? cargo(r) >= r.gear.capacity
          ? 'Hold full · release or surface'
          : note
            ? note
            : r.catches.length
              ? SPECIES[r.catches.at(-1)!.species].name
              : 'Searching the shelf'
        : r.phase === 'ascent'
          ? r.tension > 70
            ? 'VENT THE WINCH'
            : holding
              ? 'Reeling in'
              : 'Winch cooling'
          : r.phase === 'landed'
            ? 'Cargo secured'
            : 'Line severed',
  );
  text(
    'heat-text',
    `${r.tension > 90 ? 'OVERHEAT' : r.tension > 70 ? 'VENT' : 'COOL'} · ${Math.round(r.tension)}%`,
  );
  const heat = document.getElementById('heat')!;
  heat.style.width = `${Math.min(100, r.tension)}%`;
  heat.classList.toggle('hot', r.tension > 70);
  app.querySelector('.winch-console')!.classList.toggle('overheating', r.tension > 70);
  text(
    'field-note',
    r.phase === 'landed'
      ? `+${safeReturnBonus(r)} safe-return bonus · Descent ${r.chain}`
      : r.phase === 'lost'
        ? `BEST CHAIN ${r.bestCatchCombo ?? 0} · ${Math.floor(r.maxDepth)} M REACHED`
        : `DIVE ${String(r.chain).padStart(2, '0')} / ${REGION_RULES[r.region].depth} M · ${['SHELF', 'VENTS', 'GLASS', 'CHOIR', 'SILT', 'RIFT'][r.region]}`,
  );
  app.querySelector<HTMLButtonElement>('[data-testid=release]')!.disabled =
    !r.catches.length || guided;
  app.querySelector<HTMLButtonElement>('[data-testid=surface]')!.disabled =
    r.phase !== 'descent' || guided;
  const reel = app.querySelector<HTMLButtonElement>('[data-testid=reel]')!;
  reel.disabled = r.phase !== 'ascent';
  reel.classList.toggle('pressed', holding);
  const pedalMarkup =
    r.phase === 'descent'
      ? 'WINCH<small>DESCENDING</small>'
      : r.tension > 70
        ? 'VENT<small>RELEASE TO COOL</small>'
        : 'WINCH<small>HOLD TO REEL</small>';
  const pedal = document.getElementById('pedal-label')!;
  if (pedal.innerHTML !== pedalMarkup) pedal.innerHTML = pedalMarkup;
  const caught = r.fish.filter((f) => f.taken).length;
  if (caught > lastCaught) {
    lastCaught = caught;
    const specimen = r.catches.at(-1);
    if (specimen) {
      sound.cue(
        'trait-' + (specimen.species % 6),
        2 ** (Math.max(0, (r.catchCombo ?? 1) - 1) / 12),
      );
      note = SPECIES[specimen.species].name + ' · ' + SPECIES[specimen.species].trait;
    }
    app
      .querySelector('.combo-readout')!
      .animate([{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }], {
        duration: quiet() ? 0 : 200,
      });
  }
  if (r.message !== lastMessage) {
    lastMessage = r.message;
    app.dataset.phase = r.phase;
  }
  if (phase !== r.phase) {
    if (phase && r.phase === 'ascent') sound.cue('coil');
    phase = r.phase;
    holding = false;
    const rediveButton = app.querySelector<HTMLButtonElement>('[data-testid=redive]')!;
    rediveButton.disabled = r.integrity <= 12 || !r.fish.some((f) => f.taken);
    rediveButton.innerHTML = rediveButton.disabled
      ? `No further descent<small>${r.integrity <= 12 ? 'Hull too low' : 'A fresh catch is needed on this dive'}</small>`
      : `Risk dive ${r.chain + 1}<small>+15% haul multiplier · −12 hull · +0.2 heat</small>`;
    document.getElementById('active-controls')!.hidden = ['landed', 'lost'].includes(phase);
    document.getElementById('bank-controls')!.hidden = phase !== 'landed';
    document.getElementById('loss-controls')!.hidden = phase !== 'lost';
    const out = document.getElementById('outcome')!;
    out.hidden = !['landed', 'lost'].includes(phase);
    out.dataset.outcome = phase;
    if (!out.hidden) app.querySelector<HTMLDetailsElement>('.hold-drawer')!.open = false;
    out.innerHTML =
      phase === 'landed'
        ? `<span class="outcome-seal">${icon('hook')}</span><small>DECK SECURED</small><h2>Worth the<br>pressure.</h2><p>${haulValue(r)} brass aboard</p><div class="result-stats"><span><b>+${safeReturnBonus(r)}</b>SAFE RETURN</span><span><b>${r.bestCatchCombo ?? 0}</b>BEST CHAIN</span></div>`
        : phase === 'lost'
          ? `<span class="outcome-seal broken">${icon('wave')}</span><small>THE LINE WENT DARK</small><h2>${r.depth < 20 ? 'So close to<br>the surface.' : 'One hold<br>too far.'}</h2><p>${Math.ceil(r.depth)} m from safety · ${haulValue(r)} brass lost</p><div class="result-stats"><span><b>${r.catches.length}</b>CATCHES</span><span><b>${r.bestCatchCombo ?? 0}</b>BEST CHAIN</span></div>`
          : '';
    if (['landed', 'lost'].includes(phase)) {
      save();
      sound.stop();
      sound.unlock();
      sound.cue(phase === 'landed' ? 'landing' : 'snap');
    }
  }
}
function paint(t = performance.now()) {
  if (screen !== 'game' || !data.run) return;
  paintSea(app.querySelector('canvas')!, data.run, {
    guided,
    pressed: touching,
    preview,
    quiet: quiet(),
    time: t,
    prior,
    fraction: acc / 100,
  });
}
function draw(t: number) {
  raf = 0;
  if (screen !== 'game' || !data.run) return;
  acc += Math.min(250, t - last);
  last = t;
  const stepped = acc >= 100;
  while (acc >= 100) {
    if (!guided) dispatch({ type: 'STEP', payload: { hold: holding } });
    acc -= 100;
  }
  if (stepped) hud();
  paint(t);
  if (!['landed', 'lost'].includes(data.run.phase)) raf = requestAnimationFrame(draw);
}
window.addEventListener('blur', () => {
  if (screen === 'game') show('pause');
});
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
motionPreference.addEventListener('change', () =>
  document.documentElement.classList.toggle('quiet', quiet()),
);
prepareSea(data.run?.region ?? 0);
scheduleOffline();
render();
