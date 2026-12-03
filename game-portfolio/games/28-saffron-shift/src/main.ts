import './style.css';
import {
  RECIPES,
  SHIFTS,
  create,
  act,
  legalActions,
  isOpen,
  type State,
  type Action,
  type Station,
} from './rules';
import {
  load,
  persist,
  earn,
  equip,
  GEAR,
  daySeed,
  dailyShifts,
  type Active,
  type Gear,
} from './session';
import { Sound, registerPWA } from './platform';
import { dish, equipmentArt, shopArt } from './art';
const save = load(),
  root = document.querySelector<HTMLDivElement>('#app')!;
const sound = new Sound(save.settings, [196, 246.94, 293.66, 349.23, 293.66, 246.94], 'sine');
let view = 'home',
  paused = false,
  selected = -1,
  practice: State | undefined,
  result = { day: '', score: 0 };
const stations: Station[] = ['grill', 'oven', 'pot'],
  today = () => new Date().toISOString().slice(0, 10),
  current = () => (view === 'lesson' ? practice! : save.active!.game);
const gearNames: Record<Gear, string> = {
  warming: 'Warming Lamp',
  bell: 'Service Bell',
  sharp: 'Chef’s Knife',
  backup: 'Backup Burner',
};
const gearTips: Record<Gear, string> = {
  warming: 'More time to serve a ready dish before it burns.',
  bell: 'Guests wait longer for their orders.',
  sharp: 'Cooking takes one fewer beat, with a one-beat minimum.',
  backup: 'Allows one cooking start through a blackout each shift.',
};
const familyTips: Record<string, string> = {
  normal: 'Balance cooking across all three stations.',
  service: 'Balance cooking across all three stations.',
  rush: 'New orders arrive quickly. Start jobs in parallel.',
  delicate: 'Ready dishes burn quickly. Serve before starting more.',
  allergy: 'Allergy tickets need a clean station before cooking.',
  blackout: 'Power rotates between stations. Watch available burners.',
  vip: 'Serve VIP tickets before their shorter patience expires.',
};
const recipe = (id: number) => RECIPES.find((r) => r.id === id)!;
function make(id: number, mode: Active['mode'], carry?: Active): Active {
  const day = carry?.day ?? today();
  return {
    game: create(
      id + 1,
      mode === 'daily'
        ? daySeed(day) + id
        : mode === 'endless'
          ? daySeed(day) + (carry?.chain ?? 0) * 7919
          : id + 1,
      mode === 'daily' ? [] : save.equipped,
      mode === 'endless' ? 'endless' : 'career',
    ),
    mode,
    day,
    index: carry?.index ?? 0,
    total: carry?.total ?? 0,
    chain: carry?.chain ?? 0,
    credited: false,
  };
}
function begin(mode: Active['mode'], id = 0) {
  save.active = make(mode === 'daily' ? dailyShifts(today())[0] : id, mode);
  view = 'play';
  paused = false;
  selected = -1;
  persist(save);
  render();
}
function score(g: State) {
  return g.served * 100 + g.lives * 10 + Math.max(0, g.limit - g.turn);
}
function runAction(action: Action) {
  if (paused || current().status !== 'playing') return;
  const before = current(),
    next = act(before, action);
  if (before === next) return;
  if (view === 'lesson') practice = next;
  else {
    save.active!.game = next;
    for (const o of next.orders)
      if (o.state === 'served' && before.orders.find((b) => b.id === o.id)?.state !== 'served')
        save.recipes[o.recipe]++;
    persist(save);
  }
  sound.unlock();
  sound.tone(action.type === 'serve' ? 659.25 : action.type === 'clean' ? 349.23 : 261.63, 0.12);
  render();
}
function claim() {
  const a = save.active!;
  if (a.game.status !== 'won' || a.credited) return;
  a.credited = true;
  const value = score(a.game);
  if (a.mode === 'career') {
    earn(save, a.game.shift - 1, value);
    if (a.game.shift === 48) {
      save.active = undefined;
      view = 'ending';
    } else save.active = make(a.game.shift, 'career');
  } else if (a.mode === 'daily') {
    a.total += value;
    a.index++;
    if (a.index === 3) {
      result = { day: a.day, score: a.total };
      save.daily[a.day] = Math.max(save.daily[a.day] ?? 0, a.total);
      save.active = undefined;
      view = 'daily-result';
    } else save.active = make(dailyShifts(a.day)[a.index], 'daily', a);
  } else {
    a.chain++;
    save.endless = Math.max(save.endless, a.chain);
    save.active = make((a.game.shift + 10) % 48, 'endless', a);
  }
  selected = -1;
  persist(save);
  render();
}
const home = '<button class="back" data-nav="home">CAFÉ HOME</button>';
function render() {
  const playing = view === 'play' || view === 'lesson';
  document.documentElement.dataset.motion = save.settings.reducedMotion ? 'reduced' : 'full';
  if (playing && !paused && current().status === 'playing') sound.resume();
  else sound.stop();
  root.innerHTML = `<main class="shell ${playing ? 'service' : 'lobby'}"><div class="awning" aria-hidden="true"></div>${view === 'home' ? homeScreen() : view === 'play' || view === 'lesson' ? kitchen(current(), view === 'lesson') : view === 'map' ? mapScreen() : view === 'gear' ? gearScreen() : view === 'book' ? bookScreen() : view === 'settings' ? settingsScreen() : view === 'credits' ? creditsScreen() : view === 'daily-result' ? `${home}<p class="eyebrow">${result.day} · THREE SERVICES COMPLETE</p><h1>THANK YOU,<br>CHEF!</h1>${shopArt()}<p>${result.score} points · best ${save.daily[result.day]}.</p><button class="primary" data-a="daily">REPLAY TODAY</button>` : `${home}<p class="eyebrow">48 SHIFTS · A CITY WELL FED</p><h1>HOUSE<br>FAVOURITE.</h1>${shopArt()}<p>Every district served. Refit your kitchen, improve your records, or keep the doors open for Endless Service.</p><button class="primary" data-a="endless">KEEP COOKING</button>`}</main>`;
  bind();
}
function homeScreen() {
  return `<section class="cover"><p class="eyebrow">KITCHEN SCHEDULING</p><h1>SAFFRON<br><i>SHIFT</i></h1>${shopArt()}<p>Run the grill, oven and pot in parallel; serve each ticket before it burns or patience runs out.</p><button class="primary" data-a="new">Start the first shift</button>${save.active ? `<button data-a="continue">CONTINUE ${save.active.mode === 'daily' ? save.active.day : 'SHIFT ' + save.active.game.shift}</button>` : ''}<div class="menu"><button data-nav="map">THE CITY · 48 SHIFTS</button><button data-nav="gear">KITCHEN KIT</button><button data-a="daily">DAILY SPECIAL</button><button data-a="endless">ENDLESS SERVICE</button><button data-nav="book">RECIPE BOOK</button><button data-nav="settings">SETTINGS</button><button data-nav="credits">CREDITS</button></div><small>${save.cleared.length}/48 shifts cleared · best endless streak ${save.endless}</small></section>`;
}
function kitchen(g: State, lesson: boolean) {
  const choices = g.orders.filter((o) => o.state === 'waiting');
  if (!choices.some((o) => o.id === selected)) selected = choices[0]?.id ?? -1;
  const legal = legalActions(g),
    can = (a: Action) => legal.some((x) => JSON.stringify(x) === JSON.stringify(a));
  const active = save.active;
  return `<header><button data-a="pause" aria-label="Pause">Ⅱ</button><div><b>${lesson ? 'FIRST SERVICE' : (SHIFTS[g.shift - 1]?.title ?? 'Endless Service')}</b><small>${lesson ? 'PRACTICE IN A REAL KITCHEN' : active?.mode === 'daily' ? `DAILY ${active.index + 1}/3 · ${active.day}` : active?.mode === 'endless' ? `ENDLESS ${active.chain + 1}` : `SHIFT ${g.shift}/48`} · ${g.family.toUpperCase()}</small></div><button data-nav="home" aria-label="Café home">⌂</button></header><div class="hud"><span>BEAT <b>${g.turn}/${g.limit}</b></span><span>SERVED <b>${g.served}/${g.required}</b></span><span>CHANCES <b>${g.lives}</b></span></div><p class="rule">${lesson ? 'Tap a ticket, cook it, wait until ready, then serve. Every kitchen action spends one beat.' : (familyTips[g.family] ?? 'Cook in parallel. Every kitchen action spends one beat.')}</p><div class="tickets" aria-label="Waiting orders">${choices.map((o) => `<button data-order="${o.id}" class="ticket ${selected === o.id ? 'selected' : ''}" ${paused ? 'disabled' : ''}>${dish(o.recipe, 46)}<b>${recipe(o.recipe).name}</b><small>${o.vip ? 'VIP · ' : ''}${o.allergy ? 'CLEAN · ' : ''}${Math.max(0, o.deadline - g.turn)} BEATS</small></button>`).join('')}${!choices.length ? `<p class="no-ticket">${g.orders.some((o) => o.state === 'upcoming') ? 'Next guest arrives in ' + Math.max(0, Math.min(...g.orders.filter((o) => o.state === 'upcoming').map((o) => o.release)) - g.turn) + ' beats.' : 'All tickets are in the kitchen.'}</p>` : ''}</div><div class="stations">${stations
    .map((station, i) => {
      const job = g.jobs[station],
        o = job ? g.orders.find((x) => x.id === job.order) : undefined;
      const ready = job && g.turn >= job.readyAt;
      const action: Action = job ? { type: 'serve', station } : { type: 'start', order: selected };
      const startAllowed =
        !job &&
        selected >= 0 &&
        recipe(g.orders.find((o) => o.id === selected)!.recipe).station === station;
      return `<article class="station ${ready ? 'ready' : ''}"><div class="machine">${equipmentArt(i)}</div><div class="station-copy"><b>${station.toUpperCase()} ${g.dirty[station] ? '· USED' : '· CLEAN'}</b><span>${o ? recipe(o.recipe).name : 'Pick a ' + station + ' ticket'}</span><small>${job ? (ready ? 'READY · ' + Math.max(0, job.burnAt - g.turn) + ' beats before burning' : 'COOKING · ' + (job.readyAt - g.turn) + ' beats') : isOpen(g, station) ? 'Station available' : 'POWER OFF THIS BEAT'}</small></div><div class="station-buttons"><button data-kitchen="${station}" ${paused || g.status !== 'playing' || (!job && !startAllowed) || !can(action) ? 'disabled' : ''}>${job ? 'SERVE' : 'COOK'}</button><button class="clean" data-clean="${station}" aria-label="Clean ${station}" ${paused || !can({ type: 'clean', station }) ? 'disabled' : ''}>CLEAN</button></div></article>`;
    })
    .join(
      '',
    )}</div><p class="feedback" role="status">${g.log.at(-1) ?? 'Welcome to the lunch shift.'}</p><button class="wait" data-a="wait" ${paused || g.status !== 'playing' ? 'disabled' : ''}>WAIT ONE BEAT <span>Let the kitchen cook</span></button>${lesson && g.served >= 1 ? '<button class="primary graduate" data-a="graduate">READY FOR MY FIRST SHIFT</button>' : ''}${paused || g.status !== 'playing' ? `<section class="overlay" role="dialog"><div><p class="eyebrow">${paused ? 'SERVICE PAUSED' : g.status === 'won' ? 'A FULL HOUSE' : 'SERVICE ENDED'}</p><h2>${paused ? 'Take a breath.' : g.status === 'won' ? 'Compliments to<br>the chef!' : 'A tough lunch.'}</h2><p>${g.served} served · ${g.failed} missed · ${score(g)} points.</p><button class="primary" data-a="${paused ? 'resume' : lesson ? 'graduate' : g.status === 'won' ? 'claim' : 'retry'}">${paused ? 'RESUME' : lesson ? 'START THE CAREER' : g.status === 'won' ? 'CLOSE & CONTINUE' : 'TRY THIS SHIFT AGAIN'}</button><button data-nav="home">CAFÉ HOME</button></div></section>` : ''}`;
}
function mapScreen() {
  return `${home}<p class="eyebrow">SIX DISTRICTS. DIFFERENT LUNCH RUSHES.</p><h2>THE CITY MENU</h2><div class="shift-map">${SHIFTS.map((s, i) => `<button data-shift="${i}" ${i > save.unlocked ? 'disabled' : ''}><b>${i + 1}</b><small>${s.family}</small><span>${save.best[i] ? save.best[i] + ' pts' : '—'}</span></button>`).join('')}</div>`;
}
function gearScreen() {
  return `${home}<p class="eyebrow">TWO COUNTER SLOTS · ${save.equipped.length}/2 FITTED</p><h2>KITCHEN KIT</h2><p>Earn equipment after 8, 16, 24 and 32 unique shifts. A started shift keeps its equipment. Daily uses a standard kitchen.</p>${GEAR.map((g, i) => `<article class="kit"><h3>${gearNames[g]}</h3><p>${gearTips[g]}</p><button data-gear="${g}" ${!save.owned.includes(g) ? 'disabled' : ''}>${save.equipped.includes(g) ? 'PUT AWAY' : save.owned.includes(g) ? 'FIT TO COUNTER' : `CLEAR ${(i + 1) * 8} SHIFTS`}</button></article>`).join('')}`;
}
function bookScreen() {
  return `${home}<p class="eyebrow">EVERY PLATE HAS A STORY</p><h2>THE RECIPE BOOK</h2><p>${save.recipes.reduce((a, b) => a + b, 0)} plates served · ${save.cleared.length} unique shifts · daily best today ${save.daily[today()] ?? '—'}.</p><div class="recipe-book">${RECIPES.map((r) => `<article>${dish(r.id)}<h3>${r.name}</h3><p>${r.station} · ${r.duration} cooking beats</p><small>${save.recipes[r.id]} served</small></article>`).join('')}</div>`;
}
function settingsScreen() {
  return `${home}<p class="eyebrow">MAKE YOURSELF AT HOME</p><h2>HOUSE SETTINGS</h2><div class="settings">${[
    ['music', 'Café music'],
    ['sfx', 'Kitchen sounds'],
    ['reducedMotion', 'Reduced motion'],
  ]
    .map(
      ([key, title]) =>
        `<button data-setting="${key}" aria-pressed="${save.settings[key as keyof typeof save.settings]}">${title} · ${save.settings[key as keyof typeof save.settings] ? 'ON' : 'OFF'}</button>`,
    )
    .join(
      '',
    )}</div><p>The clock advances only when you work or wait. Selecting a ticket or opening a menu takes no time. Backgrounding pauses the kitchen.</p>`;
}
function creditsScreen() {
  return `${home}${shopArt()}<h2>SAFFRON SHIFT</h2><p>Original café, food illustrations, kitchen icons and synthesized café score. Art direction researched Papa’s Freezeria’s bold shop graphics; no reference art, recipes, levels or audio are bundled.</p><p>Small Worlds · Game 28 · No ads, purchases or online requirements after installation.</p>`;
}
function bind() {
  root.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach(
    (b) =>
      (b.onclick = () => {
        view = b.dataset.nav!;
        paused = false;
        persist(save);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-order]').forEach(
    (b) =>
      (b.onclick = () => {
        selected = Number(b.dataset.order);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-kitchen]').forEach(
    (b) =>
      (b.onclick = () => {
        const station = b.dataset.kitchen as Station;
        runAction(
          current().jobs[station] ? { type: 'serve', station } : { type: 'start', order: selected },
        );
      }),
  );
  root
    .querySelectorAll<HTMLButtonElement>('[data-clean]')
    .forEach(
      (b) => (b.onclick = () => runAction({ type: 'clean', station: b.dataset.clean as Station })),
    );
  root.querySelectorAll<HTMLButtonElement>('[data-shift]').forEach(
    (b) =>
      (b.onclick = () => {
        const id = Number(b.dataset.shift);
        if (id <= save.unlocked) begin('career', id);
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-setting]').forEach(
    (b) =>
      (b.onclick = () => {
        const k = b.dataset.setting as keyof typeof save.settings;
        save.settings[k] = !save.settings[k];
        sound.settings = save.settings;
        persist(save);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-gear]').forEach(
    (b) =>
      (b.onclick = () => {
        equip(save, b.dataset.gear as Gear);
        persist(save);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-a]').forEach(
    (b) =>
      (b.onclick = () => {
        sound.unlock();
        switch (b.dataset.a) {
          case 'new':
            practice = create(1, 1, []);
            view = 'lesson';
            selected = -1;
            paused = false;
            break;
          case 'graduate':
            begin('career');
            return;
          case 'continue':
            if (save.active) {
              view = 'play';
              paused = false;
            }
            break;
          case 'daily':
            begin('daily');
            return;
          case 'endless':
            begin('endless');
            return;
          case 'pause':
            paused = true;
            break;
          case 'resume':
            paused = false;
            break;
          case 'wait':
            runAction({ type: 'wait' });
            return;
          case 'claim':
            claim();
            return;
          case 'retry': {
            const a = save.active!;
            if (a.mode === 'endless') begin('endless');
            else {
              save.active = make(a.game.shift - 1, a.mode, a);
              paused = false;
              selected = -1;
              persist(save);
            }
            break;
          }
        }
        render();
      }),
  );
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (view === 'play' || view === 'lesson')) {
    paused = true;
    persist(save);
    render();
  }
});
addEventListener('pagehide', () => {
  persist(save);
  sound.stop();
});
Object.assign(window as unknown as Record<string, unknown>, {
  __saffron: { state: () => structuredClone({ view, paused, selected, practice, save }) },
});
registerPWA();
render();
