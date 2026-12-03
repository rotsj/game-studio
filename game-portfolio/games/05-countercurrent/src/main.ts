import './style.css';
import { initial, step, courses, hulls, medal, validRace, type Hull, type Race } from './rules';
import { River } from './river';
import { CanvasRiver } from './canvas-river';
import {
  Sound,
  defaultAudio,
  readStored,
  writeStored,
  registerPWA,
  type AudioSettings,
} from './platform';
type Save = {
  version: 3;
  race: Race | null;
  unlocked: number;
  medals: number[];
  best: number[];
  settings: AudioSettings;
  low: boolean;
  tutorial: boolean;
  runs: number;
};
const blank = (): Save => ({
  version: 3,
  race: null,
  unlocked: 0,
  medals: Array(courses.length).fill(0),
  best: Array(courses.length).fill(0),
  settings: defaultAudio(),
  low: false,
  tutorial: false,
  runs: 0,
});
function valid(v: unknown): v is Save {
  if (!v || typeof v !== 'object') return false;
  const s = v as Save;
  return (
    s.version === 3 &&
    (s.race === null || validRace(s.race)) &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= 0 &&
    s.unlocked < courses.length &&
    [s.medals, s.best].every(
      (a) =>
        Array.isArray(a) &&
        a.length === courses.length &&
        a.every((n) => Number.isFinite(n) && n >= 0),
    ) &&
    Number.isInteger(s.runs) &&
    s.runs >= 0 &&
    typeof s.low === 'boolean' &&
    typeof s.tutorial === 'boolean' &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    )
  );
}
const save = readStored('countercurrent-save', blank, valid, (v) =>
  v && typeof v === 'object' && (v as { version: number }).version < 3 ? blank() : v,
);
const sound = new Sound(save.settings, [65.41, 98, 73.42, 110], 'sawtooth');
const app = document.querySelector<HTMLDivElement>('#app')!;
type Screen = 'menu' | 'race' | 'tutorial' | 'pause' | 'settings' | 'credits';
let screen: Screen = 'menu',
  back: Screen = 'menu';
let selected = save.unlocked,
  selectedHull: Hull = 'drifter',
  steer = 0,
  target: number | null = null,
  river: (River | CanvasRiver) | null = null,
  raf = 0,
  last = 0,
  acc = 0,
  lastSave = 0;
const persist = () => writeStored('countercurrent-save', save);
function header(label: string, button = '') {
  return `<header><span class="logo">CC<span>™</span></span><span class="micro">${label}</span>${button}</header>`;
}
function forkHint(r: Race) {
  const gate = courses[r.course].gates[r.nextGate];
  if (!gate?.route) return '';
  const distance = Math.ceil(gate.z - 32 - r.z);
  const commitment =
    distance > 0
      ? `CHOOSE IN ${distance} M`
      : `${r.forkCommit ? r.forkCommit.toUpperCase() + ' COMMITTED' : 'COMMIT MISSED'} · HOLD YOUR LINE`;
  return `${commitment} · FAST ${gate.route.toUpperCase()} / SAFE CENTER · ${r.routeHits}/${Math.ceil(courses[r.course].gates.length / 2)} FAST CALLS`;
}
function coverArt() {
  return `<svg viewBox="0 0 400 290" class="cover-art" aria-hidden="true"><defs><linearGradient id="sea" x2="0" y2="1"><stop stop-color="#0c6098"/><stop offset="1" stop-color="#063254"/></linearGradient></defs><path d="M0 0H400V290H0Z" fill="#071827"/><path d="M0 42L128 18 151 78 60 100ZM285 12L400 30V116L249 87ZM0 172L117 103 151 163 28 235ZM276 164L400 116V276L242 228Z" fill="#40586b"/><path d="M144 0H255L220 57 290 124 176 194 246 290H78L111 204 224 127 169 68Z" fill="url(#sea)"/><path d="M173 0L194 67 252 126 141 200 166 290" fill="none" stroke="#effcff" stroke-width="5" stroke-dasharray="19 18"/><path d="M148 224L166 169 186 228 166 218Z" fill="#ff5622"/><path d="M142 229H191" stroke="#f6fdff" stroke-width="7"/><path d="M231 131V85M278 131V85M231 90H278" stroke="#ff5622" stroke-width="5"/><path d="M8 267Q55 236 102 266T197 266T294 266T392 266" fill="none" stroke="#dff8ff" stroke-width="4" opacity=".85"/></svg>`;
}
function start(course = selected, seed = 0) {
  save.race = initial(course, seed, selectedHull);
  save.runs++;
  steer = 0;
  target = null;
  acc = 0;
  screen = save.tutorial ? 'race' : 'tutorial';
  sound.resume();
  persist();
  render();
}
function render() {
  cancelAnimationFrame(raf);
  river?.dispose();
  river = null;
  app.className = save.settings.reducedMotion ? 'reduced' : '';
  if (screen === 'menu') {
    sound.stop();
    app.innerHTML = `<main class="shell cover">${header('HYDROFOIL / STREET LEAGUE', '<button data-testid="settings" class="icon" aria-label="Settings">☷</button>')}<div class="headline"><p class="micro">WAKE. STEEL. VELOCITY.</p><h1>Counter<br>current<span>™</span></h1></div>${coverArt()}<div class="course-select"><div><span class="micro">HEAT ${String(selected + 1).padStart(2, '0')} / ${courses.length} · ${courses[selected].grammar.toUpperCase()}</span><h2>${courses[selected].name}</h2></div><div class="selectors">${courses.map((_, i) => `<button data-course="${i}" ${i > save.unlocked ? 'disabled' : ''} class="${selected === i ? 'selected' : ''}" aria-label="Course ${i + 1}">${i + 1}</button>`).join('')}</div><p>Steer through the river gates and reach the finish without wrecking your boat.</p><p>${courses[selected].subtitle}</p><div class="hulls">${(Object.keys(hulls) as Hull[]).map((h) => `<button data-hull="${h}" class="${selectedHull === h ? 'selected' : ''}"><b>${hulls[h].label}</b><small>${hulls[h].detail}</small></button>`).join('')}</div><button data-testid="new-game" class="primary">Start the race</button>${save.race?.status === 'race' ? '<button data-testid="continue" class="secondary">Resume this run</button>' : ''}<div class="links"><button data-action="daily">Daily race</button><button data-testid="credits">How to play & credits</button></div><p class="micro records">${save.medals.reduce((a, b) => a + b, 0)} / ${courses.length * 3} medals · ${save.runs} launches${save.best[selected] ? ` · best ${save.best[selected].toFixed(1)}s` : ''}</p></div></main>`;
  } else if (screen === 'settings') {
    app.innerHTML = `<main class="shell settings">${header('HELM SETTINGS')}<h1>Find your<br>frequency.</h1><label>Current drone<input data-testid="music" type="checkbox" ${save.settings.music ? 'checked' : ''}></label><label>Hull signals<input data-testid="sfx" type="checkbox" ${save.settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input data-setting="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}></label><label>Low render resolution<input data-setting="low" type="checkbox" ${save.low ? 'checked' : ''}></label><p>Drag in the rudder zone, or hold the port and starboard controls. The pale seam builds speed. Missing gates affects your qualification.</p><button data-testid="back" class="primary">Back to the helm</button></main>`;
  } else if (screen === 'credits') {
    app.innerHTML = `<main class="shell settings">${header('CREW LEDGER')}<h1>Carved<br>by water.</h1><p>An original precision racer from Ten Small Worlds. Eighteen heats across slalom, fork and rapids grammars; three hull profiles and deterministic daily remixes, rendered with Three.js.</p><p>Art, sound synthesis and course design are original. No external media, analytics or network races.</p><button data-testid="back" class="primary">Return</button></main>`;
  } else {
    const r = save.race!,
      c = courses[r.course];
    app.innerHTML = `<main class="shell race">${header(c.name.toUpperCase(), '<button data-testid="pause" class="icon" aria-label="Pause">Ⅱ</button>')}<div class="race-top"><span id="time">${r.time.toFixed(1)}<small>SECONDS</small></span><span id="gate">${r.gates}/${c.gates.length}<small>GATES</small></span><span id="hull">${'▰'.repeat(r.hull)}<small>HULL</small></span></div><div id="world" data-testid="game-board"></div><div class="distance"><i style="width:${(r.z / c.length) * 100}%"></i></div><p id="route" class="route-hint">${forkHint(r)}</p><p id="signal" role="status">${r.reason || 'Pale seam = speed. Aim between the gate posts.'}</p><div class="helm"><button data-action="port" aria-label="Steer port">PORT<br><b>◁</b></button><div><b id="speed">${Math.round(r.speed * 3.6)}</b><small>KM/H</small></div><button data-action="starboard" aria-label="Steer starboard">STBD<br><b>▷</b></button></div><div id="rudder" role="slider" aria-label="Drag to steer" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" tabindex="0"><span>DRAG TO STEER</span><i></i></div></main>`;
    try {
      river = new River(app.querySelector('#world')!, r, save.low);
    } catch {
      river = new CanvasRiver(app.querySelector('#world')!, r);
    }
    if (screen === 'tutorial')
      overlay(
        `<p class="micro">BEFORE YOU LAUNCH</p><h2>Read<br>the water.</h2><p>Clear 70% of slalom and fork gates. Forks require committed route calls; rapids trade a lower gate count for keeping two hull bars intact.</p><p>Slalom, fork and rapids heats add moving barges, breakers and route choices. Each hull trades turning, armor and seam speed.</p><button data-action="lesson" class="lesson">Practice a rudder turn</button><button data-testid="tutorial-start" class="primary" disabled>Try the rudder first</button>`,
      );
    if (screen === 'pause')
      overlay(
        `<p class="micro">ENGINE AT IDLE</p><h2>Hold<br>your course.</h2><button data-testid="resume" class="primary">Resume the run</button><button data-testid="restart" class="secondary">Restart course</button><button data-testid="settings" class="secondary">Helm settings</button><button data-action="menu" class="text">Return to dock</button>`,
      );
    if (screen === 'race' && r.status !== 'race')
      overlay(
        `<p class="micro">${r.status === 'win' ? 'QUALIFIED' : 'RUN ENDED'}</p><h2>${r.status === 'win' ? 'Clear<br>water.' : 'Back to<br>the dock.'}</h2><div class="medal">${r.status === 'win' ? '◈ '.repeat(medal(r)) : '∿'}</div><p>${r.time.toFixed(1)} seconds · ${r.gates}/${c.gates.length} gates · ${r.routeHits} route calls<br>${r.status === 'loss' ? r.reason : r.course === courses.length - 1 ? 'All eighteen heats are open. Remix routes stay seeded.' : 'The next heat is open.'}</p>${r.status === 'win' && r.course < courses.length - 1 && !r.seed ? '<button data-action="next" class="primary">Next heat</button>' : ''}<button data-testid="restart" class="secondary">Race again</button><button data-action="menu" class="text">Return to dock</button>`,
      );
    if (screen === 'race' && r.status === 'race') {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }
  bind();
}
function overlay(html: string) {
  app.insertAdjacentHTML(
    'beforeend',
    `<div class="veil"><section class="dialog" role="dialog" aria-modal="true">${html}</section></div>`,
  );
}
function tick(now: number) {
  if (screen !== 'race' || !save.race) return;
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  const before = save.race;
  while (acc >= 1 / 60) {
    const input =
      target === null
        ? steer
        : Math.max(-1, Math.min(1, (target - save.race.x) * 3 - save.race.velocity * 0.55));
    save.race = step(save.race, input, 1 / 60);
    acc -= 1 / 60;
  }
  const r = save.race;
  river?.draw(r);
  if (before.hull !== r.hull) sound.tone(90, 0.3, 0.1);
  if (before.gates !== r.gates) sound.tone(660, 0.12, 0.1);
  document.getElementById('time')!.firstChild!.textContent = r.time.toFixed(1);
  document.getElementById('gate')!.firstChild!.textContent =
    `${r.gates}/${courses[r.course].gates.length}`;
  document.getElementById('hull')!.firstChild!.textContent = '▰'.repeat(r.hull);
  document.getElementById('speed')!.textContent = String(Math.round(r.speed * 3.6));
  document.getElementById('signal')!.textContent =
    r.reason || 'Pale seam = speed. Aim between the gate posts.';
  document.getElementById('route')!.textContent = forkHint(r);
  app.querySelector<HTMLElement>('.distance i')!.style.width =
    `${(r.z / courses[r.course].length) * 100}%`;
  if (r.time - lastSave >= 1) {
    lastSave = r.time;
    persist();
  }
  if (r.status !== 'race') {
    if (r.status === 'win' && !r.seed) {
      save.medals[r.course] = Math.max(save.medals[r.course], medal(r));
      save.best[r.course] = save.best[r.course] ? Math.min(save.best[r.course], r.time) : r.time;
      save.unlocked = Math.max(save.unlocked, Math.min(courses.length - 1, r.course + 1));
    }
    sound.stop();
    persist();
    render();
    return;
  }
  raf = requestAnimationFrame(tick);
}
function bind() {
  app.querySelectorAll<HTMLButtonElement>('[data-course]').forEach(
    (b) =>
      (b.onclick = () => {
        selected = Number(b.dataset.course);
        render();
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-hull]').forEach(
    (b) =>
      (b.onclick = () => {
        selectedHull = b.dataset.hull as Hull;
        render();
      }),
  );
  app
    .querySelectorAll<HTMLButtonElement>('button[data-testid],button[data-action]')
    .forEach((b) => {
      const a = b.dataset.testid ?? b.dataset.action;
      if (a === 'port' || a === 'starboard') {
        b.onpointerdown = (e) => {
          e.preventDefault();
          b.setPointerCapture(e.pointerId);
          target = null;
          steer = a === 'port' ? -1 : 1;
        };
        b.onpointerup = b.onpointercancel = () => {
          steer = 0;
        };
        return;
      }
      b.onclick = () => {
        sound.unlock();
        if (a === 'new-game') start();
        else if (a === 'continue') {
          screen = 'pause';
          render();
        } else if (a === 'daily')
          start(2, Number(new Date().toISOString().slice(0, 10).replaceAll('-', '')));
        else if (a === 'settings') {
          back = screen === 'pause' ? 'pause' : 'menu';
          screen = 'settings';
          sound.stop();
          render();
        } else if (a === 'credits') {
          screen = 'credits';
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
          steer = 0;
          target = null;
          screen = 'race';
          sound.resume();
          render();
        } else if (a === 'restart') start(save.race!.course, save.race!.seed);
        else if (a === 'menu') {
          screen = 'menu';
          render();
        } else if (a === 'next') {
          selected = Math.min(courses.length - 1, save.race!.course + 1);
          start(selected);
        } else if (a === 'lesson') {
          b.textContent = 'Rudder checked. You have the helm.';
          const start = app.querySelector<HTMLButtonElement>('[data-testid="tutorial-start"]')!;
          start.disabled = false;
          start.textContent = 'Launch the foil';
          sound.tone(440);
        } else if (a === 'tutorial-start') {
          save.tutorial = true;
          screen = 'race';
          persist();
          render();
        }
      };
    });
  app.querySelectorAll<HTMLInputElement>('input').forEach(
    (el) =>
      (el.onchange = () => {
        const k = el.dataset.testid ?? el.dataset.setting;
        if (k === 'low') save.low = el.checked;
        else save.settings[k as keyof AudioSettings] = el.checked;
        sound.settings = save.settings;
        persist();
      }),
  );
  const rudder = app.querySelector<HTMLElement>('#rudder');
  if (rudder) {
    const move = (e: PointerEvent) => {
      const rect = rudder.getBoundingClientRect();
      target = Math.max(-1.65, Math.min(1.65, ((e.clientX - rect.left) / rect.width - 0.5) * 3.3));
      rudder.querySelector<HTMLElement>('i')!.style.left = `${(target / 3.3 + 0.5) * 100}%`;
      rudder.setAttribute('aria-valuenow', String(Math.round((target / 1.65) * 100)));
    };
    rudder.onpointerdown = (e) => {
      if (screen !== 'race') return;
      e.preventDefault();
      rudder.setPointerCapture(e.pointerId);
      move(e);
    };
    rudder.onpointermove = (e) => {
      if (rudder.hasPointerCapture(e.pointerId)) move(e);
    };
    rudder.onpointerup = rudder.onpointercancel = () => {
      target = null;
      steer = 0;
    };
    rudder.onkeydown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        target = Math.max(
          -1.65,
          Math.min(1.65, (target ?? save.race!.x) + (e.key === 'ArrowLeft' ? -0.2 : 0.2)),
        );
      }
    };
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (screen === 'race' || screen === 'tutorial') screen = 'pause';
    sound.stop();
    persist();
    render();
  }
});
window.addEventListener('resize', () => river?.resize());
window.addEventListener('pagehide', () => {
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
