import Phaser from 'phaser';
import {
  start,
  move,
  endTurn,
  flare,
  medal,
  validState,
  exits,
  walls,
  threats,
  legal,
  names,
  missions,
  missionFor,
  same,
  limit,
  briefing,
  reach,
  type State,
} from './rules';
import {
  defaultAudio,
  readStored,
  writeStored,
  Sound,
  registerPWA,
  type AudioSettings,
} from './platform';
import './style.css';
type Save = {
  version: 4;
  state: State | null;
  settings: AudioSettings;
  unlocked: number;
  medals: number[];
  tutorial: boolean;
};
const blank = (): Save => ({
  version: 4,
  state: null,
  settings: defaultAudio(),
  unlocked: 0,
  medals: Array(missions.length).fill(0),
  tutorial: false,
});
function valid(v: unknown): v is Save {
  if (!v || typeof v !== 'object') return false;
  const s = v as Save;
  return (
    s.version === 4 &&
    (s.state === null || validState(s.state)) &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= 0 &&
    s.unlocked < missions.length &&
    Array.isArray(s.medals) &&
    s.medals.length === missions.length &&
    s.medals.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
    typeof s.tutorial === 'boolean' &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    )
  );
}
const save = readStored('rookwake-save', blank, valid, (v) => {
  if (!v || typeof v !== 'object') return v;
  const old = v as {
    version?: number;
    medals?: number[];
    unlocked?: number;
    settings?: AudioSettings;
    tutorial?: boolean;
  };
  if (old.version === 2 || old.version === 3)
    return {
      ...blank(),
      settings: old.settings ?? defaultAudio(),
      tutorial: !!old.tutorial,
      unlocked: Math.min(29, old.unlocked ?? 0),
      medals: [...(old.medals ?? []), ...Array(missions.length).fill(0)].slice(0, missions.length),
    };
  return v;
});
const sound = new Sound(save.settings, [73.42, 110, 146.83, 164.81], 'triangle');
const root = document.querySelector<HTMLDivElement>('#app')!;
type Screen = 'menu' | 'play' | 'tutorial' | 'pause' | 'settings' | 'credits';
let screen: Screen = 'menu',
  back: Screen = 'menu',
  selected = save.unlocked,
  game: Phaser.Game | null = null;
let loadout: State['loadout'] = 'flare';
let feedback = 'Orange hatching marks the next strike. Plan your move.';
const persist = () => writeStored('rookwake-save', save);
function action(fn: (s: State) => State) {
  if (screen !== 'play' || !save.state) return;
  const old = save.state;
  save.state = fn(old);
  if (old === save.state) {
    feedback = `Move up to ${reach(old)} clear squares along a rank or file.`;
    updateHud();
    return;
  }
  const s = save.state;
  feedback =
    s.health < old.health
      ? 'Storm strike. Find shelter from the marked tiles.'
      : s.rescued > old.rescued
        ? 'A lantern is safe beyond the wall.'
        : s.carrying && !old.carrying
          ? missionFor(s.mission).objective === 'cache'
            ? 'Heavy cargo aboard. One square per move; open the lock and reach the marked dock.'
            : 'Lantern aboard. Reach either top corner.'
          : s.relayIndex > old.relayIndex
            ? `Relay ${s.relayIndex} active. ${briefing(s.mission)}`
            : !old.doorOpen && s.doorOpen
              ? 'Exit lock opened. The heavy cargo can now leave.'
              : 'The storm shifts. Read the next strike.';
  sound.tone(s.health < old.health ? 100 : s.rescued > old.rescued ? 660 : 330, 0.15);
  if (s.status === 'win') {
    save.medals[s.mission] = Math.max(save.medals[s.mission], medal(s));
    save.unlocked = Math.max(save.unlocked, Math.min(missions.length - 1, s.mission + 1));
  }
  persist();
  if (s.status === 'play') {
    (game?.scene.getScene('board') as Board | undefined)?.paint();
    updateHud();
  } else render();
}
class Board extends Phaser.Scene {
  private graphics!: Phaser.GameObjects.Graphics;
  private labels: Phaser.GameObjects.Text[] = [];
  constructor() {
    super('board');
  }
  create() {
    this.graphics = this.add.graphics();
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const x = Math.floor((p.x - 20) / 64),
        y = Math.floor((p.y - 20) / 64);
      action((s) => move(s, { x, y }));
    });
    this.paint();
  }
  paint() {
    if (!save.state) return;
    const s = save.state,
      g = this.graphics;
    g.clear();
    this.labels.forEach((l) => l.destroy());
    this.labels = [];
    g.fillStyle(0x0d1f4a).fillRect(0, 0, 360, 424);
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 5; x++) {
        const px = 22 + x * 64,
          py = 22 + y * 64,
          isWall = walls(s.mission).some((w) => w.x === x && w.y === y),
          isExit = exits.some((e) => e.x === x && e.y === y),
          isDoor = !!missionFor(s.mission).door && same(missionFor(s.mission).door!, { x, y }),
          hit = threats(s).some((t) => t.x === x && t.y === y);
        g.fillStyle(isWall ? 0x14306a : (x + y) % 2 ? 0x2d70c9 : 0x3e91e6).fillRect(px, py, 58, 58);
        if (isWall) {
          g.lineStyle(2, 0x79c6ff).strokeRect(px + 8, py + 8, 42, 42);
        }
        if (isDoor) {
          g.fillStyle(s.doorOpen ? 0x75e6b2 : 0xff4f45).fillRect(px + 20, py + 5, 18, 48);
        }
        if (missionFor(s.mission).switch && same(missionFor(s.mission).switch!, { x, y }))
          g.fillStyle(0xffcc32).fillCircle(px + 29, py + 29, 10);
        if (legal(s, { x, y }) && !isWall)
          g.lineStyle(2, 0xffffff, 0.55).strokeRect(px + 2, py + 2, 54, 54);
        if (isExit) {
          g.lineStyle(3, 0xffcc32).strokeRect(px + 7, py + 7, 44, 44);
          this.labels.push(
            this.add.text(
              px + 11,
              py + 22,
              missionFor(s.mission).objective === 'rescue' ||
                same(missionFor(s.mission).exit, { x, y })
                ? 'EXIT'
                : '—',
              {
                fontFamily: 'monospace',
                fontSize: 11,
                color: '#ffffff',
              },
            ),
          );
        }
        const relay = missionFor(s.mission).relays.findIndex((p) => same(p, { x, y }));
        if (relay >= 0) {
          g.fillStyle(relay < s.relayIndex ? 0x3ce2ae : 0x812fe0).fillCircle(px + 29, py + 29, 19);
          this.labels.push(
            this.add.text(px + 23, py + 17, String(relay + 1), {
              fontFamily: 'Arial',
              fontSize: 24,
              fontStyle: 'bold',
              color: '#ffffff',
            }),
          );
        }
        if (hit) {
          g.lineStyle(2, 0xff3f4a, 0.85);
          for (let k = 0; k < 5; k++)
            g.lineBetween(px + 3 + k * 11, py + 55, px + 3, py + 55 - k * 11);
          g.lineStyle(2, 0xff3f4a).strokeRect(px + 1, py + 1, 56, 56);
        }
      }
    for (const l of s.lanterns) {
      const x = 51 + l.x * 64,
        y = 51 + l.y * 64;
      g.fillStyle(0xffd64d, 0.2).fillCircle(x, y, 24);
      g.fillStyle(0xffd64d).fillRoundedRect(x - 8, y - 11, 16, 23, 3);
      g.lineStyle(2, 0xffffff).strokeCircle(x, y - 11, 7);
    }
    const x = 51 + s.rook.x * 64,
      y = 51 + s.rook.y * 64;
    g.fillStyle(0xff513d).fillRect(x - 13, y - 11, 26, 25);
    g.fillRect(x - 16, y + 14, 32, 5);
    for (let k = 0; k < 3; k++) g.fillRect(x - 13 + k * 10, y - 18, 6, 10);
    if (s.carrying) g.fillStyle(0xf6dfa4).fillCircle(x + 13, y - 13, 5);
  }
}
function miniMap(m: number) {
  const p = missionFor(m);
  return `<svg viewBox="0 0 400 190"><path d="M0 180L400 100V190H0Z" fill="#0a79d1"/>${Array.from(
    { length: 30 },
    (_, i) => {
      const x = i % 5,
        y = Math.floor(i / 5),
        wall = p.walls.some((w) => same(w, { x, y }));
      return `<path d="M${64 + x * 52 - y * 5} ${12 + y * 25}l45-7 7 22-45 7Z" fill="${wall ? '#10224e' : (x + y) % 2 ? '#3e91e6' : '#2d70c9'}"/>`;
    },
  ).join(
    '',
  )}${p.lanterns.map((l) => `<circle cx="${90 + l.x * 52 - l.y * 5}" cy="${20 + l.y * 25}" r="8" fill="#ffcf35"/>`).join('')}${p.relays.map((l, i) => `<text x="${82 + l.x * 52 - l.y * 5}" y="${28 + l.y * 25}" fill="#ffcf35" font-size="24" font-weight="900">${i + 1}</text>`).join('')}<path d="M137 132h25v30h-25zM133 127h8v12h-8zM145 127h8v12h-8zM157 127h8v12h-8z" fill="#ff513d"/></svg>`;
}
function header(label: string, control = '') {
  return `<header><span class="wordmark">R / W</span><span class="micro">${label}</span>${control}</header>`;
}
function startMission(m = selected) {
  save.state = start(m, loadout);
  feedback = briefing(m);
  screen = save.tutorial ? 'play' : 'tutorial';
  sound.resume();
  persist();
  render();
}
function render() {
  const previous = game;
  game = null;
  if (previous?.loop.raf) {
    previous.destroy(true);
    // A sleeping, started engine needs a frame to destroy itself. An engine
    // still loading its default textures must finish booting first: waking it
    // early can destroy its RAF before Phaser's deferred start callback runs.
    if (previous.loop.started) previous.loop.wake();
  }
  root.className = save.settings.reducedMotion ? 'reduced' : '';
  if (screen === 'menu') {
    sound.stop();
    root.innerHTML = `<main class="shell cover">${header('ROOK COMMAND // COASTAL FRONT', '<button data-testid="settings" class="icon" aria-label="Settings">☷</button>')}<p class="micro kicker">TACTICAL RESCUE CAMPAIGN</p><h1>Rook<br><span>wake.</span></h1><div class="briefing-map" aria-hidden="true">${miniMap(selected)}</div><p class="tagline">Move your rook to rescue lanterns and cargo, then reach the exit. Every move brings the storm closer.</p><section class="mission-select"><span class="micro">${missionFor(selected).district.toUpperCase()} · OP ${String(selected + 1).padStart(2, '0')} / ${missions.length}</span><h2>${names[selected]}</h2><p class="mission-brief">${briefing(selected)}</p><div class="loadouts"><button data-loadout="flare" class="${loadout === 'flare' ? 'active' : ''}">GUARD <small>2-square move · 2 shields</small></button><button data-loadout="scout" class="${loadout === 'scout' ? 'active' : ''}">SCOUT <small>3-square move · 1 shield</small></button></div><div class="missions">${names.map((_, i) => `<button data-mission="${i}" class="${i === selected ? 'chosen' : ''}" ${i > save.unlocked ? 'disabled' : ''} aria-label="Mission ${i + 1}">${String(i + 1).padStart(2, '0')}</button>`).join('')}</div><button data-testid="new-game" class="primary">Start rescue mission</button>${save.state?.status === 'play' ? '<button data-testid="continue" class="secondary">Continue operation</button>' : ''}<div class="links"><span class="micro">${save.medals.reduce((a, b) => a + b, 0)} / ${missions.length * 3} stars</span><button data-testid="credits">Command dossier</button></div></section></main>`;
  } else if (screen === 'settings' || screen === 'credits') {
    root.innerHTML = `<main class="shell sheet">${header(screen === 'settings' ? 'FIELD SETTINGS' : 'SERVICE RECORD')}<h1>${screen === 'settings' ? 'Set the<br>signal.' : 'No one<br>left behind.'}</h1>${screen === 'settings' ? `<label>Storm chant<input data-testid="music" type="checkbox" ${save.settings.music ? 'checked' : ''}></label><label>Signal bells<input data-testid="sfx" type="checkbox" ${save.settings.sfx ? 'checked' : ''}></label><label>Reduced motion<input data-setting="reducedMotion" type="checkbox" ${save.settings.reducedMotion ? 'checked' : ''}></label><p>Every threat is visible before it strikes. Move at your own pace. The storm advances only when you act.</p>` : '<p>An original tactical rescue game from Ten Small Worlds. Thirty tactical operations across three districts, original geometric art and synthesized signal bells. Rendered with Phaser.</p>'}<button data-testid="back" class="primary">Return</button></main>`;
  } else {
    const s = save.state!;
    root.innerHTML = `<main class="shell play">${header(`${missionFor(s.mission).district.toUpperCase()} · OP ${s.mission + 1}/${missions.length}`, '<button data-testid="pause" class="icon" aria-label="Pause">Ⅱ</button>')}<h2>${names[s.mission]}</h2><p class="mission-brief">${briefing(s.mission)}</p><div class="readouts"><span id="rescue"></span><span id="health"></span><span id="turn"></span></div><div id="phaser" data-testid="game-board" aria-label="Tactical command board; tap a clear square in line with your rook"></div><p id="feedback" role="status"></p><div class="controls"><button data-action="wait">Hold position</button><button data-action="flare">Signal shield <b>${s.flares}</b></button></div><p class="micro legend">GOLD = SIGNAL · YELLOW = SWITCH · RED = LOCKED DOOR<br>RED HATCHING = NEXT STRIKE · ${save.state!.loadout.toUpperCase()} · MOVE UP TO ${reach(save.state!)}</p></main>`;
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'phaser',
      width: 360,
      height: 424,
      backgroundColor: '#0d1f4a',
      audio: { noAudio: true },
      banner: false,
      scene: Board,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      fps: { target: 30, forceSetTimeOut: true },
    });
    updateHud();
    if (screen === 'tutorial')
      overlay(
        `<p class="micro">RESCUE BRIEFING</p><h2>Read the storm.<br>Move the rook.</h2><p>Tap a tile up to two squares away in a straight line. Land on a gold lantern to carry it, then reach either top corner to evacuate.</p><p>Orange hatching shows the next storm strike. Every move or wait advances the storm. A shield flare protects you while you wait.</p><button data-action="lesson" class="secondary">Move the practice rook →</button><button data-testid="tutorial-start" class="primary" disabled>Try a straight move first</button>`,
      );
    if (screen === 'pause')
      overlay(
        `<p class="micro">WATCH SUSPENDED</p><h2>Take shelter.</h2><button data-testid="resume" class="primary">Resume the watch</button><button data-testid="restart" class="secondary">Restart this rescue</button><button data-testid="settings" class="secondary">Field settings</button><button data-action="menu" class="text">Return to base</button>`,
      );
    if (screen === 'play' && s.status !== 'play')
      overlay(
        `<p class="micro">${s.status === 'win' ? 'OPERATION COMPLETE' : 'RESCUE INTERRUPTED'}</p><h2>${s.status === 'win' ? 'No one<br>left behind.' : 'The sea<br>takes the wall.'}</h2><div class="medals">${s.status === 'win' ? '✦ '.repeat(medal(s)) : '≈'}</div><p>${s.rescued} rescued · ${s.turn} actions · ${s.health} hull<br>${s.mission === missions.length - 1 && s.status === 'win' ? 'All thirty operations are complete.' : s.status === 'loss' ? 'Avoid marked strikes and use the short clear lines.' : 'Your next watch is ready.'}</p>${s.status === 'win' && s.mission < missions.length - 1 ? '<button data-action="next" class="primary">Next watch</button>' : ''}<button data-testid="restart" class="secondary">Try this rescue again</button><button data-action="menu" class="text">Return to base</button>`,
      );
    if (screen !== 'play' || s.status !== 'play') {
      const restingGame = game;
      const sleep = () => {
        restingGame.loop.sleep();
        restingGame.canvas.dataset.suspended = 'true';
      };
      restingGame.events.once(Phaser.Core.Events.POST_RENDER, sleep);
      restingGame.events.on(Phaser.Core.Events.RESUME, sleep);
    }
  }
  bind();
  window.scrollTo(0, 0);
}
function updateHud() {
  const s = save.state;
  if (!s) return;
  const el = (id: string) => document.getElementById(id);
  if (el('rescue'))
    el('rescue')!.innerHTML =
      missionFor(s.mission).objective === 'relay'
        ? `<b>${s.relayIndex}/3</b> relays`
        : `<b>${s.rescued}/${missionFor(s.mission).lanterns.length}</b> ${missionFor(s.mission).objective === 'cache' ? 'cargo' : 'rescued'}`;
  if (el('health')) el('health')!.innerHTML = `<b>${s.health}</b> hull`;
  if (el('turn')) el('turn')!.innerHTML = `<b>${limit(s.mission) - s.turn}</b> actions`;
  if (el('feedback')) el('feedback')!.textContent = feedback;
}
function overlay(html: string) {
  root.insertAdjacentHTML(
    'beforeend',
    `<div class="veil"><section class="dialog" role="dialog" aria-modal="true">${html}</section></div>`,
  );
}
function bind() {
  root.querySelectorAll<HTMLButtonElement>('[data-loadout]').forEach(
    (b) =>
      (b.onclick = () => {
        loadout = b.dataset.loadout as State['loadout'];
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-mission]').forEach(
    (b) =>
      (b.onclick = () => {
        selected = Number(b.dataset.mission);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('button[data-testid],button[data-action]').forEach(
    (b) =>
      (b.onclick = () => {
        sound.unlock();
        const a = b.dataset.testid ?? b.dataset.action;
        if (a === 'new-game') startMission();
        else if (a === 'continue') {
          screen = 'play';
          sound.resume();
          render();
        } else if (a === 'settings') {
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
          screen = 'play';
          sound.resume();
          render();
        } else if (a === 'restart') startMission(save.state!.mission);
        else if (a === 'menu') {
          screen = 'menu';
          render();
        } else if (a === 'lesson') {
          b.textContent = 'Rook moved. The marked storm advances after your action.';
          const next = root.querySelector<HTMLButtonElement>('[data-testid=tutorial-start]')!;
          next.disabled = false;
          next.textContent = 'Begin the watch';
          sound.tone(330);
        } else if (a === 'tutorial-start') {
          save.tutorial = true;
          screen = 'play';
          persist();
          render();
        } else if (a === 'next') {
          selected = Math.min(missions.length - 1, save.state!.mission + 1);
          startMission(selected);
        } else if (a === 'wait') action(endTurn);
        else if (a === 'flare') {
          action(flare);
          const count = root.querySelector('[data-action="flare"] b');
          if (count) count.textContent = String(save.state!.flares);
        }
      }),
  );
  root.querySelectorAll<HTMLInputElement>('input').forEach(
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
  if (game?.loop.raf) game.loop.sleep();
  persist();
});
window.addEventListener('beforeunload', () => {
  game?.destroy(true);
  sound.dispose();
});
registerPWA();
render();
