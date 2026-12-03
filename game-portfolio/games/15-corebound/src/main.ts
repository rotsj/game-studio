import './style.css';
import { PLANETS, TOOLS, type ToolId } from './content';
import {
  aim,
  buyTool,
  createGame,
  launch,
  nextSector,
  rebuild,
  recall,
  selectTool,
  step,
  upgrade,
  validGame,
  type GameState,
} from './game';
import { defaultAudio, readStored, registerPWA, Sound, writeStored } from './platform';

type Save = {
  version: 1;
  game: GameState;
  screen: string;
  settings: ReturnType<typeof defaultAudio>;
  seen?: boolean;
};
const key = 'corebound-save-v1',
  app = document.querySelector<HTMLDivElement>('#app')!;
let settings = defaultAudio(),
  sound = new Sound(settings),
  game: GameState | undefined,
  screen = 'menu',
  raf = 0,
  drag: { x: number; y: number } | undefined;
let seen = false,
  practiced = false;
const store = () => game && writeStored(key, { version: 1, game, screen, settings, seen });
const saved = () =>
  readStored<Save>(
    key,
    () => ({ version: 1, game: createGame(), screen: 'menu', settings, seen: false }),
    (v): v is Save =>
      !!v &&
      typeof v === 'object' &&
      (v as Save).version === 1 &&
      validGame((v as Save).game) &&
      !!(v as Save).settings &&
      ['music', 'sfx', 'reducedMotion'].every(
        (k) => typeof (v as Save).settings[k as keyof typeof settings] === 'boolean',
      ),
  );
(window as unknown as { __coreboundState?: () => GameState | undefined }).__coreboundState = () =>
  game;
function button(id: string, label: string, action: string, extra = '') {
  return `<button data-testid="${id}" data-action="${action}" ${extra}>${label}</button>`;
}
function render() {
  cancelAnimationFrame(raf);
  drag = undefined;
  if (screen !== 'game') sound.stop();
  if (screen === 'tutorial') {
    app.innerHTML = panel(
      'FIND THE ANGLE',
      'Drag from the round launch cradle toward the rocks, then release. Walls ricochet; removing a support drops its shelf. Pink cores finish a sector, but rushing straight at armor can waste every volley.',
      `<svg class=practice viewBox="0 0 300 200"><path d="M20 15V190H280V15" fill="none" stroke="#a476e8" stroke-width="8"/><rect x="185" y="28" width="65" height="35" rx="10" fill="#f4b64b"/><path d="${practiced ? 'M150 175L25 100 200 45' : 'M150 175L150 90'}" fill="none" stroke="#ff54a6" stroke-width="4" stroke-dasharray="6 6"/><circle cx="150" cy="175" r="13" fill="#fff"/></svg>${button('practice', 'TRY A BANK SHOT', 'practice', 'data-try="angle"')}${button('tutorial-start', 'ENTER THE SHAFT', 'tutorial', practiced ? '' : 'disabled')}`,
    );
    return;
  }
  const has = !!game;
  if (screen === 'game' && game) {
    app.innerHTML = `<main class="game"><header><span class="brand">COREBOUND</span><span>◈ ${game.crystals} · VOLLEY ${game.volley}/${game.volleyMax}</span>${button('pause', 'Ⅱ', 'pause')}</header><canvas data-testid="game-board" aria-label="Excavation shaft: drag from the launch cradle and release to fire" width="${420 * Math.min(3, window.devicePixelRatio || 1)}" height="${700 * Math.min(3, window.devicePixelRatio || 1)}"></canvas><footer><b>${game.spec.title}</b><span>${game.tool.toUpperCase()} · ${game.status === 'aim' ? 'DRAG FROM CRADLE' : game.status.toUpperCase()}</span>${game.tool === 'tether' && game.status === 'flight' ? button('recall', 'RECALL', 'recall') : ''}</footer></main>`;
    draw();
    return;
  }
  if (screen === 'pause') {
    sound.stop();
    app.innerHTML = panel(
      'PAUSED',
      'Physics sleeps while the shaft is sealed.',
      `${button('resume', 'RESUME', 'resume')}${button('restart', 'RESTART SECTOR', 'restart')}${button('home', 'QUIT TO MENU', 'home')}`,
    );
    return;
  }
  if (screen === 'win' && game) {
    sound.stop();
    app.innerHTML = panel(
      'CORE OPEN',
      `Sector ${game.sector + 1} complete. You recovered <b>${game.crystals} crystals</b>; your rig bank now holds <b>${game.bank}</b>.`,
      `${button('next-sector', game.mode !== 'campaign' || game.sector < 63 ? 'NEXT SECTOR' : 'CAMPAIGN COMPLETE', 'next')}${button('rig-bay', 'RIG BAY', 'shop')}${button('map', 'PLANET MAP', 'map')}${button('home', 'RETURN TO MENU', 'home')}`,
    );
    return;
  }
  if (screen === 'loss' && game) {
    sound.stop();
    app.innerHTML = panel(
      'PRESSURE CLOSED',
      'The core held. Change the ricochet route or prepare your rig; no crystals were banked.',
      `${button('retry', 'TRY THIS SECTOR AGAIN', 'retry')}${button('rig-bay', 'RIG BAY', 'shop')}${button('map', 'PLANET MAP', 'map')}${button('home', 'RETURN TO MENU', 'home')}`,
    );
    return;
  }
  if (screen === 'settings') {
    app.innerHTML = panel(
      'SIGNAL CABINET',
      'Audio and motion are independent controls.',
      `<label>Music <input data-testid="music" type="checkbox" ${settings.music ? 'checked' : ''}></label><label>Impact sound <input data-testid="sfx" type="checkbox" ${settings.sfx ? 'checked' : ''}></label><label>Reduced motion <input data-testid="motion" type="checkbox" ${settings.reducedMotion ? 'checked' : ''}></label>${button('back', 'BACK', 'back')}`,
    );
    return;
  }
  if (screen === 'credits') {
    app.innerHTML = panel(
      'CREDITS',
      'Corebound · original excavation game<br>Physics: Matter.js · Art direction: charcoal strata / amber mineral / magenta crystal.',
      button('back', 'BACK', 'back'),
    );
    return;
  }
  if (screen === 'shop' && game) {
    const rows = TOOLS.map((t) => {
      const owned = game!.owned.includes(t.id),
        available = game!.unlocked >= t.unlock,
        cost = 8 + 7 * game!.upgrades[t.id];
      const primary = owned
        ? button(
            `equip-${t.id}`,
            game!.tool === t.id ? 'EQUIPPED' : 'EQUIP',
            'tool',
            `data-tool="${t.id}"`,
          )
        : button(
            `buy-${t.id}`,
            available ? `BUY ${t.cost} ◈` : `UNLOCKS AT ${t.unlock + 1}`,
            'buy',
            `data-tool="${t.id}" ${available ? '' : 'disabled'}`,
          );
      const up =
        owned && game!.upgrades[t.id] < 3
          ? button(
              `upgrade-${t.id}`,
              `UPGRADE ${cost} ◈`,
              'upgrade',
              `data-tool="${t.id}" ${game!.bank >= cost ? '' : 'disabled'}`,
            )
          : '';
      return `<article class="tool"><b>${t.name} · ${game!.upgrades[t.id]}/3</b><small>${t.description}</small>${primary}${up}</article>`;
    }).join('');
    app.innerHTML = panel(
      'RIG BAY',
      `Banked crystals: <b data-testid="bank">${game!.bank}</b><br>Select one active tool. Purchases and ranks persist across sectors and modes.`,
      rows + button('back', 'BACK', 'back'),
    );
    return;
  }
  if (screen === 'map' && game) {
    app.innerHTML = panel(
      'PLANETARY STRATA',
      `${game.bestShots.filter(Boolean).length}/64 cores opened. Choose an unlocked sector; your best volley count stays in the atlas.`,
      PLANETS.map(
        (p, i) =>
          `<section><h2>${p.name}</h2><p>${p.rule}</p>${Array.from({ length: 8 }, (_, n) => button(`sector-${i * 8 + n}`, `${n + 1}`, `sector`, i * 8 + n > game!.unlocked ? 'disabled' : '')).join('')}</section>`,
      ).join('') + button('back', 'BACK', 'back'),
    );
    return;
  }
  const continueButton = has ? button('continue', 'CONTINUE DESCENT', 'continue') : '';
  app.innerHTML = `<main class="menu"><svg class="orb" viewBox="0 0 320 190" aria-hidden="true"><ellipse cx="160" cy="95" rx="140" ry="38" fill="none" stroke="#a476e8" stroke-width="9" transform="rotate(-22 160 95)"/><circle cx="160" cy="95" r="70" fill="#f4b64b"/><path d="M109 49L200 145M92 91L175 162M144 28L224 111" stroke="#df873b" stroke-width="16"/><circle cx="166" cy="86" r="24" fill="#ff54a6"/><circle cx="260" cy="56" r="15" fill="#f9f1e8"/><path d="M254 52V57M265 52V57" stroke="#291a35" stroke-width="3"/></svg><p class="kicker">DEEP SPACE EXCAVATION</p><h1>CORE<br>BOUND</h1><p>Drag from the launch point to aim bouncing balls at the rock. Break a path to the buried core before you run out of shots.</p>${button('new-game', 'Start digging', 'new')}${continueButton}${button('daily', 'DAILY SHAFT', 'daily')}${button('endless', 'ENDLESS SHAFT', 'endless')}${button('map', 'PLANET MAP', 'map')}${button('settings', 'SETTINGS', 'settings')}${button('credits', 'CREDITS', 'credits')}</main>`;
}
function panel(title: string, text: string, buttons: string) {
  return `<main class="panel"><p class="kicker">COREBOUND</p><h1>${title}</h1><p>${text}</p><div class="actions">${buttons}</div></main>`;
}
function draw() {
  if (!game || screen !== 'game') return;
  const c = document.querySelector('canvas')!,
    x = c.getContext('2d')!;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const planet = PLANETS[Math.floor(game.sector / 8) % 8];
  x.fillStyle = '#171521';
  x.fillRect(0, 0, 420, 700);
  x.fillStyle = planet.color + '16';
  for (let y = 12; y < 620; y += 65) {
    x.beginPath();
    x.moveTo(0, y);
    x.bezierCurveTo(130, y + 38, 260, y - 30, 420, y + 10);
    x.lineTo(420, y + 30);
    x.bezierCurveTo(260, y - 10, 130, y + 58, 0, y + 20);
    x.closePath();
    x.fill();
  }
  x.fillStyle = '#282135';
  x.fillRect(0, 0, 10, 700);
  x.fillRect(410, 0, 10, 700);
  for (const b of game.blocks.filter((b) => b.alive)) {
    const colors: Record<string, string> = {
      ore: planet.color,
      armor: '#b6a6c8',
      anchor: '#8e6bb2',
      glass: '#ecddff',
      volatile: '#ff7d3f',
      gravity: '#8361c2',
      splitter: '#d4ef79',
    };
    x.fillStyle = '#09071188';
    x.beginPath();
    x.roundRect(b.x - 18, b.y - 14, 36, 35, 8);
    x.fill();
    x.fillStyle = b.core ? '#ff54a6' : colors[b.kind];
    x.beginPath();
    x.roundRect(b.x - 18, b.y - 18, 36, 34, b.kind === 'anchor' ? 2 : 8);
    x.fill();
    x.strokeStyle = '#ffffff55';
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(b.x - 10, b.y - 14);
    x.lineTo(b.x + 10, b.y - 14);
    x.stroke();
    x.fillStyle = '#211529';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = 'bold 16px ui-rounded,system-ui';
    x.fillText(b.core ? '◆' : String(Math.ceil(b.hp)), b.x, b.y);
    if (b.kind === 'armor') {
      x.strokeStyle = '#51415f';
      x.lineWidth = 2;
      x.strokeRect(b.x - 14, b.y - 14, 28, 26);
    }
    if (b.kind === 'anchor') {
      x.fillStyle = '#e9d8ff';
      for (const dx of [-13, 13]) {
        x.beginPath();
        x.arc(b.x + dx, b.y - 12, 2, 0, 7);
        x.fill();
      }
    }
    if (b.kind === 'glass') {
      x.strokeStyle = '#a88cb7';
      x.beginPath();
      x.moveTo(b.x - 15, b.y + 12);
      x.lineTo(b.x - 3, b.y - 12);
      x.stroke();
    }
    if (b.kind === 'gravity') {
      x.strokeStyle = '#d8b7ff88';
      x.lineWidth = 1;
      x.beginPath();
      x.arc(b.x, b.y, 24, 0, 7);
      x.stroke();
    }
  }
  for (const b of game.balls.filter((b) => b.alive)) {
    x.fillStyle = '#fff6e7';
    x.beginPath();
    x.arc(b.x, b.y, b.radius, 0, 7);
    x.fill();
    x.fillStyle = '#2a1835';
    for (const dx of [-2, 2]) {
      x.beginPath();
      x.arc(b.x + dx, b.y - 1, 1, 0, 7);
      x.fill();
    }
  }
  x.fillStyle = '#3b2a4a';
  x.beginPath();
  x.ellipse(210, 657, 28, 9, 0, 0, 7);
  x.fill();
  x.fillStyle = '#f8eee5';
  x.beginPath();
  x.arc(210, 648, 12, 0, 7);
  x.fill();
  x.fillStyle = '#2b1b32';
  x.fillRect(204, 644, 3, 4);
  x.fillRect(213, 644, 3, 4);
  x.textAlign = 'center';
  x.fillStyle = '#c8b6d4';
  x.font = '11px ui-monospace,monospace';
  x.fillText(
    game.status === 'aim' ? 'DRAG FROM HERE · RELEASE TO FIRE' : 'FOLLOW THE BOUNCE',
    210,
    684,
  );
  if (drag && game.status === 'aim') {
    const a = aim(game, drag.x, drag.y);
    x.strokeStyle = '#f8d56f';
    x.lineWidth = 2;
    x.setLineDash([5, 7]);
    x.beginPath();
    x.moveTo(210, 648);
    x.lineTo(a.preview.x, a.preview.y);
    x.stroke();
    x.setLineDash([]);
  }
  if (game.status === 'flight') {
    step(game, 1);
    if (game.ticks % 30 === 0 || game.status !== 'flight') store();
    raf = requestAnimationFrame(draw);
  }
  if (game.status === 'won' || game.status === 'lost') {
    sound.tone(game.status === 'won' ? 660 : 120);
    screen = game.status === 'won' ? 'win' : 'loss';
    render();
  }
}
function inheritProgress(fresh: GameState) {
  const prior = game;
  if (prior) {
    fresh.unlocked = prior.unlocked;
    fresh.bestShots = [...prior.bestShots];
    fresh.bank = prior.bank;
    fresh.owned = [...prior.owned];
    fresh.upgrades = { ...prior.upgrades };
    fresh.tool = prior.owned.includes(prior.tool) ? prior.tool : 'drill';
  }
  return fresh;
}
function start(mode: 'campaign' | 'daily' | 'endless' = 'campaign', sector = 0) {
  game = inheritProgress(
    createGame(
      mode === 'daily' ? Number(new Date().toISOString().slice(0, 10).replaceAll('-', '')) : 101,
      mode,
      sector,
    ),
  );
  screen = seen ? 'game' : 'tutorial';
  sound.unlock();
  sound.start();
  store();
  render();
}
app.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a === 'practice') {
    practiced = true;
    render();
  } else if (a === 'tutorial') {
    seen = true;
    screen = 'game';
    store();
    sound.resume();
    render();
  } else if (a === 'new') start();
  else if (a === 'daily') start('daily');
  else if (a === 'endless') start('endless');
  else if (a === 'continue') {
    const s = saved();
    game = s.game;
    settings = s.settings;
    seen = s.seen ?? true;
    sound.settings = settings;
    rebuild(game);
    screen = 'game';
    sound.resume();
    render();
  } else if (a === 'pause') {
    screen = 'pause';
    store();
    render();
  } else if (a === 'resume') {
    screen = 'game';
    sound.resume();
    render();
  } else if (a === 'restart' || a === 'retry') start(game?.mode ?? 'campaign', game?.sector ?? 0);
  else if (a === 'next' && game) {
    if (nextSector(game)) {
      screen = 'game';
      sound.unlock();
      sound.start();
      store();
      render();
    } else {
      screen = 'menu';
      store();
      render();
    }
  } else if (a === 'home' || a === 'back') {
    sound.stop();
    screen = 'menu';
    store();
    render();
  } else if (a === 'map') {
    game ??= createGame();
    screen = 'map';
    render();
  } else if (a === 'settings' || a === 'credits' || a === 'shop') {
    screen = a;
    render();
  } else if (a === 'sector') {
    const sector = Number(el.dataset.testid?.replace('sector-', ''));
    if (Number.isInteger(sector) && game && sector <= game.unlocked) start('campaign', sector);
  } else if (a === 'recall' && game) {
    recall(game);
    store();
    render();
  } else if (a === 'buy' && game) {
    if (buyTool(game, el.dataset.tool as ToolId)) store();
    render();
  } else if (a === 'tool' && game) {
    selectTool(game, el.dataset.tool as ToolId);
    store();
    render();
  } else if (a === 'upgrade' && game) {
    upgrade(game, el.dataset.tool as ToolId);
    store();
    render();
  }
});
app.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.dataset.testid === 'music') settings.music = t.checked;
  if (t.dataset.testid === 'sfx') settings.sfx = t.checked;
  if (t.dataset.testid === 'motion') settings.reducedMotion = t.checked;
  sound.settings = settings;
  writeStored(key, { version: 1, game: game ?? createGame(), screen, settings, seen });
});
app.addEventListener('pointerdown', (e) => {
  if (!game || screen !== 'game' || game.status !== 'aim') return;
  const canvas = (e.target as HTMLElement).closest('canvas');
  const r = canvas?.getBoundingClientRect();
  if (!r || !canvas) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { x: ((e.clientX - r.left) * 420) / r.width, y: ((e.clientY - r.top) * 700) / r.height };
  draw();
});
app.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const r = document.querySelector('canvas')?.getBoundingClientRect();
  if (r) {
    drag = { x: ((e.clientX - r.left) * 420) / r.width, y: ((e.clientY - r.top) * 700) / r.height };
    draw();
  }
});
const release = () => {
  if (game && drag) {
    const a = aim(game, drag.x, drag.y);
    if (a.power > 7) launch(game, a.angle, a.power);
    drag = undefined;
    draw();
  }
};
app.addEventListener('pointerup', release);
app.addEventListener('pointercancel', () => {
  drag = undefined;
  draw();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'game') {
    screen = 'pause';
    store();
    render();
  }
});
const boot = saved();
game = boot.game;
settings = boot.settings;
seen = boot.seen ?? false;
sound.settings = settings;
registerPWA();
render();
