import {
  ammoCapacity,
  createRedlineHost,
  currentRoom,
  multiplier,
  stageModifier,
  stageName,
  valid,
  weapons,
  perks,
  type Run,
  type Suit,
} from './game';
import { defaultAudio, readStored, registerPWA, writeStored, type AudioSettings } from './platform';
import { icon, readyFlightArt, ShaftView } from './art';
import { Sound } from './sound';
import './style.css';
type Save = {
  version: 1;
  run: Run | null;
  kernel?: string;
  best: number;
  settings: AudioSettings;
  suit: Suit;
};
const blank = (): Save => ({
  version: 1,
  run: null,
  best: 0,
  settings: defaultAudio(),
  suit: 'brake',
});
const ok = (v: unknown): v is Save => {
  if (!v || typeof v !== 'object') return false;
  const s = v as Save;
  return (
    s.version === 1 &&
    (s.run === null || valid(s.run)) &&
    (s.kernel === undefined || typeof s.kernel === 'string') &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    ) &&
    ['brake', 'scout', 'drill'].includes(s.suit) &&
    Number.isInteger(s.best) &&
    s.best >= 0
  );
};
let save = readStored('redline-descent-save', blank, ok);
const host = createRedlineHost(save.run?.seed);
if (save.kernel) {
  try {
    host.load(save.kernel);
  } catch {
    if (save.run) {
      host.boot(save.run.seed);
      host.dispatch({ type: 'RESTORE', payload: { run: save.run } });
    }
  }
} else if (save.run) {
  host.dispatch({ type: 'RESTORE', payload: { run: save.run } });
}
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const quietMotion = () => save.settings.reducedMotion || motion.matches;
let installed = '';
let screen = 'menu',
  held: -1 | 0 | 1 = 0,
  firing = false,
  onboarding = false,
  fireBeat = 0;
let steerPointer: number | undefined, firePointer: number | undefined, view: ShaftView | undefined;
const app = document.querySelector<HTMLDivElement>('#app')!;
const sound = new Sound(save.settings);
const strata = ['Foundry', 'Turbine', 'Fracture', 'Hive', 'Deep Vault', 'Red Core'];
const workshop = [...weapons, ...perks];
const run = () => save.run!;
const store = () => {
  save.kernel = save.run ? host.save() : undefined;
  writeStored('redline-descent-save', save);
};
const descriptions: Record<string, string> = {
  burst: 'Two-point direct shots with strong braking recoil.',
  arc: 'Hits two nearby enemies across a wider vertical reach.',
  pierce: 'Passes through three targets and plated guardian armor.',
  scatter: 'A wide pellet cone; each shot scatters one ore.',
  siphon: 'Close hits restore one hull while dealing light damage.',
  coil: 'Stuns hit targets for two beats.',
  flare: 'Double damage against wisps.',
  rail: 'Four-point long-range shot with very strong recoil.',
  shred: 'Damage grows with your airborne shot chain.',
  nova: 'Radial blast hits every nearby target and raises heat.',
  hook: 'Pulls the struck enemy fourteen units downward.',
  pulse: 'Hits add a temporary armor point.',
  reserve: 'Adds two charges to every landing reload.',
  magnet: 'Widens the landing capture zone by five units.',
  stabilizer: 'Reduces recoil for steadier forward descent.',
  interest: 'First-time landings pay interest on carried ore.',
  overclock: 'Adds braking force to every shot.',
  plating: 'Landings add one armor, up to three.',
  saver: 'Preserves the last charge on every third firing cycle; not unlimited ammo.',
  fracture: 'Adds two damage against enemies at three health or less.',
  anchor: 'Caps falling speed at three and halves spike damage.',
  vault: 'Adds one charge to the recoil belt.',
  shock: 'Pulse hits stun enemies for three beats.',
  scavenge: 'Defeated enemies drop one extra ore.',
  echo: 'Every fourth shot refunds one charge.',
  tension: 'Damper reduces lateral drift.',
  cascade: 'Defeated enemies release an additional ore fragment.',
  focus: 'Every hit deals one extra damage.',
  afterburn: 'Hot shots gain +1 damage; firing adds heat. Excess heat hurts.',
  repair: 'Each landing restores one hull.',
  lucky: 'Some first-time landings reveal two bonus ore.',
  coolant: 'Dissipates heat faster between shots.',
  lure: 'Draws enemy movement toward the central lane.',
  ledger: 'Every fifth shot recovers one ore.',
  recycler: 'First-time landings recover an extra ore.',
  spike: 'An airborne chain of four shots adds two damage.',
};
const pad = (n: number) => String(n).padStart(2, '0');
const sector = (r: Run) => `SECTOR ${r.room + 1}${r.mode === 'endless' ? '' : '/30'}`;
function sustain() {
  sound.unlock();
  sound.environment(currentRoom(run()).biome, screen !== 'play');
}
function stop() {
  held = 0;
  firing = false;
  steerPointer = undefined;
  firePointer = undefined;
  sound.stop();
}
function start(mode: Run['mode'] = 'campaign') {
  const seed =
    mode === 'daily'
      ? Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
      : mode === 'endless'
        ? Math.floor(Date.now() / 86400000)
        : 83491;
  held = 0;
  firing = false;
  steerPointer = undefined;
  firePointer = undefined;
  installed = '';
  host.boot(seed);
  save.run = host.dispatch({
    type: 'START',
    payload: { seed, suit: save.suit, mode },
  }).snapshot.entities.run;
  onboarding = true;
  screen = 'play';
  store();
  render();
  sustain();
}
function sync() {
  screen = run().status === 'play' ? 'play' : run().status === 'draft' ? 'draft' : 'result';
  if (screen !== 'play') {
    held = 0;
    firing = false;
    steerPointer = undefined;
    firePointer = undefined;
  }
}
function advance(fire = false) {
  if (screen !== 'play' || !save.run || onboarding) return;
  installed = '';
  const before = run();
  const { snapshot } = host.dispatch({ type: 'STEP', payload: { intent: held, fire } });
  save.run = snapshot.entities.run;
  const after = run();
  view?.observe(before, after, quietMotion());
  if (after.shots > before.shots) sound.cue('fire', after.x);
  else if (fire && !before.ammo) sound.cue('empty', before.x);
  if (after.kills > before.kills) sound.cue('hit', after.x);
  if (after.hp < before.hp || (after.roomDamage ?? 0) > (before.roomDamage ?? 0)) sound.cue('hurt');
  if (after.landings > before.landings) {
    sound.cue('latch', after.x);
    if (after.lastBank) sound.cue('bank');
  }
  if (multiplier(after) > multiplier(before)) sound.cue('chain');
  if (before.room === after.room && currentRoom(after).guardian) {
    const guard = currentRoom(after).enemies.find((e) => e.kind === 'guard');
    const old = currentRoom(before).enemies.find((e) => e.kind === 'guard');
    if (
      guard &&
      old &&
      old.cool > 0.64 &&
      guard.cool <= 0.64 &&
      !guard.stun &&
      Math.abs(guard.y - after.y) < 70 &&
      Math.abs(guard.x - after.x) < 18
    )
      sound.cue('warning', guard.x);
    if (guard && old && guard.cool > old.cool) sound.cue('guardian', guard.x);
  }
  if (after.status === 'draft') {
    sound.environment(currentRoom(after).biome, true);
    sound.cue('exit');
  }
  if (after.status === 'won' || after.status === 'lost') {
    sound.environment(currentRoom(after).biome, true);
    sound.cue(after.status);
  }
  store();
  sync();
  render();
}
function launchInput() {
  if (!onboarding) return;
  onboarding = false;
  app.querySelector('.run')?.classList.remove('onboarding');
  app.querySelector('.ghost-hand')?.remove();
  app.querySelector('.run')?.setAttribute('data-onboarding', 'false');
}
const button = (id: string, label: string, cls = '') =>
  `<button class="${cls}" data-testid="${id}">${label}</button>`;
const equipmentSign = (id: string) =>
  `<svg class="equipment-sign" viewBox="0 0 24 24" aria-hidden="true"><use href="./mine/signs.svg#${id}"/></svg>`;
function shell(body: string) {
  app.innerHTML = body;
  view = undefined;
  wire();
}
function render() {
  document.documentElement.dataset.motion = quietMotion() ? 'reduced' : 'full';
  if (screen === 'play' && app.querySelector('.run')) {
    updateHud();
    return;
  }
  if (['menu', 'pause', 'settings', 'credits'].includes(screen)) stop();
  if (screen === 'menu') {
    shell(`<main class="cover"><header><b class="monogram">R<span>//</span>D</b><span class="serial">DEEP CORE DIVISION<br>EXCAVATION UNIT 011</span>${button('settings', icon('settings'), 'icon-button')}</header>
      <section class="cover-paint cover-art" aria-label="Enamel recoil rig suspended in the Foundry"><div class="title-block"><h1>REDLINE<br><span>DESCENT</span></h1></div></section>
      <section class="loadout"><p class="eyebrow">DESCENT MANIFEST</p><p class="assignment">Fire to brake. Land to reload and bank your ore.</p>
      <div class="rig-select"><i class="suit-plate" data-suit="${save.suit}"></i><label for="suit">PILOT RIG</label><select id="suit" aria-label="Choose your rig">${(['brake', 'scout', 'drill'] as Suit[]).map((x) => `<option value="${x}" ${save.suit === x ? 'selected' : ''}>${x.toUpperCase()} / ${x === 'brake' ? 'BALANCED' : x === 'scout' ? 'AGILE' : 'ARMORED'}</option>`).join('')}</select></div>
      ${button('new-game', `<span>Start descent</span>${icon('down')}`, 'primary launch')}
      ${save.run && !['won', 'lost'].includes(save.run.status) ? button('continue', 'Resume descent', 'resume-run') : ''}
      <nav class="modes"><button data-action="daily">DAILY SHAFT <span>↗</span></button><button data-testid="endless" data-action="endless">ENDLESS <span>∞</span></button></nav>
      <footer><span>DEEPEST SECTOR <strong>${pad(save.best)} / 30</strong></span>${button('credits', 'Field notes', 'text-button')}</footer></section></main>`);
    readyFlightArt();
    app.querySelector('[data-testid=settings]')?.setAttribute('aria-label', 'Settings');
    return;
  }
  if (screen === 'settings') {
    shell(
      `<main class="sheet"><p class="eyebrow">RIG CALIBRATION / 011</p><h2>RIG<br><span>SETTINGS.</span></h2>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label class="toggle"><span>${k === 'music' ? 'MUSIC' : k === 'sfx' ? 'SOUND EFFECTS' : 'REDUCED MOTION'}</span><input type="checkbox" data-testid="${k}" ${save.settings[k] ? 'checked' : ''}></label>`).join('')}${button('back', 'RETURN TO SURFACE', 'primary')}</main>`,
    );
    return;
  }
  if (screen === 'credits') {
    shell(
      `<main class="sheet"><p class="eyebrow">BLACK BOX / FIELD NOTES</p><h2>FIELD<br><span>NOTES.</span></h2><p>Skip a landing or destroy a drone to build your airborne chain. Land to bank bonus ore and reload. A hull hit loses unbanked cargo.</p><p>Thirty sectors descend through six industrial strata. Wind, brittle shelves, ore vaults and six guardian cores change your route. Spare ammo and an undamaged hull pay a sector bonus.</p><p>Original painted shaft plates, rig illustrations, mechanical Foley and six stratum scores. Your rig, settings and progress stay on this device. Installed runs work offline.</p>${button('back', 'RETURN TO SURFACE', 'primary')}</main>`,
    );
    return;
  }
  if (screen === 'pause') {
    shell(
      `<main class="sheet pause"><p class="eyebrow">${sector(run())} / RIG ON HOLD</p><div class="pause-mark">Ⅱ</div><h2>HOLD THE<br><span>LINE.</span></h2><details class="instruments"><summary>Instrument reference</summary><dl><dt>Hull</dt><dd>Remaining pressure integrity. Zero ends the run.</dd><dt>Ammo</dt><dd>Charges in the recoil belt. A landing reloads it.</dd><dt>Depth</dt><dd>Distance down the shaft in metres.</dd><dt>Chain</dt><dd>Every two airborne feats raise the ore multiplier. Land to bank cargo.</dd></dl></details>${button('resume', 'RESUME DESCENT', 'primary')}${button('restart', 'RESTART SECTOR 01')}<button data-action="menu">RETURN TO SURFACE</button></main>`,
    );
    return;
  }
  if (screen === 'draft') {
    const r = run();
    shell(
      `<main class="draft"><header><b class="monogram">R<span>//</span>D</b><span class="eyebrow">PRESSURE LOCK / ${pad(r.room)}</span></header><p class="eyebrow">SECTOR ${pad(r.room)} SECURED</p><h2>SAFE<br><span>CHAMBER.</span></h2><div class="clear-reward"><span>SECTOR BONUS<strong>+${r.stageBonus ?? 0}</strong></span><span>CARGO BANKED<strong>+${r.lastBank ?? 0}</strong></span><span>ORE RESERVE<strong>${r.gems}</strong></span></div><div class="next-sector"><span>NEXT / ${pad(r.room + 1)} — ${stageName(r).toUpperCase()}</span><strong>${currentRoom(r).kind.toUpperCase()}</strong><small>${stageModifier(r)}</small></div><p class="eyebrow">FIT ONE MODULE</p><div class="modules">${r.pending.map((x) => `<button data-draft="${x}"><i class="module-stamp" style="--col:${workshop.indexOf(x) % 6};--row:${Math.floor(workshop.indexOf(x) / 6)}"></i><span><b>${x.toUpperCase()}</b><small>${descriptions[x]}</small></span>${icon('right')}</button>`).join('')}</div><div class="services">${(
        ['repair', 'hull', 'tune'] as const
      )
        .map((x) => {
          const cost = x === 'repair' ? 6 : x === 'hull' ? 10 : 12;
          return `<button data-service="${x}" ${r.serviced || r.gems < cost || (x === 'tune' && (r.tuned ?? 0) >= 3) || (x === 'hull' && r.maxHp >= 30) ? 'disabled' : ''}><b>${x === 'repair' ? 'PATCH +3' : x === 'hull' ? 'HULL +1' : 'POWER +1'}</b><small>${cost} ORE</small></button>`;
        })
        .join('')}</div></main>`,
    );
    return;
  }
  if (screen === 'result') {
    const r = run(),
      won = r.status === 'won',
      remaining = Math.max(1, Math.ceil(((currentRoom(r).exit - r.y) / currentRoom(r).exit) * 100));
    save.best = Math.max(save.best, r.room + Number(won));
    store();
    shell(
      `<main class="result"><header><b class="monogram">R<span>//</span>D</b><span class="eyebrow">BLACK BOX RECOVERED</span></header><p class="eyebrow">${won ? 'CORE BREACHED' : 'SIGNAL LOST'} / ${sector(r)}</p><h2>${won ? 'REDLINE<br>REACHED.' : 'END OF<br><span>THE LINE.</span>'}</h2><div class="result-art ${won ? 'breached' : 'fractured'}" aria-hidden="true"><i class="suit-plate" data-suit="${r.suit}"></i></div><div class="near-miss">${won ? 'ALL SIX STRATA CLEARED' : `${remaining} M FROM THE NEXT AIRLOCK`}<small>${won ? 'The deep core is yours.' : 'Hull pressure lost. Unbanked cargo vented.'}</small></div><div class="result-stats"><span>DEPTH<strong>${Math.floor(r.room * 100 + (r.y / currentRoom(r).exit) * 100)}<small>M</small></strong></span><span>ORE<strong>${r.gems}</strong></span><span>BEST CHAIN<strong>×${Math.min(5, 1 + Math.floor((r.peakCombo ?? 0) / 2))}</strong></span></div>${button('restart', `<span>DROP AGAIN</span>${icon('down')}`, 'primary launch')}<button data-action="menu">RETURN TO SURFACE</button></main>`,
    );
    return;
  }
  const r = run();
  shell(
    `<main class="run ${onboarding ? 'onboarding' : ''}" data-onboarding="${onboarding}"><header><b class="monogram">R<span>//</span>D</b><span class="game-name">Redline Descent</span><span class="sector-label">${sector(r)}</span>${button('pause', icon('pause'), 'icon-button')}</header><div class="stratum-strip"><span class="stratum"></span><span class="modifier"></span></div><section class="shaft" data-testid="game-board" aria-label="Vertical drill shaft. Use the left thumb to steer and the right thumb to fire and brake."><canvas aria-label="Your rig, reload shelves, ore and hostile drones"></canvas><aside class="rail rail-left"><div class="gauge hull"><label>HULL</label><strong data-hull></strong><small class="armor" aria-label="Armor plating" data-armor></small><div class="pips hull-pips"></div></div><div class="gauge ammo"><label>AMMO</label><strong data-ammo></strong><div class="pips ammo-pips"></div></div><div class="ore-count">${icon('gem')}<strong data-ore></strong></div></aside><aside class="rail rail-right"><div class="gauge depth"><label>DEPTH</label><strong data-depth></strong><div class="depth-track"><i></i></div></div><div class="gauge combo"><label>CHAIN</label><strong data-testid="combo"></strong><div class="combo-pips"></div><small data-cargo></small></div></aside></section><div class="flight-strip"><span class="weapon-label">${equipmentSign(r.weapon)}<b data-weapon></b></span><span data-risk></span></div><div class="controls"><div class="steer-zone"><span class="control-label">STEER</span><div class="steer-pads"><button data-action="left" aria-label="Steer left">${icon('left')}</button><button data-action="right" aria-label="Steer right">${icon('right')}</button></div></div><button class="fire-pad" data-action="shoot" aria-label="Fire and recoil brake">${icon('fire')}<span>FIRE <small>/ BRAKE</small></span>${onboarding ? `<span class="ghost-hand">${icon('hand')}</span>` : ''}</button></div><div class="run-footer"><span data-goal></span><span class="suit-label">${equipmentSign(r.suit)}RIG ${r.suit.toUpperCase()}</span></div><aside class="strata-map"><p class="eyebrow">DESCENT LOG</p><h2>Strata</h2><ol>${strata.map((name, i) => `<li class="${i === currentRoom(r).biome ? 'current' : ''}"><span>${pad(i + 1)}</span> ${name}</li>`).join('')}</ol></aside><aside class="key-legend"><p class="eyebrow">RIG CONTROLS</p><p><kbd>←</kbd> <kbd>→</kbd> Steer</p><p><kbd>Space</kbd> Fire / brake</p><p><kbd>Esc</kbd> Pause</p></aside></main>`,
  );
  app.querySelector('[data-testid=pause]')?.setAttribute('aria-label', 'Pause');
  view = new ShaftView(app.querySelector('canvas')!);
  updateHud();
}
function updateHud() {
  const r = run(),
    rm = currentRoom(r);
  const text = (s: string, v: string) => {
    const el = app.querySelector(s);
    if (el && el.textContent !== v) el.textContent = v;
  };
  text('.sector-label', sector(r));
  text('.stratum', `${pad(rm.biome + 1)} / ${stageName(r).toUpperCase()}`);
  text('.modifier', rm.kind.toUpperCase());
  text('[data-hull]', String(Math.ceil(r.hp)));
  text('[data-armor]', r.armor > 0 ? '◇' + Math.ceil(r.armor) : '');
  text('[data-ammo]', String(r.ammo));
  text('[data-ore]', String(r.gems));
  text('[data-depth]', String(Math.floor(r.room * 100 + (Math.max(0, r.y) / rm.exit) * 100)));
  text('[data-testid=combo]', `×${multiplier(r)}`);
  text('[data-cargo]', `+${r.cargo ?? 0}`);
  text(
    '[data-weapon]',
    installed
      ? '● ' + installed.toUpperCase() + ' FITTED'
      : `${r.weapon.toUpperCase()} / ${pad(r.shots)} SHOTS`,
  );
  text(
    '[data-risk]',
    (r.cargo ?? 0) > 0
      ? `${r.cargo} ORE AT RISK`
      : r.ammo === 0
        ? 'EMPTY / FIND A SHELF'
        : 'RECOIL RIG ONLINE',
  );
  text(
    '[data-goal]',
    rm.guardian && rm.enemies.some((e) => e.kind === 'guard')
      ? rm.biome === 5 && rm.enemies.some((e) => e.kind === 'wisp')
        ? 'CORE LOCK / CLEAR PRISM WISPS'
        : 'CORE LOCK / BREAK THE GUARDIAN'
      : `AIRLOCK ↓ ${Math.max(0, Math.ceil(((rm.exit - r.y) / rm.exit) * 100))} M`,
  );
  const pips = (sel: string, n: number, total: number) => {
    const el = app.querySelector<HTMLElement>(sel);
    if (!el || el.dataset.reading === n + '/' + total) return;
    el.dataset.reading = n + '/' + total;
    el.innerHTML = Array.from(
      { length: Math.min(15, total) },
      (_, i) => `<i class="${i < n ? 'filled' : ''}"></i>`,
    ).join('');
  };
  pips('.hull-pips', Math.ceil(r.hp), r.maxHp);
  pips('.ammo-pips', r.ammo, ammoCapacity(r));
  pips('.combo-pips', multiplier(r), 5);
  (app.querySelector('.depth-track i') as HTMLElement).style.height =
    `${Math.max(2, Math.min(100, (r.y / rm.exit) * 100))}%`;
  app.querySelector('.hull')?.classList.toggle('critical', r.hp <= 3);
  app.querySelector('.ammo')?.classList.toggle('critical', r.ammo === 0);
  app.querySelector('.combo')?.classList.toggle('active', multiplier(r) > 1);
}
function wire() {
  app.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    const action = b.dataset.action;
    b.onpointerdown = (e) => {
      b.classList.add('pressed');
      sound.unlock();
      if (screen !== 'play') return;
      if (action === 'left' || action === 'right') {
        steerPointer = e.pointerId;
        held = action === 'left' ? -1 : 1;
        if (e.isTrusted) b.setPointerCapture(e.pointerId);
        launchInput();
        advance();
      } else if (action === 'shoot') {
        firePointer = e.pointerId;
        firing = true;
        fireBeat = 0;
        if (e.isTrusted) b.setPointerCapture(e.pointerId);
        launchInput();
        advance(true);
      }
    };
    const release = (e: PointerEvent) => {
      b.classList.remove('pressed');
      if (e.pointerId === steerPointer) {
        held = 0;
        steerPointer = undefined;
      }
      if (e.pointerId === firePointer) {
        firing = false;
        firePointer = undefined;
      }
    };
    b.onpointerup = release;
    b.onpointercancel = release;
    b.onlostpointercapture = release;
    b.onclick = (e) => {
      const id = b.dataset.testid;
      if (e.detail === 0) sound.unlock();
      if (id === 'new-game') start();
      else if (id === 'continue') {
        onboarding = run().y === 0 && run().shots === 0;
        sync();
        render();
        sustain();
      } else if (id === 'settings' || id === 'credits') {
        screen = id;
        render();
      } else if (id === 'back' || action === 'menu') {
        screen = 'menu';
        render();
      } else if (action === 'daily' || action === 'endless') start(action);
      else if (id === 'pause') {
        screen = 'pause';
        store();
        render();
      } else if (id === 'resume') {
        screen = 'play';
        render();
        sustain();
      } else if (id === 'restart') start(run().mode);
      else if (action === 'shoot' && e.detail === 0) {
        launchInput();
        advance(true);
      } else if ((action === 'left' || action === 'right') && e.detail === 0) {
        held = action === 'left' ? -1 : 1;
        launchInput();
        advance();
        held = 0;
      } else if (b.dataset.service) {
        sound.cue('pin');
        save.run = host.dispatch({
          type: 'SERVICE',
          payload: { choice: b.dataset.service as 'repair' | 'hull' | 'tune' },
        }).snapshot.entities.run;
        store();
        render();
      } else if (b.dataset.draft) {
        installed = b.dataset.draft;
        sound.cue('pin');
        save.run = host.dispatch({
          type: 'DRAFT',
          payload: { choice: b.dataset.draft as never },
        }).snapshot.entities.run;
        onboarding = false;
        sync();
        store();
        render();
        sustain();
      }
    };
  });
  app.querySelectorAll<HTMLInputElement>('input[data-testid]').forEach(
    (i) =>
      (i.onchange = () => {
        save.settings[i.dataset.testid as keyof AudioSettings] = i.checked;
        sound.settings = save.settings;
        store();
        document.documentElement.dataset.motion = quietMotion() ? 'reduced' : 'full';
      }),
  );
  const suit = app.querySelector<HTMLSelectElement>('#suit');
  if (suit)
    suit.onchange = () => {
      save.suit = suit.value as Suit;
      app.querySelector('.suit-plate')?.setAttribute('data-suit', save.suit);
      store();
    };
}
setInterval(() => {
  if (screen === 'play' && !onboarding) advance(firing && ++fireBeat % 2 === 0);
}, 120);
function frame(time: number) {
  if (screen === 'play' && view && save.run)
    view.draw(run(), onboarding, held, quietMotion(), time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.addEventListener('keydown', (e) => {
  if (screen !== 'play' || e.repeat) return;
  if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
    e.preventDefault();
    sound.unlock();
    launchInput();
    app
      .querySelector(
        '[data-action=' +
          (e.key === ' ' ? 'shoot' : e.key === 'ArrowLeft' ? 'left' : 'right') +
          ']',
      )
      ?.classList.add('pressed');
    if (e.key === ' ') advance(true);
    else {
      held = e.key === 'ArrowLeft' ? -1 : 1;
      advance();
    }
  } else if (e.key === 'Escape') {
    screen = 'pause';
    render();
  }
});
document.addEventListener('keyup', (e) => {
  if (e.key.startsWith('Arrow')) held = 0;
  if ([' ', 'ArrowLeft', 'ArrowRight'].includes(e.key))
    app
      .querySelector(
        '[data-action=' +
          (e.key === ' ' ? 'shoot' : e.key === 'ArrowLeft' ? 'left' : 'right') +
          ']',
      )
      ?.classList.remove('pressed');
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    if (screen === 'draft' || screen === 'result') sustain();
    return;
  }
  if (screen === 'play') {
    screen = 'pause';
    store();
    render();
  } else sound.stop();
});
motion.addEventListener('change', () => {
  document.documentElement.dataset.motion = quietMotion() ? 'reduced' : 'full';
});
registerPWA();
render();
