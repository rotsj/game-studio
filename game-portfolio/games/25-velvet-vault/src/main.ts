import './style.css';
import {
  Sound,
  defaultAudio,
  registerPWA,
  readStored,
  writeStored,
  type AudioSettings,
} from './platform';
import {
  attempt,
  available,
  buy,
  contracts,
  initial,
  reroll,
  toggle,
  hashDay,
  type Tool,
} from './rules';
import { career, load, recordContract, recordFinish, save, setEquipped } from './session';
let game = load(),
  screen = 'menu',
  paused = false,
  lesson = 0,
  shop = false;
const settings = readStored<AudioSettings>(
  'velvet-vault-settings',
  defaultAudio,
  (s): s is AudioSettings =>
    !!s &&
    typeof s === 'object' &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof (s as Record<string, unknown>)[k] === 'boolean',
    ),
);
const sound = new Sound(settings, [146.83, 196, 220, 293.66], 'triangle'),
  root = document.querySelector<HTMLDivElement>('#app')!;
const tools: Tool[] = ['velvetGlove', 'wireCutter', 'falseBadge', 'luckyCharm'],
  costs = { velvetGlove: 6, wireCutter: 8, falseBadge: 7, luckyCharm: 9 };
const names = {
    velvetGlove: 'Velvet Glove',
    wireCutter: 'Wire Cutter',
    falseBadge: 'False Badge',
    luckyCharm: 'Lucky Charm',
  },
  descriptions = {
    velvetGlove: 'One extra recast after every contract.',
    wireCutter: 'Bypass pair and distinct-face patterns.',
    falseBadge: 'Reduce each failed contract’s heat by one.',
    luckyCharm: 'Reduce the required total by one.',
  };
const icons: Record<string, string> = {
  gallery: 'M8 8H40V40H8ZM13 32L23 18 31 27 36 23',
  mint: 'M24 7A17 17 0 1 0 24 41A17 17 0 1 0 24 7M24 14V34M17 19H31M17 29H31',
  observatory: 'M7 25L33 8 40 19 14 36ZM22 30L18 42M27 27L35 42',
  archive: 'M10 8H38V40H10ZM17 16H31M17 24H31M17 32H27',
  conservatory: 'M24 42V20M24 30C4 27 5 10 24 17M24 23C44 21 43 5 24 12',
  casino: 'M24 6L41 24 24 42 7 24Z',
};
const sigil = (f: string) =>
  `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${icons[f]}"/></svg>`;
const poster = () =>
  `<svg class="poster" viewBox="0 0 360 270" aria-hidden="true"><rect width="360" height="270" fill="#ec5b3e"/><circle cx="286" cy="61" r="58" fill="#efb646"/><path d="M0 226V129l37-22v119M48 226V81h42v145M276 226V133l35-22v115M320 226V91h40v135" fill="#163637" opacity=".7"/><path d="M110 245L132 145l-22-21 17-11-3-47 41-24 45 14 19 49-9 30-28 18 23 92Z" fill="#163637"/><path d="M133 100L216 88 220 112 139 126Z" fill="#83d6ce"/><path d="M154 108L168 106M192 102L205 100" stroke="#163637" stroke-width="6"/><path d="M174 146L194 141 189 169Z" fill="#efb646"/><circle cx="262" cy="205" r="43" fill="#f8e9c9" stroke="#163637" stroke-width="9"/><circle cx="262" cy="205" r="21" fill="none" stroke="#163637" stroke-width="6"/><path d="M262 173V237M230 205H294" stroke="#163637" stroke-width="6"/></svg>`;
const home = '<button data-nav="menu">← RETURN TO VELVET</button>';
function begin(mode: 'run' | 'daily' | 'endless') {
  game = initial(
    mode === 'daily' ? hashDay(new Date().toISOString().slice(0, 10)) : Date.now(),
    mode,
    mode === 'daily' ? [] : career().equipped,
  );
  screen = 'play';
  paused = false;
  shop = false;
  save(game);
  render();
}
function render() {
  document.documentElement.classList.toggle('quiet', settings.reducedMotion);
  if (screen === 'play' && !paused && game.status === 'playing') sound.resume();
  else sound.stop();
  root.innerHTML = `<main class="shell"><header><button class="wordmark" data-nav="menu" aria-label="Velvet Vault home">VELVET<br><i>VAULT</i></button><button class="tiny" data-nav="settings" aria-label="Settings">☼</button></header>${screen === 'menu' ? menu() : screen === 'play' ? board() : screen === 'guide' ? guide() : screen === 'stats' ? stats() : screen === 'loadout' ? loadout() : screen === 'credits' ? credits() : settingsView()}</main>`;
  bind();
}
function menu() {
  return `<section class="hero">${poster()}<p class="kicker">DICE HEIST STRATEGY</p><button class="primary" data-action="learn">Learn the first case</button>${game.stage || (game.status === 'playing' && game.log.length > 1) ? '<button data-action="continue">Continue the case</button>' : ''}<div class="menurow"><button data-action="daily">Daily vault</button><button data-action="endless">Endless night</button><button data-nav="loadout">Crew tools</button><button data-nav="stats">Treasure ledger</button><button data-nav="guide">How to play</button><button data-nav="credits">Credits</button></div><p class="hint">Match each dice pattern and total to clear 12 marks. A miss adds heat; 10 heat ends the run.</p></section>`;
}
function board() {
  const ended = game.status !== 'playing';
  return `<section class="board"><div class="meter"><b>${game.mode === 'endless' ? 'NIGHT' : 'CASE'} ${Math.min(game.stage + 1, game.mode === 'endless' ? Infinity : 12)}${game.mode === 'endless' ? '' : '/12'}</b><span>HEAT ${game.heat}/10</span><strong>${game.score} CACHE</strong></div><div class="dice">${game.dice.map((d, i) => `<button class="die ${game.locked[i] ? 'locked' : ''}" data-lock="${i}" ${ended || paused ? 'disabled' : ''} aria-label="${game.locked[i] ? 'Unlock' : 'Lock'} die ${i + 1}"><small>${game.locked[i] ? 'LOCKED' : 'DIE ' + (i + 1)}</small>${d}</button>`).join('')}</div><button class="reroll" data-action="reroll" ${game.rerolls < 1 || ended || paused ? 'disabled' : ''}>RECAST <small>${game.rerolls} LEFT</small></button><h2>Choose your mark</h2><div class="contracts">${available(
    game,
  )
    .map(
      (c) =>
        `<button class="contract ${c.family}" data-contract="${contracts.findIndex((x) => x.id === c.id)}" ${ended || paused ? 'disabled' : ''}>${sigil(c.family)}<span><b>${c.name}</b><small>${c.rule === 'ascending' ? '3 DISTINCT' : c.rule.toUpperCase()} · ${c.target}+ TOTAL</small><em>+${c.reward} CACHE · +${Math.max(1, c.heat - (game.tools.includes('falseBadge') ? 1 : 0))} HEAT IF MISSED</em></span></button>`,
    )
    .join(
      '',
    )}</div><p class="log" role="status">${game.log[0]}</p><div class="controls"><button data-action="pause">PAUSE</button><button data-action="shop">FENCE ${game.tools.length}/4</button></div>${shop ? fence() : ''}${ended || paused ? result() : ''}</section>`;
}
function fence() {
  return `<div class="overlay"><section><p class="kicker">CACHE IS BOTH SCORE AND CURRENCY</p><h2>THE FENCE</h2><p>${game.score} cache available.</p>${tools.map((t) => `<button class="tool" data-tool="${t}" ${game.tools.includes(t) || game.score < costs[t] ? 'disabled' : ''}><b>${names[t]} · ${game.tools.includes(t) ? 'OWNED' : costs[t] + ' CACHE'}</b><small>${descriptions[t]}</small></button>`).join('')}<button class="primary" data-action="shop">BACK TO THE JOB</button></section></div>`;
}
function result() {
  return `<div class="overlay"><section><p class="kicker">${paused ? 'THE CITY CAN WAIT' : game.status === 'won' ? 'THE CITY OWES YOU' : 'THE VAULT REMEMBERS'}</p><h1>${paused ? 'CASE PAUSED' : game.status === 'won' ? 'CLEAN GETAWAY' : 'CAUGHT IN THE LIGHT'}</h1><p>${game.score} cache · ${game.stage} contracts. ${paused ? 'Dice, locks and gear are saved.' : 'Collect missing treasures or try a different crew kit.'}</p><button class="primary" data-action="${paused ? 'resume' : 'again'}">${paused ? 'RESUME' : 'RUN IT BACK'}</button><button data-nav="menu">RETURN TO VELVET</button></section></div>`;
}
function guide() {
  return `<section class="page">${home}<h1>LOCK, RECAST, CHOOSE</h1><p>Clear a mark by meeting its dice pattern and total. Lock useful dice, recast the rest, then choose one of the offered marks. A success removes one heat; a miss adds heat.</p><div class="practice"><button data-lesson="lock" class="${lesson > 0 ? 'locked' : ''}">5 · ${lesson > 0 ? 'LOCKED' : 'LOCK ME'}</button><button data-lesson="roll">${lesson > 1 ? '5 · PAIR!' : '2 · RECAST ME'}</button></div><p>First lock the five, then recast the two. Finish 12 marks to escape; reaching 10 heat ends the case.</p><button class="primary" data-action="start" ${lesson < 2 ? 'disabled' : ''}>Start the first case</button><p>PAIRS: a duplicate. DISTINCT: three different faces. EVEN: two even faces. LOW: at least one 1–2. HIGH: at least one 5–6. SUM: any pattern.</p><p>Spend cache on tools at the Fence. Starting crew tools unlock as you collect unique treasures. Daily uses an empty starting kit for a fair comparison.</p></section>`;
}
function loadout() {
  const c = career();
  return `<section class="page">${home}<h1>THE CREW</h1><p>Choose up to two earned tools for new cases. A case already in progress keeps its kit. ${c.secured.length}/48 unique treasures found.</p>${tools.map((t, i) => `<article><h2>${names[t]}</h2><p>${descriptions[t]}</p><button data-equip="${t}" ${!c.unlocked.includes(t) ? 'disabled' : ''}>${c.equipped.includes(t) ? 'UNPACK' : c.unlocked.includes(t) ? 'PACK' : `COLLECT ${[4, 12, 24, 36][i]} TREASURES`}</button></article>`).join('')}</section>`;
}
function stats() {
  const c = career();
  return `<section class="page">${home}<h1>THE LEDGER</h1><p>${c.wins} clean exits · ${c.contracts} attempted marks · best ${c.bestCache} cache · daily best ${c.dailyBest}.</p><p>COLLECTION ${c.secured.length}/48</p><div class="collection">${contracts.map((cn) => `<span class="${c.secured.includes(cn.id) ? 'secured' : ''}">${sigil(cn.family)}<b>${cn.name}</b><small>${c.secured.includes(cn.id) ? 'SECURED' : 'UNFOUND'}</small></span>`).join('')}</div><h2>RECENT CASES</h2>${c.history.map((h) => `<p>${h.mode.toUpperCase()} · ${h.won ? 'ESCAPED' : 'CAUGHT'} · ${h.score} cache</p>`).join('')}</section>`;
}
function credits() {
  return `<section class="page">${home}${poster()}<h1>VELVET VAULT</h1><p>Original cut-paper thief, vault emblems, dice UI and synthesized muted tones. Palette research: Dicey Dungeons’ warm cream and bright accents; no reference art, audio or levels are bundled.</p><p>Small Worlds · Game 25 · No ads or purchases.</p></section>`;
}
function settingsView() {
  return `<section class="page">${home}<h1>CONTROL ROOM</h1>${[
    ['music', 'Music'],
    ['sfx', 'Effects'],
    ['reducedMotion', 'Reduced motion'],
  ]
    .map(
      ([k, l]) =>
        `<button class="setting" data-setting="${k}" aria-pressed="${settings[k as keyof AudioSettings]}"><b>${l}</b><span>${settings[k as keyof AudioSettings] ? 'ON' : 'OFF'}</span></button>`,
    )
    .join(
      '',
    )}<p>Progress stays on this device. Backgrounding pauses your case and audio.</p></section>`;
}
function bind() {
  root.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach(
    (x) =>
      (x.onclick = () => {
        screen = x.dataset.nav!;
        shop = false;
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-lock]').forEach(
    (x) =>
      (x.onclick = () => {
        if (paused) return;
        game = toggle(game, +x.dataset.lock!);
        save(game);
        sound.tone(220);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-contract]').forEach(
    (x) =>
      (x.onclick = () => {
        if (paused) return;
        const before = game;
        game = attempt(game, +x.dataset.contract!);
        recordContract(before, game);
        if (game.status !== 'playing') recordFinish(game);
        save(game);
        sound.tone(game.status === 'lost' ? 90 : 440);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(
    (x) =>
      (x.onclick = () => {
        game = buy(game, x.dataset.tool as Tool);
        save(game);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach(
    (x) =>
      (x.onclick = () => {
        setEquipped(x.dataset.equip as Tool);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-lesson]').forEach(
    (x) =>
      (x.onclick = () => {
        if (x.dataset.lesson === 'lock') lesson = 1;
        else if (lesson === 1) lesson = 2;
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(
    (x) =>
      (x.onclick = () => {
        sound.unlock();
        const a = x.dataset.action;
        if (a === 'reroll') game = reroll(game);
        else if (a === 'learn') {
          screen = 'guide';
          lesson = 0;
        } else if (a === 'start' || a === 'again') {
          begin(
            game.mode === 'daily' && a === 'again'
              ? 'daily'
              : game.mode === 'endless' && a === 'again'
                ? 'endless'
                : 'run',
          );
          return;
        } else if (a === 'continue') {
          screen = 'play';
          paused = false;
        } else if (a === 'daily' || a === 'endless') {
          begin(a);
          return;
        } else if (a === 'pause') paused = true;
        else if (a === 'resume') paused = false;
        else if (a === 'shop') shop = !shop;
        save(game);
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-setting]').forEach(
    (x) =>
      (x.onclick = () => {
        const k = x.dataset.setting as keyof AudioSettings;
        settings[k] = !settings[k];
        sound.settings = settings;
        writeStored('velvet-vault-settings', settings);
        render();
      }),
  );
}
Object.defineProperty(window, '__velvetVault', {
  value: () => structuredClone({ game, career: career(), screen, paused, settings }),
  writable: false,
  configurable: false,
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'play') {
    paused = true;
    save(game);
    render();
  }
});
addEventListener('pagehide', () => {
  save(game);
  sound.stop();
});
registerPWA();
render();
