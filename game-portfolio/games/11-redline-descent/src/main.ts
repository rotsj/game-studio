import Phaser from 'phaser';
import { currentRoom, draft, fresh, service, step, valid, type Run, type Suit } from './game';
import {
  defaultAudio,
  readStored,
  registerPWA,
  Sound,
  writeStored,
  type AudioSettings,
} from './platform';
import './style.css';
type Save = { version: 1; run: Run | null; best: number; settings: AudioSettings; suit: Suit };
const blank = (): Save => ({
    version: 1,
    run: null,
    best: 0,
    settings: defaultAudio(),
    suit: 'brake',
  }),
  ok = (v: unknown): v is Save =>
    !!v &&
    typeof v === 'object' &&
    (v as Save).version === 1 &&
    ((v as Save).run === null || valid((v as Save).run)) &&
    !!(v as Save).settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof (v as Save).settings[k as keyof AudioSettings] === 'boolean',
    ) &&
    ['brake', 'scout', 'drill'].includes((v as Save).suit) &&
    Number.isInteger((v as Save).best) &&
    (v as Save).best >= 0;
let save = readStored('redline-descent-save', blank, ok),
  screen = 'menu',
  held: -1 | 0 | 1 = 0,
  game: Phaser.Game | undefined;
const app = document.querySelector<HTMLDivElement>('#app')!,
  sound = new Sound(save.settings, [72, 96, 144, 192], 'square'),
  run = () => save.run!,
  store = () => writeStored('redline-descent-save', save);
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
const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
class Shaft extends Phaser.Scene {
  gfx!: Phaser.GameObjects.Graphics;
  update() {
    if (!save.run || screen !== 'play') return;
    this.draw(run());
  }
  create() {
    this.gfx = this.add.graphics().setScale(pixelRatio);
  }
  draw(r: Run) {
    const g = this.gfx,
      room = currentRoom(r),
      variant = room as typeof room & { broken?: number[]; wind?: number },
      broken = variant.broken ?? [],
      wind = variant.wind ?? 0,
      H = 600,
      sy = (y: number) => Math.max(28, Math.min(H - 22, (y / (room.exit + 40)) * H));
    g.clear().fillStyle(0x08080b).fillRect(0, 0, 360, H);
    for (let y = 0; y < H; y += 30) g.lineStyle(1, 0x351018, 0.7).lineBetween(0, y, 360, y);
    room.platforms.forEach((x, i) => {
      if (broken.includes(i)) return;
      const y = sy(34 + i * 34);
      g.fillStyle(0xf6f0dc).fillRect(x * 3.6 - 36, y, 72, 9);
      g.fillStyle(0x8f2630).fillRect(x * 3.6 - 36, y + 9, 72, 4);
    });
    if (wind) {
      g.lineStyle(2, 0x7e2532, 0.7);
      for (let y = 70; y < H - 40; y += 70)
        g.lineBetween(wind > 0 ? 20 : 340, y, wind > 0 ? 82 : 278, y);
    }
    room.hazards.forEach((y) => {
      const q = sy(y);
      g.fillStyle(0xd92538).fillTriangle(144, q, 180, q - 18, 216, q);
    });
    room.enemies.forEach((e) => {
      const x = e.x * 3.6,
        y = sy(e.y),
        boss = e.kind === 'guard';
      g.fillStyle(boss ? 0xd92538 : 0xa83a46).fillCircle(x, y, boss ? 18 : 10);
      g.fillStyle(0xf6f0dc).fillRect(x - 12, y - 25, boss ? 24 : 18, 4);
      g.fillStyle(0xd92538).fillRect(
        x - 12,
        y - 25,
        (boss ? 24 : 18) * Math.min(1, e.hp / (boss ? 16 : 5)),
        4,
      );
    });
    const x = r.x * 3.6,
      y = sy(r.y);
    g.fillStyle(0xf6f0dc).fillCircle(x, y, 12);
    g.fillStyle(0xd92538).fillRect(x - 8, y + 10, 16, 23);
    g.fillStyle(0xf6f0dc).fillCircle(x + 4, y - 3, 3);
    g.lineStyle(3, 0xd92538).lineBetween(20, sy(room.exit), 340, sy(room.exit));
  }
}
function mount() {
  if (game) return;
  game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: 'phaser-shaft',
    width: 360 * pixelRatio,
    height: 600 * pixelRatio,
    banner: false,
    audio: { noAudio: true },
    scene: Shaft,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  });
}
function stop() {
  held = 0;
  sound.stop();
}
function start(mode: 'campaign' | 'daily' | 'endless' = 'campaign') {
  const seed =
    mode === 'daily'
      ? Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
      : mode === 'endless'
        ? Math.floor(Date.now() / 86400000)
        : 83491;
  save.run = fresh(seed, save.suit, mode);
  sound.resume();
  store();
  screen = 'tutorial';
  render();
}
function sync() {
  if (!save.run) return;
  screen =
    run().status === 'draft' ? 'draft' : ['won', 'lost'].includes(run().status) ? 'result' : 'play';
  if (screen !== 'play') stop();
}
function tick() {
  if (screen !== 'play' || save.run?.status !== 'play') return;
  save.run = step(run(), held, false);
  store();
  sync();
  render();
}
function shell(body: string) {
  app.innerHTML = body;
  wire();
}
function render() {
  if (screen === 'play' && save.run?.status !== 'play') sync();
  if (screen !== 'play') {
    if (game) {
      game.destroy(true);
      game = undefined;
    }
    stop();
  }
  if (screen === 'pause') {
    shell(
      '<main class="sheet"><p class="kicker">THE SHAFT IS STILL</p><h2>DRILL PAUSED.</h2><button data-testid="resume">RESUME</button><button data-testid="restart">RESTART</button><button data-action="menu">SURFACE</button></main>',
    );
    return;
  }
  if (screen === 'settings') {
    shell(
      `<main class="sheet"><p class="kicker">FIELD CALIBRATION</p><h2>MAKE THE<br>SHAFT QUIET.</h2>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label>${k === 'music' ? 'LOW FREQUENCY MUSIC' : k === 'sfx' ? 'RECOIL & IMPACTS' : 'REDUCED MOTION'}<input data-testid="${k}" type="checkbox" ${save.settings[k] ? 'checked' : ''}></label>`).join('')}<button data-testid="back">RETURN</button></main>`,
    );
    return;
  }
  if (screen === 'credits') {
    shell(
      '<main class="sheet"><p class="kicker">THE BLACK-BOX ARCHIVE</p><h2>KEEP FALLING.<br>KEEP LEARNING.</h2><p>Redline Descent is an original portrait arcade descent built with Phaser. Downwell informs its black, ivory and crimson visual language.</p><p>Thirty full-height rooms, six guardians, twelve recoil weapons and twenty-four modules. Wind moves you; brittle platforms collapse; vaults reward risky landings. Chamber services spend the ore you earned.</p><p>All graphics, rooms and synthesized audio are original. No ads, purchases or external assets. Saves and daily runs work offline after installation.</p><button data-testid="back">RETURN</button></main>',
    );
    return;
  }
  if (screen === 'play' && app.querySelector('#phaser-shaft') && game) {
    app.querySelector('.readout')!.innerHTML =
      `<b>${run().hp.toFixed(1)} HULL</b><b>${run().ammo} CHARGE</b><b>${run().gems} ORE</b>`;
    app.querySelector('.run header span')!.textContent =
      `SECTOR ${run().room + 1}${run().mode === 'endless' ? '' : '/30'} · ${currentRoom(run()).kind.toUpperCase()}`;
    app.querySelector('[role=status]')!.textContent = run().notes[0];
    return;
  }

  if (screen === 'menu') {
    shell(
      `<main class="cover"><header><b>R//D</b><button data-testid="settings">Settings</button></header><p class="kicker">THE SUBTERRANEAN LEAGUE</p><h1>REDLINE<br><i>DESCENT</i></h1><div class="cover-art"><svg viewBox="0 0 400 265" aria-hidden="true"><path fill="#d92538" d="M0 0H110L78 47 117 79 62 121 100 160 48 213 94 265H0ZM400 0H298L325 56 286 90 336 127 299 166 350 218 311 265H400Z"/><path d="M92 58H165M242 116H320M80 184H160M229 240H325" stroke="#f6f0dc" stroke-width="9"/><path d="M196 0V48M196 134V213M185 144V179M207 145V198" stroke="#d92538" stroke-width="5"/><path fill="#f6f0dc" d="M184 70H211V96H205V121H195V101H184Z"/><path fill="#d92538" d="M188 75H211V85H188Z"/><path fill="#f6f0dc" d="M146 225L160 200 174 225ZM268 53L281 29 294 53Z"/></svg><em>LAND / RELOAD / KEEP FALLING</em></div><p>Steer and shoot your way down the shaft. Land to reload, dodge enemies and reach the next exit.</p><label>SUIT <select id="suit">${(['brake', 'scout', 'drill'] as Suit[]).map((x) => `<option ${x === save.suit ? 'selected' : ''}>${x}</option>`).join('')}</select></label><button class="primary" data-testid="new-game">START DESCENT</button>${save.run ? '<button data-testid="continue">CONTINUE RUN</button>' : ''}<nav><button data-action="daily">DAILY SHAFT</button><button data-testid="endless" data-action="endless">ENDLESS SHAFT</button><button data-testid="credits">How to play & credits</button></nav><small>Deepest sector ${save.best}/30</small></main>`,
    );
    return;
  }
  if (screen === 'tutorial') {
    shell(
      `<main class="sheet"><p class="kicker">DRILL BRIEF</p><h2>LAND TO RELOAD.</h2><p>Steer between metal shelves. Brake/fire spends charge and recoil changes your fall.</p><button data-action="lesson">TEST BRAKE</button><button disabled data-testid="tutorial-start" class="primary">DROP IN</button></main>`,
    );
    return;
  }
  if (screen === 'draft') {
    const r = run();
    const cost = (id: 'repair' | 'hull' | 'tune') =>
      id === 'repair' ? 6 : id === 'hull' ? 10 : 12;
    const serviceCopy = {
      repair: 'PATCH 3 HULL',
      hull: 'FIT +1 MAX HULL',
      tune: 'TUNE +1 SHOT (MAX 3)',
    };
    const description = (x: string) => descriptions[x] ?? x;
    shell(
      `<main class="draft"><p class="kicker">SAFE CHAMBER · ${r.gems} ORE</p><h2>TAKE ONE MUTATION.</h2><div class="services">${(['repair', 'hull', 'tune'] as const).map((x) => `<button data-service="${x}" ${r.serviced || r.gems < cost(x) || (x === 'tune' && (r.tuned ?? 0) >= 3) || (x === 'hull' && r.maxHp >= 30) ? 'disabled' : ''}>${serviceCopy[x]} · ${cost(x)} ORE</button>`).join('')}</div>${r.pending.map((x) => `<button data-draft="${x}">${x.toUpperCase()}<small>${description(x)}</small></button>`).join('')}</main>`,
    );
    return;
  }
  if (screen === 'result') {
    const r = run();
    save.best = Math.max(save.best, r.room + Number(r.status === 'won'));
    store();
    shell(
      `<main class="result"><p class="kicker">${r.status === 'won' ? 'CORE BREACHED' : 'SHAFT CLAIMED'}</p><h2>${r.status === 'won' ? 'REDLINE REACHED.' : 'THE DRILL GOES DARK.'}</h2><p>${r.room + 1}/30 · ${r.gems} ore · ${r.landings} landings</p><button data-testid="restart" class="primary">DROP AGAIN</button><button data-action="menu">SURFACE</button></main>`,
    );
    return;
  }
  shell(
    `<main class="run"><header><b>R//D</b><span>SECTOR ${run().room + 1}/30 · ${run().mode.toUpperCase()}</span><button data-testid="pause">Ⅱ</button></header><div class="readout"><b>${run().hp.toFixed(1)} HULL</b><b>${run().ammo} CHARGE</b><b>${run().gems} ORE</b></div><section data-testid="game-board" class="shaft"><div id="phaser-shaft"></div></section><p role="status">${run().notes[0]}</p><div class="controls"><button data-action="left">◀ PORT</button><button data-action="shoot">BRAKE / FIRE</button><button data-action="right">STARBOARD ▶</button></div></main>`,
  );
  mount();
}
function wire() {
  app.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.action;
      if (b.dataset.testid === 'new-game') start();
      else if (b.dataset.testid === 'continue') {
        sync();
        sound.resume();
        render();
      } else if (b.dataset.testid === 'settings' || b.dataset.testid === 'credits') {
        screen = b.dataset.testid;
        render();
      } else if (b.dataset.testid === 'back' || a === 'menu') {
        screen = 'menu';
        render();
      } else if (a === 'daily') start('daily');
      else if (a === 'endless') start('endless');
      else if (a === 'lesson') {
        app.querySelector<HTMLButtonElement>('[data-testid=tutorial-start]')!.disabled = false;
      } else if (b.dataset.testid === 'tutorial-start') {
        sync();
        sound.resume();
        render();
      } else if (b.dataset.testid === 'pause') {
        screen = 'pause';
        store();
        render();
      } else if (b.dataset.testid === 'resume') {
        screen = 'play';
        sound.resume();
        render();
      } else if (b.dataset.testid === 'restart') {
        start(run().mode);
      } else if (a === 'shoot') {
        if (screen !== 'play') return;
        save.run = step(run(), held, true);
        sync();
        store();
        render();
      } else if (b.dataset.service) {
        save.run = service(run(), b.dataset.service as 'repair' | 'hull' | 'tune');
        store();
        render();
      } else if (b.dataset.draft) {
        save.run = draft(run(), b.dataset.draft as never);
        sync();
        sound.resume();
        store();
        render();
      }
    };
    b.onpointerdown = (e) => {
      if (b.dataset.action === 'left' || b.dataset.action === 'right') {
        held = b.dataset.action === 'left' ? -1 : 1;
        b.setPointerCapture(e.pointerId);
      }
    };
    b.onpointerup = () => {
      held = 0;
    };
    b.onpointercancel = () => {
      held = 0;
    };
  });
  app.querySelectorAll<HTMLInputElement>('input[data-testid]').forEach(
    (i) =>
      (i.onchange = () => {
        save.settings[i.dataset.testid as keyof AudioSettings] = i.checked;
        sound.settings = save.settings;
        store();
      }),
  );
  const suit = app.querySelector<HTMLSelectElement>('#suit');
  if (suit)
    suit.onchange = () => {
      save.suit = suit.value as Suit;
      store();
    };
}
setInterval(tick, 120);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'play') {
    stop();
    screen = 'pause';
    store();
    render();
  }
});
registerPWA();
render();
