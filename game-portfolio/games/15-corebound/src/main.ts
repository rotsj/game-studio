import './style.css';
import { PLANETS, TOOLS, type ToolId } from './content';
import {
  aim,
  buyTool,
  comboMultiplier,
  createGame,
  launch,
  nextSector,
  recall,
  restoreWithKernel,
  selectTool,
  serializeKernel,
  step,
  upgrade,
  validGame,
  type GameState,
} from './game';
import { drawCavern, titleArt } from './art';
import { defaultAudio, readStored, registerPWA, Sound, writeStored } from './platform';

type Save = {
  version: 1;
  game: GameState;
  kernel?: string;
  screen: string;
  settings: ReturnType<typeof defaultAudio>;
  seen?: boolean;
  aim?: { angle: number; power: number };
};
const key = 'corebound-save-v1';
const app = document.querySelector<HTMLDivElement>('#app')!;
let settings = defaultAudio();
const sound = new Sound(settings, [65.41, 98, 130.81, 146.83], 'sine');
let game: GameState | undefined;
let screen = 'menu',
  backScreen = 'menu',
  raf = 0,
  lastFrame = 0,
  accumulator = 0;
let seen = false,
  hasSave = false,
  overdrive = false,
  pointer: number | undefined;
let drag: { x: number; y: number } | undefined;
let keyboardTarget = { x: 135, y: 500 };
let lastAim = { angle: -Math.PI / 2, power: 13 };
let lastCombo = 0,
  lastSoundAt = 0,
  outcomeAt = 0;
const store = () => {
  if (game) {
    hasSave = true;
    writeStored(key, {
      version: 1,
      game,
      kernel: serializeKernel(game),
      screen,
      settings,
      seen,
      aim: lastAim,
    });
  }
};
const saved = () =>
  readStored<Save>(
    key,
    () => ({ version: 1, game: createGame(), screen: 'menu', settings, seen: false }),
    (v): v is Save => {
      if (!v || typeof v !== 'object') return false;
      const s = v as Save;
      const valid =
        s.version === 1 &&
        validGame(s.game) &&
        !!s.settings &&
        ['music', 'sfx', 'reducedMotion'].every(
          (k) => typeof s.settings[k as keyof typeof settings] === 'boolean',
        );
      if (valid) hasSave = true;
      return valid;
    },
  );
(window as unknown as { __coreboundState: () => GameState | undefined }).__coreboundState = () =>
  game;
const icon = (name: string) => {
  const paths: Record<string, string> = {
    pause: '<path d="M8 5v14M16 5v14"/>',
    settings: '<path d="M4 7h16M4 17h16"/><path d="M9 3v8M16 13v8"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    ore: '<path d="m12 3 8 9-8 9-8-9zM4 12h16M12 3v18"/>',
    charge: '<path d="m13 2-8 12h6l-1 8 9-13h-7z"/>',
    home: '<path d="m3 11 9-8 9 8M6 9v12h12V9"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" aria-hidden="true">${paths[name] ?? paths.ore}</svg>`;
};
function button(id: string, label: string, action: string, extra = '') {
  return `<button data-testid="${id}" data-action="${action}" ${extra}>${label}</button>`;
}
function panel(title: string, text: string, content: string, className = '') {
  return `<main class="panel ${className}"><div class="panel-mast"><span class="mini-brand">COREBOUND</span><span class="kicker">DEEP SPACE EXCAVATION</span></div><h1>${title}</h1>${text ? `<p class="panel-intro">${text}</p>` : ''}<div class="actions">${content}</div></main>`;
}
function render() {
  cancelAnimationFrame(raf);
  pointer = undefined;
  drag = undefined;
  lastFrame = 0;
  accumulator = 0;
  document.documentElement.dataset.motion = settings.reducedMotion ? 'reduced' : 'full';
  if (screen !== 'game') sound.stop();
  if (screen === 'game' && game) {
    overdrive = overdrive && game.volley >= 2;
    app.innerHTML = `<main class="game"><header class="telemetry"><span class="world-stat">WORLD <b>${String(game.sector + 1).padStart(2, '0')}</b></span><span class="ore-stat">${icon('ore')}<b data-stat="ore">${game.crystals}</b><small>ORE</small></span><span class="shots-stat"><b data-stat="shots">${game.volley}</b><small>SHOTS</small></span>${button('pause', icon('pause'), 'pause', 'class="icon-button" aria-label="Pause"')}</header><div class="cavern"><canvas data-testid="game-board" tabindex="0" aria-label="Excavation cavern. Drag from the glowing launcher toward a rock, or pull back below the launcher, and release. Arrow keys aim; Space fires." width="840" height="1400"></canvas><div class="cavern-caption"><span>${PLANETS[Math.floor(game.sector / 8) % 8].name}</span><small>${game.stageModifier === 'fracture' ? 'RICH FRACTURES · +25%' : game.stageModifier === 'pressure' ? 'PRESSURE · HOT CORE +2' : 'LOOSE SEAMS'}</small></div><div class="depth-mark">${String((game.sector + 1) * 120).padStart(4, '0')} M</div><div class="combo-readout" data-testid="combo" aria-live="polite" hidden></div></div><footer class="trajectory"><div class="trajectory-readout"><span>ANGLE <b data-stat="angle">${initialAngle()}°</b></span><span class="rig-label">${game.tool.toUpperCase()}</span><span>POWER <b data-stat="power">100%</b></span></div><div class="power-track" aria-hidden="true"><i></i></div>${button('overdrive', `${icon('charge')}<span><b>OVERDRIVE</b><small>2 shots · +2 impact · ×2 ore</small></span><span class="switch" aria-hidden="true"></span>`, 'overdrive', `class="overdrive" aria-pressed="${overdrive}" ${game.volley < 2 ? 'disabled' : ''}`)}${game.tool === 'tether' ? button('recall', 'RECALL VOLLEY', 'recall', `class="recall" ${game.status !== 'flight' ? 'disabled' : ''}`) : ''}</footer></main>`;
    outcomeAt = 0;
    lastCombo = game.combo ?? 0;
    draw(performance.now());
    return;
  }
  if (screen === 'pause') {
    app.innerHTML = panel(
      'Shaft<br>sealed.',
      'Your next angle can wait.',
      `${button('resume', 'Resume descent', 'resume', 'class="primary"')}${button('restart', 'Restart world', 'restart')}${button('settings', 'Sound & motion', 'settings')}${button('home', 'Return to surface', 'home')}`,
      'pause-panel',
    );
    return;
  }
  if ((screen === 'win' || screen === 'loss') && game) {
    const won = screen === 'win';
    const core = game.blocks.find((b) => b.core);
    const left = Math.max(0, core?.hp ?? 0);
    const remaining = Math.ceil(left / (3 + game.upgrades[game.tool]));
    const nearMiss =
      remaining === 1
        ? 'One clean hit from the core.'
        : `${left} core integrity left. Another angle awaits.`;
    app.innerHTML = panel(
      won ? 'Core<br>opened.' : 'Pressure<br>closed.',
      won ? `World ${String(game.sector + 1).padStart(2, '0')} excavated.` : nearMiss,
      `<div class="result-emblem ${won ? 'victory' : ''}">${icon(won ? 'ore' : 'charge')}<span>${won ? 'EXTRACTION COMPLETE' : 'PRESSURE CLOSED'}</span></div><div class="result-stats"><div><b>${game.crystals}</b><span>ORE ${won ? 'BANKED' : 'RECOVERED'}</span></div><div><b>×${comboMultiplier(game.bestCombo)}</b><span>BEST CHAIN</span></div><div><b data-testid="stage-bonus">${won ? `+${game.stageBonus ?? 0}` : left}</b><span>${won ? 'SPARE SHOT BONUS' : 'CORE INTEGRITY'}</span></div></div>${won ? `<div class="world-progress" aria-label="${Math.min(64, game.sector + 1)} of 64 worlds complete"><i style="width:${((game.sector + 1) / 64) * 100}%"></i></div><p class="next-label">${game.sector < 63 ? `NEXT / ${PLANETS[Math.floor((game.sector + 1) / 8) % 8].name}` : 'ALL 64 CORES OPEN'}</p>${button('next-sector', game.mode !== 'campaign' || game.sector < 63 ? 'Descend deeper' : 'Campaign complete', 'next', 'class="primary"')}` : `${button('retry', 'Try that angle again', 'retry', 'class="primary"')}<p class="loss-note">${game.crystals} unbanked ore left in the shaft.</p>`}<div class="paired">${button('rig-bay', 'Rig bay', 'shop')}${button('map', 'World atlas', 'map')}</div>${button('home', 'Return to surface', 'home', 'class="quiet"')}`,
      won ? 'result win' : 'result loss',
    );
    if (won && !settings.reducedMotion && game.stageBonus > 0) {
      const bonus = game.stageBonus,
        started = performance.now();
      const tally = (now: number) => {
        const node = app.querySelector('[data-testid=stage-bonus]');
        if (!node || screen !== 'win') return;
        node.textContent = `+${Math.round(bonus * Math.min(1, (now - started) / 500))}`;
        if (now - started < 500) raf = requestAnimationFrame(tally);
      };
      raf = requestAnimationFrame(tally);
    }
    return;
  }
  if (screen === 'settings') {
    app.innerHTML = panel(
      'Sound<br>& motion.',
      '',
      `<label>Ambient score<input data-testid="music" type="checkbox" ${settings.music ? 'checked' : ''}></label><label>Impact sound<input data-testid="sfx" type="checkbox" ${settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input data-testid="motion" type="checkbox" ${settings.reducedMotion ? 'checked' : ''}></label>${button('back', 'Back', 'back', 'class="primary"')}`,
    );
    return;
  }
  if (screen === 'credits') {
    app.innerHTML = panel(
      'Below<br>the surface.',
      'Corebound is an original ricochet excavation game. Physics by Matter.js. Obsidian, quartz, molten rock, and drill-laser cyan. Artwork and sound are generated locally.',
      button('back', 'Back', 'back', 'class="primary"'),
    );
    return;
  }
  if (screen === 'shop' && game) {
    app.innerHTML = panel(
      'The<br>rig bay.',
      `<span data-testid="bank">${game.bank}</span> banked ore · One active module.`,
      TOOLS.map((t) => {
        const owned = game!.owned.includes(t.id),
          available = game!.unlocked >= t.unlock;
        const cost = 8 + 7 * game!.upgrades[t.id];
        return `<article class="tool"><b>${t.name}<span>${game!.upgrades[t.id]}/3</span></b><small>${t.description}</small>${owned ? button(`equip-${t.id}`, game!.tool === t.id ? 'Equipped' : 'Equip', 'tool', `data-tool="${t.id}" aria-pressed="${game!.tool === t.id}"`) : button(`buy-${t.id}`, available ? `${t.cost} ore` : `World ${t.unlock + 1}`, 'buy', `data-tool="${t.id}" ${available && game!.bank >= t.cost ? '' : 'disabled'}`)}${owned && game!.upgrades[t.id] < 3 ? button(`upgrade-${t.id}`, `Upgrade · ${cost}`, 'upgrade', `data-tool="${t.id}" ${game!.bank >= cost ? '' : 'disabled'}`) : ''}</article>`;
      }).join('') + button('back', 'Back', 'back', 'class="primary"'),
    );
    return;
  }
  if (screen === 'map' && game) {
    app.innerHTML = panel(
      'World<br>atlas.',
      `${game.bestShots.filter(Boolean).length} / 64 cores opened.`,
      PLANETS.map(
        (p, i) =>
          `<section class="planet"><h2>${p.name}</h2><p>${p.rule}</p>${Array.from({ length: 8 }, (_, n) => button(`sector-${i * 8 + n}`, `${String(i * 8 + n + 1).padStart(2, '0')}${game!.bestShots[i * 8 + n] ? '<i>◆</i>' : ''}`, 'sector', i * 8 + n > game!.unlocked ? 'disabled' : '')).join('')}</section>`,
      ).join('') + button('back', 'Back', 'back', 'class="primary"'),
    );
    return;
  }
  app.innerHTML = `<main class="menu"><header class="menu-mast"><span class="brand-mark">${icon('ore')}</span><span>DEEP SPACE<br>EXCAVATION</span>${button('settings', icon('settings'), 'settings', 'class="icon-button" aria-label="Settings"')}</header><div class="title-copy"><p class="kicker">64 WORLDS. ONE WAY DOWN.</p><h1>CORE<br><span>BOUND</span><i>.</i></h1><p class="tagline">Every shot cuts deeper.</p></div><div class="title-art">${titleArt()}<div class="art-coordinate"><span>01 / CINDER SHELF</span><span>DEPTH 0120 M</span></div></div><div class="menu-actions">${hasSave ? button('continue', `Continue descent ${icon('arrow')}`, 'continue', 'class="primary"') : button('new-game', `Start digging ${icon('arrow')}`, 'new', 'class="primary"')}${hasSave ? button('new-game', 'New descent', 'new', 'class="quiet new-descent"') : ''}<div class="paired">${button('daily', 'Daily shaft', 'daily')}${button('endless', 'Endless shaft', 'endless')}</div><nav>${button('map', 'World atlas', 'map', 'class="quiet"')}${button('credits', 'Credits', 'credits', 'class="quiet"')}</nav></div></main>`;
}
function initialTarget() {
  const b = game?.blocks.find((b) => b.core && b.alive);
  return b ? { x: b.x, y: b.y } : { x: 135, y: 500 };
}
function initialAngle() {
  const t = initialTarget();
  return Math.round((Math.atan2(648 - t.y, t.x - 210) * 180) / Math.PI);
}
function textStat(name: string, value: string | number) {
  const e = app.querySelector(`[data-stat="${name}"]`);
  if (e && e.textContent !== String(value)) e.textContent = String(value);
}
function draw(now: number) {
  if (!game || screen !== 'game') return;
  const c = app.querySelector('canvas')!;
  const x = c.getContext('2d')!;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  if (c.width !== 420 * dpr) {
    c.width = 420 * dpr;
    c.height = 700 * dpr;
  }
  if (game.status === 'flight') {
    accumulator += Math.min(50, lastFrame ? now - lastFrame : 16.67);
    while (accumulator >= 1000 / 60 && game.status === 'flight') {
      step(game, 1);
      accumulator -= 1000 / 60;
    }
    if (game.ticks % 30 === 0 || game.status !== 'flight') store();
  }
  if (game.combo > lastCombo && now - lastSoundAt > 65) {
    sound.tone(261.63 * 2 ** (Math.min(24, lastCombo++) / 12), 0.1, 0.035);
    lastSoundAt = now;
  }
  lastFrame = now;
  const target = drag ?? (!seen ? initialTarget() : undefined);
  const a =
    game.status === 'aim'
      ? aim(game, (target ?? keyboardTarget).x, (target ?? keyboardTarget).y)
      : lastAim;
  if (game.status === 'aim') lastAim = a;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawCavern(x, game, {
    time: now,
    reducedMotion: settings.reducedMotion,
    onboarding: !seen,
    target,
    pressed: !!drag,
    power: a.power || 13,
    angle: a.angle,
  });
  textStat('ore', game.crystals);
  textStat('shots', game.volley);
  textStat('angle', `${Math.round((-a.angle * 180) / Math.PI)}°`);
  textStat('power', `${Math.round((a.power / 13) * 100)}%`);
  const power = app.querySelector<HTMLElement>('.power-track i');
  if (power) power.style.width = `${(a.power / 13) * 100}%`;
  const toggle = app.querySelector<HTMLButtonElement>('[data-testid="overdrive"]');
  if (toggle) {
    toggle.disabled = game.volley < 2 || game.status !== 'aim';
    if (game.volley < 2 && game.status === 'aim') {
      overdrive = false;
      toggle.setAttribute('aria-pressed', 'false');
    }
  }
  const combo = app.querySelector<HTMLElement>('.combo-readout');
  if (combo) {
    combo.hidden = game.combo < 2;
    if (!combo.hidden)
      combo.innerHTML = `<b>×${comboMultiplier(game.combo)}</b><span>${game.combo} ROCK CHAIN<small>+${game.lastGain} ORE${game.overdrive ? ' · OVERDRIVE' : ''}</small></span>`;
  }
  if (game.status === 'won' || game.status === 'lost') {
    if (!outcomeAt) {
      outcomeAt = now;
      store();
      sound.tone(game.status === 'won' ? 523.25 : 98, 0.3);
    }
    if (now - outcomeAt >= (settings.reducedMotion ? 0 : 650)) {
      screen = game.status === 'won' ? 'win' : 'loss';
      store();
      render();
      return;
    }
  }
  raf = requestAnimationFrame(draw);
}
function inheritProgress(fresh: GameState) {
  if (game) {
    fresh.unlocked = game.unlocked;
    fresh.bestShots = [...game.bestShots];
    fresh.bank = game.bank;
    fresh.owned = [...game.owned];
    fresh.upgrades = { ...game.upgrades };
    fresh.tool = game.owned.includes(game.tool) ? game.tool : 'drill';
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
  overdrive = false;
  screen = 'game';
  lastCombo = 0;
  keyboardTarget = initialTarget();
  sound.resume();
  store();
  render();
}
app.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  sound.unlock();
  if (a === 'new') start();
  else if (a === 'daily') start('daily');
  else if (a === 'endless') start('endless');
  else if (a === 'continue') {
    const s = saved();
    game = restoreWithKernel(s.game, s.kernel);
    settings = s.settings;
    seen = s.seen ?? true;
    sound.settings = settings;
    screen = game.status === 'won' ? 'win' : game.status === 'lost' ? 'loss' : 'game';
    keyboardTarget = initialTarget();
    sound.resume();
    render();
  } else if (a === 'overdrive' && game?.status === 'aim' && game.volley >= 2) {
    overdrive = !overdrive;
    el.setAttribute('aria-pressed', String(overdrive));
    sound.tone(overdrive ? 196 : 130.81, 0.1);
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
    screen = nextSector(game) ? 'game' : 'menu';
    keyboardTarget = initialTarget();
    overdrive = false;
    sound.resume();
    store();
    render();
  } else if (a === 'home') {
    screen = 'menu';
    store();
    render();
  } else if (a === 'back') {
    screen = backScreen;
    render();
  } else if (a === 'map') {
    game ??= createGame();
    backScreen = screen;
    screen = 'map';
    render();
  } else if (a === 'settings' || a === 'credits' || a === 'shop') {
    backScreen = screen;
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
    buyTool(game, el.dataset.tool as ToolId);
    store();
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
  document.documentElement.dataset.motion = settings.reducedMotion ? 'reduced' : 'full';
  writeStored(key, {
    version: 1,
    game: game ?? createGame(),
    screen,
    settings,
    seen,
    aim: lastAim,
  });
});
function position(e: PointerEvent) {
  const r = app.querySelector('canvas')!.getBoundingClientRect();
  const x = ((e.clientX - r.left) * 420) / r.width,
    y = ((e.clientY - r.top) * 700) / r.height;
  return y > 656 ? { x: 210 - (x - 210) * 8, y: 648 - (y - 648) * 8 } : { x, y };
}
app.addEventListener('pointerdown', (e) => {
  if (!game || screen !== 'game' || game.status !== 'aim' || pointer !== undefined) return;
  const canvas = (e.target as HTMLElement).closest('canvas');
  if (!canvas) return;
  pointer = e.pointerId;
  if (canvas.hasPointerCapture(e.pointerId) || e.isTrusted) canvas.setPointerCapture(e.pointerId);
  drag = position(e);
  seen = true;
  canvas.classList.add('pressed');
  sound.unlock();
});
app.addEventListener('pointermove', (e) => {
  if (drag && pointer === e.pointerId) drag = position(e);
});
app.addEventListener('pointerup', (e) => {
  if (pointer !== e.pointerId) return;
  if (game && drag) {
    const a = aim(game, drag.x, drag.y);
    if (
      Math.hypot(drag.x - 210, drag.y - 648) > 24 &&
      drag.y < 640 &&
      launch(game, a.angle, a.power, overdrive)
    ) {
      lastAim = a;
      lastCombo = 0;
      sound.tone(overdrive ? 130.81 : 196, 0.12);
      store();
    }
  }
  pointer = undefined;
  drag = undefined;
  app.querySelector('canvas')?.classList.remove('pressed');
});
app.addEventListener('pointercancel', (e) => {
  if (pointer === e.pointerId) {
    pointer = undefined;
    drag = undefined;
    app.querySelector('canvas')?.classList.remove('pressed');
  }
});
app.addEventListener('keydown', (e) => {
  if (
    !game ||
    screen !== 'game' ||
    game.status !== 'aim' ||
    !(e.target instanceof HTMLCanvasElement)
  )
    return;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
    e.preventDefault();
    keyboardTarget.x += e.key === 'ArrowLeft' ? -12 : e.key === 'ArrowRight' ? 12 : 0;
    keyboardTarget.y = Math.min(
      410,
      keyboardTarget.y + (e.key === 'ArrowDown' ? 12 : e.key === 'ArrowUp' ? -12 : 0),
    );
    drag = { ...keyboardTarget };
    seen = true;
  }
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    const a = aim(game, keyboardTarget.x, keyboardTarget.y);
    launch(game, a.angle, a.power, overdrive);
    lastAim = a;
    seen = true;
    drag = undefined;
    lastCombo = 0;
    sound.resume();
    store();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'game') {
    screen = 'pause';
    store();
    render();
  }
});
const boot = saved();
if (boot.aim && Number.isFinite(boot.aim.angle) && boot.aim.power >= 7 && boot.aim.power <= 13)
  lastAim = boot.aim;
game = restoreWithKernel(boot.game, boot.kernel);
settings = boot.settings;
seen = boot.seen ?? false;
sound.settings = settings;
hasSave = hasSave || game.shots > 0 || game.unlocked > 0 || boot.screen !== 'menu';
registerPWA();
render();
