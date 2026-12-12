import './style.css';
import {
  createCountercurrentHost,
  courses,
  hulls,
  medal,
  requiredGates,
  requiredRoutes,
  qualification,
  type Hull,
  type Race,
} from './rules';
import { CanvasRiver } from './canvas-river';
import { helmInput } from './steering';
import { coverArt, courseChart } from './art';
import { Sound, readStored, writeStored, registerPWA, type AudioSettings } from './platform';
import { blank, validSave, migrateSave } from './save';

const save = readStored('countercurrent-save', blank, validSave, migrateSave);
const host = createCountercurrentHost(save.race?.seed ?? 0);
if (save.race) {
  host.dispatch({ type: 'RESTORE_RACE', payload: { race: save.race } });
}
const sound = new Sound(save.settings);
const app = document.querySelector<HTMLDivElement>('#app')!;
type Screen = 'menu' | 'race' | 'pause' | 'settings' | 'credits' | 'courses' | 'fleet';
let screen: Screen = 'menu',
  back: Screen = 'menu';
let selected = save.unlocked,
  ready = true,
  ghost = true,
  target: number | null = null,
  steer = 0,
  boost = false,
  pointer: number | null = null,
  river: CanvasRiver | null = null,
  raf = 0,
  last = 0,
  acc = 0,
  lastSave = 0,
  signalUntil = 0;
const persist = () => writeStored('countercurrent-save', save);
const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );
let improved = false;
const pad = (n: number) => String(n).padStart(2, '0');
const icons: Record<string, string> = {
  settings: '<path d="M4 7h16M4 17h16M9 4v6M15 14v6"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  route:
    '<path d="M5 19c0-7 14-7 14-14M5 19h0M19 5h0"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/>',
  bolt: '<path d="m14 2-9 12h6l-1 8 9-12h-6z"/>',
  gate: '<path d="M5 20V4m14 16V4M5 7h14"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
  foil: '<path d="m12 2-4 17 4-2 4 2zM3 16h18"/>',
  flag: '<path d="M5 21V3l14 3-14 5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};
const icon = (name: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.foil}</svg>`;
const action = (name: string, label: string, cls = 'icon-button', glyph = name) =>
  `<button data-action="${name}" aria-label="${label}" class="${cls}">${icon(glyph)}</button>`;
function header(label: string, right = action('settings', 'Settings')) {
  return `<header><span class="brand-mark" aria-label="Countercurrent">c<span>c</span><i></i></span><span class="eyebrow">${label}</span>${right}</header>`;
}
function start(course = selected, seed = 0) {
  sound.stop(false);
  sound.prepare(course);
  improved = false;
  host.boot(seed);
  const res = host.dispatch({
    type: 'START_RACE',
    payload: { course, hullType: save.selectedHull, seed },
  });
  save.race = res.snapshot.entities.race;
  save.runs++;
  ready = true;
  ghost = true;
  lastSave = 0;
  signalUntil = 0;
  screen = 'race';
  persist();
  render();
}
function release() {
  target = null;
  steer = 0;
  boost = false;
  pointer = null;
  app.querySelectorAll('.held').forEach((el) => el.classList.remove('held'));
}
function pauseDialog() {
  overlay(
    `<p class="eyebrow">ENGINE AT IDLE</p><h2>STILL<br>WATER.</h2><button data-testid="resume" class="primary">Resume the run</button><button data-testid="restart" class="secondary">Restart heat</button><div class="result-links"><button data-action="settings">Sound & motion</button><button data-action="menu">Return to dock</button></div>`,
  );
}
function render() {
  cancelAnimationFrame(raf);
  if (screen === 'pause' && river && !app.querySelector('.veil')) {
    release();
    acc = 0;
    draw();
    pauseDialog();
    bind();
    return;
  }
  river?.dispose();
  river = null;
  release();
  acc = 0;
  app.className = save.settings.reducedMotion ? 'reduced' : '';
  if (screen === 'menu') {
    sound.stop();
    const c = courses[selected];
    app.innerHTML = `<main class="shell cover">${header('INLAND RACING LEAGUE')}
      <div class="headline"><p class="eyebrow">HYDROFOIL RACING</p><h1>COUNTER<br><span>CURRENT</span></h1></div>
      <div class="poster">${coverArt()}</div>
      <section class="launch-deck"><div class="heat-row"><div><p class="eyebrow">REACH ${pad(Math.floor(selected / 3) + 1)} / HEAT ${pad(selected + 1)}</p><h2>${c.name}</h2></div><button data-action="courses" class="route-button" aria-label="Choose heat">${icon('route')}<span>${pad(selected + 1)} / 18</span></button></div>
      <div class="route-dots" aria-label="${save.unlocked + 1} of 18 heats unlocked">${courses.map((_, i) => `<i class="${save.medals[i] ? 'done' : ''} ${i === selected ? 'current' : ''}"></i>`).join('')}</div>
      <button data-testid="new-game" class="primary">Launch the foil ${icon('foil')}</button>
      ${save.race?.status === 'race' ? '<button data-testid="continue" class="continue">Resume saved run</button>' : ''}
      <div class="dock-links"><button data-action="fleet">${icon('foil')}<span>${hulls[save.selectedHull].label}</span></button><button data-action="credits">RIVER CLUB / EST. 05</button></div></section></main>`;
  } else if (screen === 'courses') {
    sound.stop();
    app.innerHTML = `<main class="shell subpage">${header('THE RIVER CIRCUIT', action('back', 'Back'))}<p class="eyebrow">SIX REACHES · EIGHTEEN HEATS</p><h1>UP<br>RIVER.</h1><div class="course-list">${courses.map((c, i) => `<button data-course="${i}" ${i > save.unlocked ? 'disabled' : ''} class="course-item ${selected === i ? 'selected' : ''}"><b>${pad(i + 1)}</b><span>${c.name}<small>${c.grammar.toUpperCase()} · ${save.medals[i] ? `${save.medals[i]} / 3 MEDALS` : i > save.unlocked ? 'LOCKED' : 'OPEN WATER'}</small></span>${icon(save.medals[i] ? 'check' : 'flag')}</button>`).join('')}</div><button data-action="daily" class="secondary">Daily current</button></main>`;
  } else if (screen === 'fleet') {
    sound.stop();
    app.innerHTML = `<main class="shell subpage">${header('CHOOSE YOUR FOIL', action('back', 'Back'))}<h1>BUILT TO<br>BREAK WATER.</h1><div class="fleet-list">${(Object.keys(hulls) as Hull[]).map((h) => `<button data-hull="${h}" class="fleet-item ${h === save.selectedHull ? 'selected' : ''}"><i class="fleet-model ${h}" aria-hidden="true"></i><span><b>${hulls[h].label}</b><small>${h === 'dart' ? 'QUICK TURN · FAST CHARGE' : h === 'bulwark' ? 'HEAVY HULL · WIDE TURNS' : 'BALANCED · STEADY LINE'}</small><span class="hull-preview">${'▰'.repeat(hulls[h].armor)}</span></span>${h === save.selectedHull ? icon('check') : ''}</button>`).join('')}</div><button data-action="back" class="primary">Back to the dock</button></main>`;
  } else if (screen === 'settings') {
    app.innerHTML = `<main class="shell subpage">${header('AT THE HELM', action('back', 'Back'))}<h1>YOUR<br>FREQUENCY.</h1><div class="settings-list"><label>River ambience<input data-testid="music" type="checkbox" ${save.settings.music ? 'checked' : ''}></label><label>Gate & hull sounds<input data-testid="sfx" type="checkbox" ${save.settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input data-setting="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}></label></div><button data-testid="back" class="primary">Back to the water</button></main>`;
  } else if (screen === 'credits') {
    app.innerHTML = `<main class="shell subpage">${header('THE RIVER CLUB', action('back', 'Back'))}<h1>CARVED<br>BY WATER.</h1>${coverArt()}<p class="credit-copy">An original river racer. Eighteen heats, three hydrofoils, one wild current.</p><p class="credit-copy">Illustration, courses and synthesized sound made for Countercurrent. Your progress lives on this device.</p><button data-testid="back" class="primary">Return to the dock</button></main>`;
  } else {
    const r = save.race!,
      c = courses[r.course];
    app.innerHTML = `<main class="shell race ${ready ? 'ready' : ''}">${header(`HEAT ${pad(r.course + 1)} · ${c.grammar.toUpperCase()}`, '<button data-testid="pause" aria-label="Pause" class="icon-button">' + icon('pause') + '</button>')}
      <div class="race-top"><div class="gate-stat">${icon('gate')}<span><b id="gate">${r.gates}</b><em>/ ${requiredGates(c)}</em><small>GATES</small></span></div><div class="timer-stat"><b id="time">${Math.ceil(c.timeLimit - r.time)}</b><small>SECONDS</small></div><div class="deck-charge"><b id="top-charge">${Math.floor(r.charge)}%</b><small>CHARGE</small></div><div class="hull-stat"><span id="hull" aria-label="${r.hull} hull bars">${hullBars(r)}</span><small>${c.grammar === 'rapids' ? 'KEEP 2 HULL' : 'HULL'}</small></div></div>
      <div class="water-stage"><div id="world" data-testid="game-board" role="img" aria-label="River course, hydrofoil and approaching gates"></div><div class="stage-label"><span class="eyebrow">${c.modifier}</span><b>${c.name}</b></div><div class="world-callout" id="signal" role="status" aria-live="polite"></div><div class="water-distance"><i></i></div><div class="speed-badge"><b id="speed">${Math.round(r.speed * 3.6)}</b><span>KM/H</span></div><span class="river-coordinates" aria-hidden="true">↑ UPSTREAM</span>${requiredRoutes(c) ? `<div class="route-goal">${icon('bolt')}<span id="route">${r.routeHits} / ${requiredRoutes(c)}</span> FAST LINES</div>` : ''}</div>
      <div class="helm-deck"><div class="chain-row"><span id="chain" class="chain">CHAIN <b>×${Math.max(1, r.combo)}</b></span><span id="score">${r.score.toLocaleString()} <small>PTS</small></span></div>
      <div class="control-row"><div id="rudder" role="slider" aria-label="Steer hydrofoil" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" tabindex="0"><span class="rudder-ticks"></span><span class="rudder-end left">‹</span><span class="rudder-end right">›</span><i class="rudder-grip">${icon('foil')}</i>${ghost ? '<span class="ghost-gesture" aria-hidden="true"><i></i></span>' : ''}</div><button data-action="boost" class="boost-button" aria-label="Hold to surge" aria-disabled="${r.charge < 1}"><i id="charge"></i>${icon('bolt')}<span>SURGE</span><small id="charge-value">${Math.floor(r.charge)}%</small></button></div><div class="helm-caption"><span>PORT</span><span>DRAG HELM</span><span>STARBOARD</span></div></div><aside class="race-rail"><p class="eyebrow">REACH ${pad(Math.floor(r.course / 3) + 1)} · HEAT ${pad(r.course + 1)}</p><h2>${c.name}</h2><p>${c.subtitle}</p>${courseChart(c)}<dl><dt>Course length</dt><dd>${c.length} m</dd><dt>Hydrofoil</dt><dd>${hulls[r.hullType].label}</dd><dt>Qualification</dt><dd>${requiredGates(c)} gates</dd></dl><div class="navigator"><p class="eyebrow">UP NEXT</p><b id="upcoming"></b><span id="line-note"></span></div><div class="rail-key"><span>◆ Gate centre</span><span>┄ Held forecast</span></div></aside></main>`;
    river = new CanvasRiver(app.querySelector('#world')!, r);
    updateHUD();
    draw();
    if (screen === 'pause') {
      pauseDialog();
    } else if (r.status !== 'race') {
      const win = r.status === 'win';
      overlay(
        `<p class="eyebrow">HEAT ${pad(r.course + 1)} / ${r.seed ? 'DAILY CURRENT' : win ? (improved ? 'MEDAL IMPROVED' : 'QUALIFIED') : r.time >= c.timeLimit ? 'TIME EXPIRED' : 'HEAT ENDED'}</p><div class="result-stamp">${icon(win ? 'flag' : 'foil')}</div><h2>${win ? 'CLEAR<br>WATER.' : 'ONE MORE<br>RUN.'}</h2><p class="result-reason">${win ? escape(c.name) + ' · ' + (c.grammar === 'rapids' ? 'Rapids qualified' : c.grammar === 'fork' ? 'Fork qualified' : 'Slalom qualified') : escape(r.reason)}</p><div class="result-stats"><span><b>${r.score.toLocaleString()}</b><small>POINTS</small></span><span><b>×${r.bestCombo}</b><small>BEST CHAIN</small></span><span><b>${r.gates}/${requiredGates(c)}</b><small>GATES</small></span></div>${win ? `<div class="medal-row" aria-label="${medal(r)} of 3 medals">${[1, 2, 3].map((n) => `<span class="${n <= medal(r) ? 'earned' : ''}">${icon('flag')}</span>`).join('')}</div><p class="finish-bonus">${r.hull} HULL SAVED · ${Math.max(0, Math.floor(c.timeLimit - r.time))}s IN HAND</p>` : ''}${win && r.course < courses.length - 1 && !r.seed ? '<button data-action="next" class="primary">Next heat</button>' : ''}<button data-testid="restart" class="${win ? 'secondary' : 'primary'}">Race again</button><button data-action="menu" class="text-button">Return to dock</button>`,
        win ? 'win' : 'loss',
      );
    } else {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }
  bind();
}
function hullBars(r: Race) {
  return Array.from(
    { length: hulls[r.hullType].armor },
    (_, i) => `<i class="${i < r.hull ? 'intact' : ''}"></i>`,
  ).join('');
}
function overlay(html: string, kind = 'pause') {
  app.querySelector<HTMLElement>('.shell')!.inert = true;
  app.insertAdjacentHTML(
    'beforeend',
    `<div class="veil ${kind}"><section class="dialog" role="dialog" aria-modal="true" aria-label="${kind === 'pause' ? 'Paused' : 'Race result'}">${html}</section></div>`,
  );
  app.querySelector<HTMLButtonElement>('.dialog .primary')?.focus({ preventScroll: true });
}
function draw(now = performance.now()) {
  if (!save.race) return;
  river?.draw(save.race, {
    target,
    pressed: pointer !== null || steer !== 0,
    ready,
    reducedMotion:
      save.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches,
    surge: boost,
    clock: now / 1000,
  });
}
function updateHUD() {
  const r = save.race!,
    c = courses[r.course];
  const set = (id: string, text: string) => {
    const el = document.getElementById(id);
    if (el && el.textContent !== text) el.textContent = text;
  };
  const next = c.gates[r.nextGate];
  set(
    'upcoming',
    next ? 'Gate ' + pad(r.nextGate + 1) + ' / ' + pad(c.gates.length) : 'Finish line',
  );
  set(
    'line-note',
    next
      ? next.route
        ? 'Fast line to ' + next.route
        : next.x < -0.25
          ? 'Port side'
          : next.x > 0.25
            ? 'Starboard side'
            : 'Mid-channel'
      : 'Qualification at the flag',
  );
  set('gate', String(r.gates));
  set('time', String(Math.max(0, Math.ceil(c.timeLimit - r.time))));
  set('speed', String(Math.round(r.speed * 3.6)));
  set('score', `${r.score.toLocaleString()} PTS`);
  set('charge-value', `${Math.floor(r.charge)}%`);
  set('top-charge', `${Math.floor(r.charge)}%`);
  set('route', `${r.routeHits} / ${requiredRoutes(c)}`);
  const chain = document.getElementById('chain')!;
  const chainText = `×${Math.max(1, r.combo)}`;
  if (chain.querySelector('b')!.textContent !== chainText)
    chain.querySelector('b')!.textContent = chainText;
  chain.classList.toggle('linked', r.combo > 1);
  const hull = document.getElementById('hull')!;
  if (hull.dataset.value !== String(r.hull)) {
    hull.innerHTML = hullBars(r);
    hull.dataset.value = String(r.hull);
  }
  document.getElementById('hull')!.setAttribute('aria-label', `${r.hull} hull bars`);
  document.getElementById('charge')!.style.height = `${r.charge}%`;
  const surge = app.querySelector<HTMLElement>('.boost-button')!;
  surge.setAttribute('aria-disabled', String(r.charge < 1));
  surge.classList.toggle('charged', r.charge >= 25);
  surge.classList.toggle('surging', r.boosting);
  app.querySelector<HTMLElement>('.water-distance i')!.style.height =
    `${Math.min(100, (r.z / c.length) * 100)}%`;
  app.querySelector('.timer-stat')!.classList.toggle('urgent', c.timeLimit - r.time < 10);
  const board = document.getElementById('world')!;
  // Read-only observable state for accessibility tooling and browser verification.
  board.dataset.race = JSON.stringify({ ...r });
  const grip = app.querySelector<HTMLElement>('.rudder-grip')!;
  grip.style.left = `clamp(40px, ${((target ?? r.x) / 3.3 + 0.5) * 100}%, calc(100% - 40px))`;
  grip.style.setProperty('--tilt', `${(target ?? steer) * 6}deg`);
}
function tick(now: number) {
  if (screen !== 'race' || !save.race || save.race.status !== 'race') return;
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!ready) {
    while (acc >= 1 / 60) {
      const before = save.race;
      const input = target === null ? steer : helmInput(before, target);
      const res = host.dispatch({
        type: 'STEP_TICK',
        payload: { input, dt: 1 / 60, wantsBoost: boost },
      });
      save.race = res.snapshot.entities.race;
      acc -= 1 / 60;
      const after = save.race;
      if (before.nextGate !== after.nextGate)
        app
          .querySelector(`[data-chart-gate="${before.nextGate}"]`)
          ?.setAttribute('fill', before.gates !== after.gates ? '#285875' : '#b9afa3');
      if (after.boosting && !before.boosting) {
        sound.cue('surge-start');
        sound.cue('surge-loop');
      }
      if (!after.boosting && before.boosting) sound.endSurge();
      if (before.gates !== after.gates) {
        sound.cue(after.event === 'perfect' ? 'centre' : 'edge');
        if (qualification(before) && !qualification(after)) sound.cue('qualify');
        sound.tone(440 * 2 ** ((save.race.combo - 1) / 12), 0.13, 0.065);
        showSignal(
          !qualification(after) && qualification(before)
            ? courses[after.course].grammar.toUpperCase() + ' QUALIFIED'
            : after.event === 'perfect'
              ? 'PERFECT LINE'
              : 'GATE LINKED',
          true,
        );
      } else if (before.hull !== save.race.hull) {
        sound.cue(Math.abs(after.x) >= 1.63 ? 'scrape' : 'impact');
        showSignal('HULL STRIKE', false);
      } else if (before.nextGate !== save.race.nextGate) {
        sound.tone(146.8, 0.12, 0.04);
        showSignal('CHAIN BROKEN', false);
      }
    }
  } else acc = 0;
  const r = save.race;
  sound.level(r.charge, r.z > courses[r.course].length * 0.8);
  draw(now);
  updateHUD();
  if (now > signalUntil) document.getElementById('signal')!.classList.remove('show');
  if (r.time - lastSave >= 1) {
    lastSave = r.time;
    persist();
  }
  if (r.status !== 'race') {
    if (r.status === 'win' && !r.seed) {
      improved = medal(r) > save.medals[r.course];
      save.medals[r.course] = Math.max(save.medals[r.course], medal(r));
      save.best[r.course] = save.best[r.course] ? Math.min(save.best[r.course], r.time) : r.time;
      save.scores[r.course] = Math.max(save.scores[r.course], r.score);
      save.unlocked = Math.max(save.unlocked, Math.min(courses.length - 1, r.course + 1));
    }
    sound.stop(false);
    sound.cue(
      r.status === 'win' ? 'finish' : 'failure',
      r.seed
        ? 1.16
        : r.status === 'loss'
          ? r.time >= courses[r.course].timeLimit
            ? 0.8
            : 0.92
          : (courses[r.course].grammar === 'rapids'
              ? 1.12
              : courses[r.course].grammar === 'fork'
                ? 1.05
                : 1) * (improved ? 1.04 : 1),
    );
    persist();
    render();
    return;
  }
  raf = requestAnimationFrame(tick);
}
function showSignal(text: string, good: boolean) {
  const el = document.getElementById('signal')!;
  el.textContent = text;
  el.className = `world-callout show ${good ? 'good' : 'bad'}`;
  signalUntil = performance.now() + 1000;
}
function launch() {
  if (screen !== 'race' || save.race?.status !== 'race') return;
  if (ready) {
    ready = false;
    app.querySelector('.race')?.classList.remove('ready');
    sound.resume();
    sound.cue('launch');
  }
  ghost = false;
  app.querySelector('.ghost-gesture')?.remove();
}
function bind() {
  app.querySelectorAll<HTMLButtonElement>('[data-course]').forEach(
    (b) =>
      (b.onclick = () => {
        selected = Number(b.dataset.course);
        screen = 'menu';
        render();
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-hull]').forEach(
    (b) =>
      (b.onclick = () => {
        save.selectedHull = b.dataset.hull as Hull;
        persist();
        render();
      }),
  );
  app
    .querySelectorAll<HTMLButtonElement>('button[data-testid],button[data-action]')
    .forEach((b) => {
      const a = b.dataset.testid ?? b.dataset.action;
      if (a === 'boost') {
        b.onpointerdown = (e) => {
          if (screen !== 'race' || ready || !save.race || save.race.charge < 1) return;
          e.preventDefault();
          b.setPointerCapture(e.pointerId);
          boost = true;
          b.classList.add('held');
        };
        b.onpointerup =
          b.onpointercancel =
          b.onlostpointercapture =
            () => {
              boost = false;
              b.classList.remove('held');
            };
        b.onkeydown = (e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            if (!ready && save.race && save.race.charge >= 1) boost = true;
          }
        };
        b.onkeyup = () => {
          boost = false;
        };
        return;
      }
      b.onclick = () => {
        if (a === 'new-game') start();
        else if (a === 'continue') {
          sound.prepare(save.race!.course);
          screen = 'pause';
          ready = save.race!.time === 0 && save.race!.z === 0;
          render();
        } else if (a === 'daily')
          start(2, Number(new Date().toISOString().slice(0, 10).replaceAll('-', '')));
        else if (a === 'settings') {
          back = screen === 'pause' ? 'pause' : 'menu';
          screen = 'settings';
          sound.stop();
          render();
        } else if (a === 'credits' || a === 'courses' || a === 'fleet') {
          back = 'menu';
          screen = a;
          render();
        } else if (a === 'back') {
          screen = back;
          render();
        } else if (a === 'pause') {
          screen = 'pause';
          sound.stop();
          persist();
          render();
        } else if (a === 'resume') {
          screen = 'race';
          ghost = ready;
          if (!ready) sound.resume();
          app.querySelector('.veil')?.remove();
          app.querySelector<HTMLElement>('.shell')!.inert = false;
          const rudder = app.querySelector<HTMLElement>('#rudder')!;
          if (ready && !rudder.querySelector('.ghost-gesture'))
            rudder.insertAdjacentHTML(
              'beforeend',
              '<span class="ghost-gesture" aria-hidden="true"><i></i></span>',
            );
          rudder.focus({ preventScroll: true });
          release();
          acc = 0;
          last = performance.now();
          updateHUD();
          draw();
          raf = requestAnimationFrame(tick);
        } else if (a === 'restart') start(save.race!.course, save.race!.seed);
        else if (a === 'menu') {
          selected = save.race?.seed ? save.unlocked : (save.race?.course ?? selected);
          screen = 'menu';
          render();
        } else if (a === 'next') {
          selected = Math.min(courses.length - 1, save.race!.course + 1);
          start(selected);
        }
      };
    });
  app.querySelectorAll<HTMLInputElement>('input').forEach(
    (el) =>
      (el.onchange = () => {
        const k = (el.dataset.testid ?? el.dataset.setting) as keyof AudioSettings;
        save.settings[k] = el.checked;
        sound.settings = save.settings;
        persist();
        app.classList.toggle('reduced', save.settings.reducedMotion);
      }),
  );
  const rudder = app.querySelector<HTMLElement>('#rudder');
  if (rudder) {
    const move = (e: PointerEvent) => {
      const rect = rudder.getBoundingClientRect();
      target = Math.max(-1.65, Math.min(1.65, ((e.clientX - rect.left) / rect.width - 0.5) * 3.3));
      rudder.setAttribute('aria-valuenow', String(Math.round((target / 1.65) * 100)));
      updateHUD();
      draw();
    };
    rudder.onpointerdown = (e) => {
      if (screen !== 'race' || save.race?.status !== 'race' || pointer !== null) return;
      e.preventDefault();
      rudder.setPointerCapture(e.pointerId);
      pointer = e.pointerId;
      rudder.classList.add('held');
      launch();
      sound.cue('pressure');
      move(e);
    };
    rudder.onpointermove = (e) => {
      if (pointer === e.pointerId) move(e);
    };
    const end = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return;
      pointer = null;
      target = null;
      steer = 0;
      rudder.classList.remove('held');
      draw();
    };
    rudder.onpointerup = rudder.onpointercancel = rudder.onlostpointercapture = end;
    rudder.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      launch();
      target = null;
      steer = e.key === 'ArrowLeft' ? -1 : 1;
      rudder.classList.add('held');
      draw();
    };
    rudder.onkeyup = rudder.onblur = () => {
      steer = 0;
      rudder.classList.remove('held');
    };
  }
}
document.addEventListener(
  'pointerdown',
  () => {
    sound.unlock();
    if (screen === 'race') {
      ghost = false;
      app.querySelector('.ghost-gesture')?.remove();
    }
  },
  { capture: true },
);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && screen === 'race' && save.race?.status === 'race') {
    screen = 'pause';
    sound.stop();
    persist();
    render();
  }
  if (e.key === 'Tab' && app.querySelector('.dialog')) {
    const buttons = [...app.querySelectorAll<HTMLButtonElement>('.dialog button')];
    const first = buttons[0],
      end = buttons.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      end?.focus();
    }
    if (!e.shiftKey && document.activeElement === end) {
      e.preventDefault();
      first?.focus();
    }
  }
});
function suspend() {
  if (screen === 'race' && save.race?.status === 'race') {
    screen = 'pause';
    sound.stop();
    persist();
    render();
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend();
});
window.addEventListener('blur', () => {
  release();
});
window.addEventListener('resize', () => {
  river?.resize();
  draw();
});
window.addEventListener('pagehide', () => {
  suspend();
  cancelAnimationFrame(raf);
  sound.stop();
  persist();
});
window.addEventListener('beforeunload', () => {
  river?.dispose();
  sound.dispose();
});
registerPWA();
render();
