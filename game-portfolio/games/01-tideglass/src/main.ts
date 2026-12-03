import './style.css';
import {
  CHARTS,
  districts,
  makeChart,
  turn,
  release,
  trace,
  stars,
  restore,
  type Chart,
} from './game';
import {
  defaultAudio,
  readStored,
  writeStored,
  Sound,
  registerPWA,
  notice,
  type AudioSettings,
} from './platform';
type Save = {
  version: 3;
  unlocked: number;
  medals: number[];
  current: Chart | null;
  settings: AudioSettings;
  voyages: number;
  tutorial: boolean;
};
const blank = (): Save => ({
  version: 3,
  unlocked: 0,
  medals: Array(CHARTS).fill(0),
  current: null,
  settings: defaultAudio(),
  voyages: 0,
  tutorial: false,
});
function valid(v: unknown): v is Save {
  if (!v || typeof v !== 'object') return false;
  const s = v as Save;
  return (
    s.version === 3 &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= 0 &&
    s.unlocked < CHARTS &&
    Array.isArray(s.medals) &&
    s.medals.length === CHARTS &&
    s.medals.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
    Number.isInteger(s.voyages) &&
    s.voyages >= 0 &&
    typeof s.tutorial === 'boolean' &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    ) &&
    (s.current === null || restore(s.current) !== null)
  );
}
const save = readStored('tideglass-save', blank, valid, (v) => {
  if (v && typeof v === 'object' && [1, 2].includes((v as Save).version)) {
    const old = v as Save;
    notice(
      'New waterworks are open. Your records are kept; the old active chart has been retired.',
    );
    return {
      ...blank(),
      settings: old.settings ?? defaultAudio(),
      voyages: old.voyages ?? 0,
      unlocked: Math.min(CHARTS - 1, old.unlocked ?? 0),
      medals: Array.from({ length: CHARTS }, (_, i) => old.medals?.[i] ?? 0),
    };
  }
  return v;
});
if (save.current) save.current = restore(save.current);
const sound = new Sound(save.settings, [196, 261.63, 392, 329.63], 'sine'),
  app = document.querySelector<HTMLDivElement>('#app')!;
type Screen = 'menu' | 'play' | 'tutorial' | 'pause' | 'settings' | 'credits';
let screen: Screen = 'menu',
  back: Screen = 'menu',
  selected = save.unlocked,
  district = Math.floor(selected / 10),
  wet: number[] = [],
  feedback = '';
const persist = () => writeStored('tideglass-save', save);
function chartSvg(c: Chart, decor = false) {
  const step = 360 / c.size,
    r = step * 0.36;
  let svg = `<svg viewBox="0 0 384 384" ${decor ? 'aria-hidden="true"' : 'role="group" aria-label="Waterworks: tap a pipe to turn it"'}><rect width="384" height="384" rx="22" fill="#cae9f7"/><path d="M0 92Q120 40 205 80T384 20M0 270Q100 320 198 264T384 318" fill="none" stroke="#fff" stroke-width="14" opacity=".4"/>`;
  for (let i = 0; i < c.tiles.length; i++) {
    const x = 12 + ((i % c.size) + 0.5) * step,
      y = 12 + (Math.floor(i / c.size) + 0.5) * step,
      m = c.tiles[i],
      active = wet.includes(i),
      pair = c.pairs.findIndex((p) => p.includes(i)),
      beacon = c.required.indexOf(i),
      terminal = c.ends.indexOf(i);
    let color = active ? '#096ada' : '#2c4055';
    if (pair >= 0) color = '#8c51cc';
    svg += `<g transform="translate(${x},${y})" class="tile ${c.locked[i] ? 'fixed' : ''}" ${decor ? '' : `data-tile="${i}" role="button" tabindex="0" aria-label="Pipe ${i + 1}${pair >= 0 ? ', linked gear ' + String.fromCharCode(65 + pair) : ''}${c.valves[i] ? ', one-way valve' : ''}"`}><rect x="${-step / 2 + 2}" y="${-step / 2 + 2}" width="${step - 4}" height="${step - 4}" rx="10" fill="${c.locked[i] ? '#eaf8fc' : '#fff'}"/><g fill="none" stroke="${color}" stroke-width="${step * 0.16}" stroke-linecap="round">${m & 1 ? `<path d="M0 0V${-step / 2}"/>` : ''}${m & 2 ? `<path d="M0 0H${step / 2}"/>` : ''}${m & 4 ? `<path d="M0 0V${step / 2}"/>` : ''}${m & 8 ? `<path d="M0 0H${-step / 2}"/>` : ''}</g>${i === c.source ? `<circle r="${r * 0.56}" fill="#1672dc" stroke="#fff" stroke-width="3"/><text y="5" text-anchor="middle" fill="white" font-size="14" font-weight="900">P</text>` : terminal >= 0 ? `<rect x="${-r * 0.56}" y="${-r * 0.56}" width="${r * 1.12}" height="${r * 1.12}" rx="4" fill="#ee4253" stroke="#fff" stroke-width="3"/><text y="5" text-anchor="middle" fill="white" font-size="14" font-weight="900">${terminal + 1}</text>` : beacon >= 0 ? `<circle r="${r * 0.53}" fill="#ffcf32" stroke="#fff" stroke-width="3"/><text y="5" text-anchor="middle" fill="#172d45" font-size="14" font-weight="900">${beacon + 1}</text>` : c.valves[i] ? `<g transform="rotate(${[1, 2, 4, 8].indexOf(c.valves[i]) * 90})"><path d="M-8 7L0-9 8 7Z" fill="#04a88a" stroke="white" stroke-width="2"/></g>` : `<circle r="${step * 0.09}" fill="${color}"/>`}${pair >= 0 ? `<circle cx="${r * 0.8}" cy="${-r * 0.8}" r="9" fill="#8c51cc"/><text x="${r * 0.8}" y="${-r * 0.8 + 4}" text-anchor="middle" fill="white" font-size="11" font-weight="800">${String.fromCharCode(65 + pair)}</text>` : ''}</g>`;
  }
  return svg + '</svg>';
}
function header(play = false) {
  return `<header><a class="logo" data-action="menu" role="button" tabindex="0">tide<span>glass</span><i></i></a>${play ? '<button data-testid="pause" class="round" aria-label="Pause">Ⅱ</button>' : '<button data-testid="settings" class="round" aria-label="Settings">☷</button>'}</header>`;
}
function start(level = selected, mode: 'campaign' | 'daily' | 'expedition' = 'campaign') {
  const seed =
    mode === 'daily'
      ? Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
      : mode === 'expedition'
        ? 7013 + save.voyages * 977
        : undefined;
  save.current = makeChart(level, seed, mode !== 'campaign');
  save.voyages++;
  wet = [];
  feedback = districts[Math.floor(level / 10)].rule;
  screen = save.tutorial ? 'play' : 'tutorial';
  sound.resume();
  persist();
  render();
}
function render() {
  app.className = save.settings.reducedMotion ? 'reduced' : '';
  if (screen === 'menu') {
    sound.stop();
    const c = makeChart(selected, 8271 + district),
      d = districts[district];
    c.tiles = [...c.solution];
    c.valves = [...c.solutionValves];
    app.innerHTML = `<main class="home">${header()}<nav class="districts" aria-label="Districts">${districts.map((x, i) => `<button data-district="${i}" style="--route:${x.color}" class="${district === i ? 'active' : ''}"><b>${i + 1}</b><span>${x.name}</span></button>`).join('')}</nav><section class="network-preview"><div class="city-label" style="--route:${d.color}"><span>DISTRICT ${district + 1}</span><h1>${d.name}</h1></div>${chartSvg(c, true)}<div class="map-key"><span><i class="pump"></i>Pump</span><span><i class="port"></i>Harbour</span><span><i class="island"></i>Delivery</span></div></section><section class="departure"><p>Turn pipe tiles to carry water from the pump to every harbour and island.</p><p>${d.rule}</p><div class="charts">${Array.from(
      { length: 10 },
      (_, j) => {
        const i = district * 10 + j;
        return `<button data-level="${i}" class="${i === selected ? 'chosen' : ''}" ${i > save.unlocked ? 'disabled' : ''} aria-label="Chart ${i + 1}"><b>${String(i + 1).padStart(2, '0')}</b><small>${save.medals[i] ? '★'.repeat(save.medals[i]) : '•'}</small></button>`;
      },
    ).join(
      '',
    )}</div><button data-testid="new-game" class="primary" ${selected > save.unlocked ? 'disabled' : ''}>Play puzzle ${selected + 1}<span>PLAY</span></button>${save.current?.status === 'playing' ? '<button data-testid="continue" class="continue">Continue your network</button>' : ''}<div class="extras"><button data-action="daily">Daily network</button><button data-action="expedition">Remix district</button><button data-testid="credits">About</button></div><p class="record">${save.medals.filter((n) => n > 0).length}/${CHARTS} routes supplied · ${save.medals.reduce((a, b) => a + b, 0)} stars</p></section></main>`;
  } else if (screen === 'settings' || screen === 'credits') {
    app.innerHTML = `<main class="sheet">${header()}<span class="pill">${screen === 'settings' ? 'CONTROL ROOM' : 'TIDEGLASS'}</span><h1>${screen === 'settings' ? 'Your waterworks.' : 'Small turns. Big networks.'}</h1>${screen === 'settings' ? `<label>Water music<input data-testid="music" type="checkbox" ${save.settings.music ? 'checked' : ''}></label><label>Pipe sounds<input data-testid="sfx" type="checkbox" ${save.settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input data-setting="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}></label>` : '<p>Sixty networks across six mechanical districts. Supply islands, orient one-way valves, split the flow and coordinate coupled gears.</p><p>Remix any unlocked district for fresh seeded networks. Original artwork and procedural sound. Color relationships inspired by Mini Metro’s App Store map design; no reference assets are used.</p>'}<button data-testid="back" class="primary">Back to the map</button></main>`;
  } else {
    const c = save.current!,
      d = districts[Math.floor(c.level / 10)],
      flow = trace(c);
    app.innerHTML = `<main class="play">${header(true)}<div class="route-strip" style="--route:${d.color}"><span>${c.daily ? 'REMIX NETWORK' : 'ROUTE ' + String(c.level + 1).padStart(2, '0')}</span><h1>${d.name}</h1></div><div class="meters"><span><b>${c.budget - c.used}</b>turns</span><span><b>${c.tides}</b>tides</span><span><b>${wet.length ? flow.supplied.length : 0}/${c.ends.length}</b>harbours</span>${c.required.length ? `<span><b>${wet.length ? flow.delivered.length : 0}/${c.required.length}</b>islands</span>` : ''}</div><div data-testid="game-board" class="board">${chartSvg(c)}</div><div class="instruction"><span class="rule-dot" style="background:${d.color}"></span><p>${d.rule}</p></div><p class="feedback" role="status">${feedback}</p><button data-action="release" class="primary" ${c.status !== 'playing' ? 'disabled' : ''}>Run the water<span>TEST ROUTE</span></button><div class="map-key"><span><i class="pump"></i>Pump</span><span><i class="port"></i>Harbour</span><span><i class="valve"></i>One way</span></div></main>`;
    if (screen === 'tutorial')
      overlay(
        `<span class="pill">FIRST CONNECTION</span><h2>Turn. Connect.<br>Let it flow.</h2><div class="practice-row"><i>P</i><button data-action="lesson" aria-label="Turn practice pipe">┗</button><b>1</b></div><p>Tap a pipe to turn it. Connect the blue pump to the red harbour with no open ends.</p><p>Later districts add island deliveries, arrow valves, branching supply and linked gears. You have three test tides.</p><button data-testid="tutorial-start" class="primary" disabled>Turn the practice pipe first</button>`,
      );
    if (screen === 'pause')
      overlay(
        `<span class="pill">PUMP STOPPED</span><h2>Take a breather.</h2><button data-testid="resume" class="primary">Resume network</button><button data-testid="restart" class="secondary">Restart route</button><button data-testid="settings" class="secondary">Settings</button><button data-action="menu" class="text">Return to map</button>`,
      );
    if (screen === 'play' && c.status !== 'playing')
      overlay(
        `<span class="pill ${c.status === 'won' ? 'success' : 'danger'}">${c.status === 'won' ? 'EVERY DELIVERY MADE' : 'NETWORK INCOMPLETE'}</span><h2>${c.status === 'won' ? 'Water for everyone.' : 'A route to rethink.'}</h2><div class="stars">${c.status === 'won' ? '★'.repeat(stars(c)) : '×'}</div><p>${c.status === 'won' ? `${c.ends.length} harbours and ${c.required.length} island deliveries. ${c.budget - c.used} turns to spare.` : feedback}</p>${c.status === 'won' && !c.daily && c.level < CHARTS - 1 ? '<button data-action="next" class="primary">Next route</button>' : ''}<button data-testid="restart" class="secondary">Try this route again</button><button data-action="menu" class="text">Return to the map</button>`,
      );
  }
  bind();
}
function overlay(html: string) {
  app.insertAdjacentHTML(
    'beforeend',
    `<div class="veil"><section class="dialog" role="dialog" aria-modal="true">${html}</section></div>`,
  );
}
function bind() {
  app.querySelectorAll<HTMLButtonElement>('[data-district]').forEach(
    (b) =>
      (b.onclick = () => {
        district = Number(b.dataset.district);
        selected = Math.min(save.unlocked, district * 10);
        if (selected < district * 10) selected = district * 10;
        render();
        app.querySelector<HTMLButtonElement>('[data-testid=new-game]')!.disabled =
          selected > save.unlocked;
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-level]').forEach(
    (b) =>
      (b.onclick = () => {
        selected = Number(b.dataset.level);
        render();
      }),
  );
  app.querySelectorAll<HTMLElement>('[data-tile]').forEach((el) => {
    const action = () => {
      if (screen !== 'play' || !save.current) return;
      const old = save.current;
      save.current = turn(old, Number(el.dataset.tile));
      feedback =
        old === save.current
          ? 'This terminal is fixed, or no turns remain.'
          : old.pairs.some((p) => p.includes(Number(el.dataset.tile)))
            ? 'Both matching gears turn together.'
            : 'Pipe turned. Check its neighbours.';
      wet = [];
      sound.tone(330, 0.1);
      persist();
      render();
    };
    el.onclick = action;
    el.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        action();
      }
    };
  });
  app.querySelectorAll<HTMLElement>('[data-action],[data-testid]').forEach((b) => {
    if (b.tagName !== 'BUTTON' && b.tagName !== 'A') return;
    b.onclick = () => {
      sound.unlock();
      const a = b.dataset.testid ?? b.dataset.action;
      if (a === 'new-game' && selected <= save.unlocked) start();
      else if (a === 'continue') {
        screen = 'play';
        sound.resume();
        render();
      } else if (a === 'daily') start(50, 'daily');
      else if (a === 'expedition') start(Math.min(selected, save.unlocked), 'expedition');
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
      } else if (a === 'menu') {
        screen = 'menu';
        district = Math.floor(selected / 10);
        sound.stop();
        render();
      } else if (a === 'pause') {
        screen = 'pause';
        sound.stop();
        persist();
        render();
      } else if (a === 'resume') {
        screen = 'play';
        sound.resume();
        render();
      } else if (a === 'restart') {
        const c = save.current!;
        const seed = c.seed;
        start(c.level, c.daily ? 'expedition' : 'campaign');
        if (c.daily) {
          save.current = makeChart(c.level, seed, true);
          persist();
          render();
        }
      } else if (a === 'next') {
        selected = Math.min(CHARTS - 1, save.current!.level + 1);
        district = Math.floor(selected / 10);
        start();
      } else if (a === 'lesson') {
        b.textContent = '━';
        const next = app.querySelector<HTMLButtonElement>('[data-testid=tutorial-start]')!;
        next.disabled = false;
        next.textContent = 'Open the first network';
        sound.tone(523);
      } else if (a === 'tutorial-start') {
        save.tutorial = true;
        screen = 'play';
        persist();
        render();
      } else if (a === 'release') {
        const c = save.current!,
          result = trace(c);
        wet = result.wet;
        save.current = release(c);
        feedback = result.leaks
          ? `${result.leaks} open connections. Every wet pipe needs a sealed neighbour.`
          : result.supplied.length < c.ends.length
            ? 'A harbour is dry. Check branching routes and arrow direction.'
            : result.delivered.length < c.required.length
              ? 'A numbered island still needs a delivery.'
              : 'Every harbour is supplied!';
        if (save.current.status === 'won') {
          sound.tone(784, 0.5);
          if (!c.daily) {
            save.medals[c.level] = Math.max(save.medals[c.level], stars(save.current));
            save.unlocked = Math.max(save.unlocked, Math.min(CHARTS - 1, c.level + 1));
          }
        } else sound.tone(130, 0.15);
        persist();
        render();
      }
    };
  });
  app.querySelectorAll<HTMLInputElement>('input').forEach(
    (el) =>
      (el.onchange = () => {
        save.settings[(el.dataset.testid ?? el.dataset.setting) as keyof AudioSettings] =
          el.checked;
        sound.settings = save.settings;
        persist();
      }),
  );
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (screen === 'play' || screen === 'tutorial') screen = 'pause';
    sound.stop();
    persist();
    render();
  }
});
window.addEventListener('pagehide', () => {
  sound.stop();
  persist();
});
window.addEventListener('beforeunload', () => sound.dispose());
registerPWA();
render();
