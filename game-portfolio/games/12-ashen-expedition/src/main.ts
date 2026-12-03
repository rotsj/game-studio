import './style.css';
import {
  Sound,
  defaultAudio,
  readStored,
  registerPWA,
  writeStored,
  type AudioSettings,
} from './platform';
import {
  ITEM_DEFS,
  TALENT_EFFECTS,
  chooseTalent,
  classInfo,
  descend,
  move,
  newRun,
  planAction,
  validRun,
  type ClassId,
  type Run,
  useItem,
} from './rules';
import { paintDungeon, entranceArt } from './dungeon-view';
type Save = {
  version: 2;
  run?: Run;
  settings: AudioSettings;
  seen: boolean;
  recorded: boolean;
  wins: number;
  deaths: number;
  best: number;
  classes: string[];
};
const key = 'ashen-expedition-save';
const valid = (v: unknown): v is Save => {
  const s = v as Save;
  return (
    !!s &&
    s.version === 2 &&
    (!s.run || validRun(s.run)) &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    ) &&
    typeof s.seen === 'boolean' &&
    typeof s.recorded === 'boolean' &&
    ['wins', 'deaths', 'best'].every(
      (k) => Number.isInteger(s[k as keyof Save]) && Number(s[k as keyof Save]) >= 0,
    ) &&
    Array.isArray(s.classes) &&
    s.classes.every((x) => ['vanguard', 'cinder', 'warden', 'seeker'].includes(x))
  );
};
const fresh = (): Save => ({
  version: 2,
  settings: defaultAudio(),
  seen: false,
  recorded: false,
  wins: 0,
  deaths: 0,
  best: 1,
  classes: [],
});
let save = readStored(key, fresh, valid);
const sound = new Sound(save.settings, [130.81, 155.56, 196, 233.08], 'triangle'),
  app = document.getElementById('app')!;
let screen = 'menu',
  back = 'menu',
  lesson = false,
  seedText = '',
  oath: 'standard' | 'famine' | 'blackout' = 'standard';
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const button = (text: string, action: string, more = '') =>
  `<button data-action="${action}" ${more}>${text}</button>`;
const persist = () => writeStored(key, save);
function go(to: string) {
  screen = to;
  if (to === 'game') sound.resume();
  else sound.stop();
  render();
  window.scrollTo(0, 0);
}
function changed() {
  const r = save.run!;
  save.best = Math.max(save.best, r.floor);
  if (r.status !== 'active' && !save.recorded) {
    save.recorded = true;
    if (r.status === 'won') {
      save.wins++;
      if (!save.classes.includes(r.player.classId)) save.classes.push(r.player.classId);
    } else save.deaths++;
  }
  persist();
  sound.unlock();
  sound.tone(r.status === 'lost' ? 85 : 180, 0.07);
  render();
}
function begin(id: ClassId, daily = false) {
  const seed = daily
    ? Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
    : seedText
      ? Number(seedText) >>> 0
      : Math.floor(Math.random() * 999999);
  save.run = newRun(id, seed);
  save.run.oath = daily ? 'standard' : oath;
  save.run.mode = daily ? 'daily' : 'campaign';
  save.recorded = false;
  persist();
  sound.unlock();
  go(save.seen ? 'game' : 'help');
}
function render() {
  const r = save.run;
  app.innerHTML = `<main class="${save.settings.reducedMotion ? 'quiet' : ''}">${
    screen === 'menu'
      ? `<section class="menu"><p class="eyebrow">A LANTERN AGAINST A BURIED SUN</p><h1>Ashen<br><em>Expedition</em></h1><div class="entrance-art">${entranceArt}</div><p class="tagline">Explore the dungeon one turn at a time. Fight monsters, collect supplies and keep enough food and light to survive.</p>${button('Start a dungeon run ↗', 'new', 'data-testid="new-game" class="primary"')}${r ? button(`Continue · floor ${r.floor}`, 'continue', 'data-testid="continue"') : ''}<div class="duo">${button('Daily expedition', 'daily')}${button('Field journal', 'journal')}</div><div class="duo">${button('Settings', 'settings', 'data-testid="settings"')}${button('Credits', 'credits', 'data-testid="credits"')}</div><p class="fine">25 floors · 5 realms · 4 ways into darkness</p></section>`
      : screen === 'classes'
        ? `<section class="panel"><p class="eyebrow">CHOOSE A WAYFARER</p><h2>Four ways<br>into darkness.</h2><div class="class-grid">${(
            ['vanguard', 'cinder', 'warden', 'seeker'] as ClassId[]
          )
            .map((id) => {
              const c = classInfo(id);
              return `<button data-class="${id}" class="class-card"><strong>${c.name}</strong><span>${c.perk}</span><small>${c.hp} vitality · ${c.weapon} base edge</small></button>`;
            })
            .join(
              '',
            )}</div><label class="setup">Expedition oath<select data-oath><option value="standard" ${oath === 'standard' ? 'selected' : ''}>Standard supplies</option><option value="famine" ${oath === 'famine' ? 'selected' : ''}>Famine · double hunger drain</option><option value="blackout" ${oath === 'blackout' ? 'selected' : ''}>Blackout · extra lantern drain</option></select></label><label class="setup">Replay seed (optional)<input data-testid="seed" data-seed inputmode="numeric" value="${seedText}" placeholder="Fresh expedition"></label>${button('Back', 'menu', 'data-testid="back"')}</section>`
        : screen === 'help'
          ? `<section class="panel"><p class="eyebrow">FIRST LANTERN</p><h2>Every step<br>gets an answer.</h2><p>Tap a direction to move or strike an adjacent creature. Only your actions advance time. Red marked tiles show a ranged enemy’s next shot; step away before it fires.</p><div class="practice"><span>◉</span><span class="${lesson ? 'safe' : 'marked'}">${lesson ? '·' : '✦'}</span><span class="${lesson ? 'hero' : ''}">${lesson ? '✦' : '·'}</span></div>${button(lesson ? 'The shot missed. Keep moving.' : 'Practice: sidestep the marked tile', 'lesson', 'data-action="lesson"')}<p>Equip a blade, mail and relic in your satchel. Supplies are finite. Return to the ⇧ stair; each descent offers 12 recovery, 24 hunger and 24 light. A guardian bars every fifth stair.</p><p>Choose a talent after each two floors. Unchosen points remain yours. Lamps, shrines, shops and optional treasure make route planning matter.</p>${button('Light the lantern', 'start', 'data-testid="tutorial-start" class="primary" ' + (lesson ? '' : 'disabled'))}</section>`
          : screen === 'game' && r
            ? game(r)
            : screen === 'bag' && r
              ? `<section class="panel"><p class="eyebrow">SIX PLACES IN A WORN SATCHEL</p><h2>Prepare your edge.</h2><div class="equipped">${(['blade', 'mail', 'relic'] as const).map((k) => `<p><b>${k}</b><span>${esc(r.player.gear[k] ?? 'Empty')}</span></p>`).join('')}</div><p>Gear replaces the same slot. Replaced equipment returns to your bag when there is room. Changing gear does not increase permanent base stats.</p><div class="items">${
                  r.player.inventory
                    .map((name, i) => {
                      const d = ITEM_DEFS.find((x) => x.name === name)!;
                      return `<button data-item="${i}"><strong>${esc(name)}</strong><small>${esc(d.description)}</small><b>${d.kind === 'draught' ? 'Drink' : 'Equip'}</b></button>`;
                    })
                    .join('') || '<p>The satchel is empty.</p>'
                }</div><h3>Talents · ${r.player.talentPoints} unspent</h3><div class="talents">${TALENT_EFFECTS.map((t) => `<button data-talent="${t.index}" ${r.talents.includes(t.index) || r.player.talentPoints === 0 ? 'disabled' : ''}><strong>${r.talents.includes(t.index) ? '✓ ' : ''}${t.name}</strong><small>${t.description}</small></button>`).join('')}</div>${button('Return to the room', 'game', 'data-testid="back" class="primary"')}</section>`
              : screen === 'pause'
                ? `<section class="panel"><p class="eyebrow">THE LANTERN WAITS</p><h2>Make camp.</h2><p>Nothing moves while the expedition is paused.</p>${button('Return to the room', 'resume', 'data-testid="resume" class="primary"')}${button('New expedition', 'new', 'data-testid="restart"')}${button('Settings', 'settings', 'data-testid="settings"')}${button('Leave at this camp', 'menu')}</section>`
                : screen === 'settings'
                  ? `<section class="panel"><p class="eyebrow">FIELD SETTINGS</p><h2>Keep your senses.</h2>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label class="toggle">${k === 'music' ? 'Low lantern music' : k === 'sfx' ? 'Stone and steel sounds' : 'Reduced motion'}<input data-setting="${k}" data-testid="${k}" type="checkbox" ${save.settings[k] ? 'checked' : ''}></label>`).join('')}${button('Back', 'back', 'data-testid="back"')}</section>`
                  : screen === 'journal'
                    ? `<section class="panel"><p class="eyebrow">FIELD JOURNAL</p><h2>Light left behind.</h2><p>${save.wins} suns recovered · ${save.deaths} lost expeditions · deepest floor ${save.best}</p><p>Completed ways: ${save.classes.join(', ') || 'None yet'}</p><h3>Five realms</h3><p>Mossvault: living briars. Cinder Warren: ash and telegraphed fire. Glass Crypt: reflective foes and splitting swarms. Tide Archive: water drains the lantern. Sunken Crown: locked vaults, commanders and revenants.</p><h3>48 discoveries</h3>${ITEM_DEFS.map((d) => `<details><summary>${esc(d.name)}</summary><p>${esc(d.description)}</p></details>`).join('')}${button('Back', 'menu', 'data-testid="back"')}</section>`
                    : `<section class="panel"><p class="eyebrow">ORIGINAL EXPEDITION</p><h2>Ashen Expedition</h2><p>A turn-based Canvas dungeon journey with original room generation, gear combinations and pixel geometry.</p><p>Shattered Pixel Dungeon’s moss, stone, ember and parchment palette informed the art direction. No game art, maps or text is included. All sound is synthesized locally. No advertisements or purchases.</p>${button('Back', 'menu', 'data-testid="back"')}</section>`
  }</main>`;
  wire();
  if (screen === 'game' && r && r.status === 'active') {
    const canvas = app.querySelector<HTMLCanvasElement>('canvas');
    if (canvas) paintDungeon(canvas, r);
  }
}
function game(r: Run) {
  const header = `<header><div><span class="eyebrow">${r.biome}</span><strong>FLOOR ${r.floor} / 25</strong></div>${button('Ⅱ', 'pause', 'data-testid="pause" aria-label="Pause"')}</header>`;
  if (r.status !== 'active')
    return `${header}<section class="panel result" data-testid="result"><p class="eyebrow">${r.status === 'won' ? 'THE BURIED SUN RISES' : 'THE LANTERN GOES DARK'}</p><h2>${r.status === 'won' ? 'You carried<br>the dawn.' : 'Another light<br>will follow.'}</h2><p>${r.floor} floors reached · ${r.turns} actions · ${r.identified.length} discoveries · ${r.talents.length} chosen talents</p><p>${esc(r.log[0])}</p>${button('Begin another expedition', 'new', 'data-testid="restart" class="primary"')}${button('Field journal', 'journal')}${button('Back to the surface', 'menu')}</section>`;
  const threat =
    r.enemies.find((e) => e.aim) ??
    r.enemies.filter((e) => Math.abs(e.x - r.player.x) + Math.abs(e.y - r.player.y) <= 4)[0];
  return `${header}<div class="status"><span>♥ <b>${r.player.hp}</b>/${r.player.maxHp}</span><span>Food <b>${r.player.hunger}</b></span><span>Light <b>${r.player.light}</b></span></div><canvas class="dungeon" data-testid="game-board" aria-label="${r.biome} dungeon, explorer at ${r.player.x},${r.player.y}"></canvas><div class="intent"><strong>${threat ? esc(threat.name) + ': ' + esc(threat.intent) : 'Only your footsteps answer.'}</strong><span>${r.bossDefeated ? 'Find the marked stair to descend.' : 'Defeat the realm guardian to open the stair.'}</span></div><div class="controls"><button data-dir="up" aria-label="Move up">↑</button><button data-dir="left" aria-label="Move left">←</button>${button('·', 'wait', 'aria-label="Wait a turn"')}<button data-dir="right" aria-label="Move right">→</button><button data-dir="down" aria-label="Move down">↓</button></div><div class="duo">${button(`Satchel ${r.player.inventory.length}/6${r.player.talentPoints ? ' · ' + r.player.talentPoints + ' talent' : ''}`, 'bag', 'data-testid="satchel"')}${button('Descend ⇧', 'descend', 'class="stair-button"')}</div><p class="dispatch" role="status">${esc(r.log[0])}</p><details class="field-log"><summary>Field log &amp; active effects</summary><p>${
    Object.entries(r.player.effects)
      .filter(([, n]) => n > 0)
      .map(([k, n]) => `${k}: ${n}`)
      .join(' · ') || 'No active effects'
  } · ${r.player.coins} embers</p><ol>${r.log.map((l) => `<li>${esc(l)}</li>`).join('')}</ol><p>Oath: ${r.oath ?? 'standard'} · seed ${r.seed} · level ${r.player.level}</p></details>`;
}
function wire() {
  app.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(
    (b) =>
      (b.onclick = () => {
        const a = b.dataset.action!;
        if (a === 'new') go('classes');
        else if (a === 'daily') begin('seeker', true);
        else if (a === 'continue' || a === 'resume' || a === 'game') go('game');
        else if (a === 'settings') {
          back = screen;
          go('settings');
        } else if (a === 'back') go(back);
        else if (a === 'lesson') {
          lesson = true;
          sound.unlock();
          sound.tone(220);
          render();
        } else if (a === 'start') {
          save.seen = true;
          persist();
          go('game');
        } else if (a === 'descend' && save.run) {
          save.run = descend(save.run);
          changed();
        } else if (a === 'wait' && save.run) {
          move(save.run, 0, 0);
          changed();
        } else go(a);
      }),
  );
  app
    .querySelectorAll<HTMLButtonElement>('[data-class]')
    .forEach((b) => (b.onclick = () => begin(b.dataset.class as ClassId)));
  app.querySelectorAll<HTMLButtonElement>('[data-dir]').forEach(
    (b) =>
      (b.onclick = () => {
        const d = b.dataset.dir!,
          v = d === 'up' ? [0, -1] : d === 'down' ? [0, 1] : d === 'left' ? [-1, 0] : [1, 0];
        move(save.run!, v[0], v[1]);
        changed();
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-item]').forEach(
    (b) =>
      (b.onclick = () => {
        useItem(save.run!, Number(b.dataset.item));
        changed();
      }),
  );
  app.querySelectorAll<HTMLButtonElement>('[data-talent]').forEach(
    (b) =>
      (b.onclick = () => {
        chooseTalent(save.run!, Number(b.dataset.talent));
        changed();
      }),
  );
  app.querySelectorAll<HTMLInputElement>('[data-setting]').forEach(
    (el) =>
      (el.onchange = () => {
        save.settings[el.dataset.setting as keyof AudioSettings] = el.checked;
        sound.settings = save.settings;
        persist();
        sound.unlock();
        sound.tone(220);
      }),
  );
  const seed = app.querySelector<HTMLInputElement>('[data-seed]');
  if (seed) seed.oninput = () => (seedText = seed.value.replace(/[^0-9]/g, '').slice(0, 10));
  const o = app.querySelector<HTMLSelectElement>('[data-oath]');
  if (o) o.onchange = () => (oath = o.value as typeof oath);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'game') {
    persist();
    go('pause');
  }
});
document.addEventListener('keydown', (e) => {
  const d: Record<string, number[]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };
  if (screen === 'game' && save.run && d[e.key]) {
    e.preventDefault();
    move(save.run, d[e.key][0], d[e.key][1]);
    changed();
  }
});
addEventListener('resize', () => {
  if (screen === 'game' && save.run?.status === 'active')
    paintDungeon(app.querySelector('canvas')!, save.run);
});
Object.assign(window, {
  __ashen: {
    plan: () => save.run && planAction(save.run),
    state: () => save.run && structuredClone(save.run),
  },
});
registerPWA();
render();
