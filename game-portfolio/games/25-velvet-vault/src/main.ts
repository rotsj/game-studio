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
  available,
  assess,
  chapter,
  contracts,
  costs,
  saveValid,
  hashDay,
  type Tool,
} from './rules';
import { createVelvetHost } from './sim/kernel';
import {
  career,
  load,
  loadCheckpoint,
  recordContract,
  recordFinish,
  save,
  saveCheckpoint,
  setEquipped,
} from './session';
import { glyph, pips, vault, hand } from './art';
const host = createVelvetHost();
function bootGame() {
  const checkpoint = loadCheckpoint();
  if (checkpoint) {
    try {
      const snap = host.load(checkpoint);
      if (saveValid(snap.entities)) return snap.entities;
    } catch {
      /* Fall back to primary save if checkpoint is corrupt or stale. */
    }
  }
  const loaded = load();
  return host.dispatch({ type: 'HYDRATE_RUN', payload: { game: loaded } }).snapshot.entities;
}
let game = bootGame(),
  screen = 'menu',
  paused = false,
  shop = false,
  selected = game.hand[0],
  firstTouch = false,
  retryMs = 0;
let feedback = '',
  feedbackKind = '',
  previousScreen = 'menu';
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
const sound = new Sound(settings, [130.81, 155.56, 196, 146.83], 'triangle');
const root = document.querySelector<HTMLDivElement>('#app')!;
const toolList: Tool[] = ['velvetGlove', 'wireCutter', 'falseBadge', 'luckyCharm'];
const names = {
  velvetGlove: 'Velvet glove',
  wireCutter: 'Wire cutter',
  falseBadge: 'False badge',
  luckyCharm: 'Lucky charm',
};
const descriptions = {
  velvetGlove: '+1 recast per vault',
  wireCutter: 'Bypass pairs & distinct faces',
  falseBadge: '−1 heat on a miss',
  luckyCharm: '−1 target total',
};
const ruleNames: Record<string, string> = {
  pairs: 'One pair',
  ascending: '4 distinct',
  even: '3 even',
  low: 'Two 1–2s',
  high: 'Two 5–6s',
  sum: 'Any faces',
};
const home = '<button class="back" data-nav="menu">← Back to the vault</button>';
const escapeText = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const digits = (n: number) => String(n).padStart(2, '0');
function persist() {
  save(game);
  saveCheckpoint(host.save());
}
function begin(mode: 'run' | 'daily' | 'endless', retry = false) {
  const at = performance.now();
  game = host.dispatch({
    type: 'START_RUN',
    payload: {
      seed: mode === 'daily' ? hashDay(new Date().toISOString().slice(0, 10)) : Date.now(),
      mode,
      tools: mode === 'daily' ? [] : career().equipped,
      day: new Date().getUTCDate(),
    },
  }).snapshot.entities;
  selected = game.hand[0];
  screen = 'play';
  paused = false;
  shop = false;
  firstTouch = false;
  feedback = '';
  feedbackKind = '';
  persist();
  render();
  if (retry)
    requestAnimationFrame(() => {
      retryMs = performance.now() - at;
    });
}
function render() {
  document.documentElement.classList.toggle('quiet', settings.reducedMotion);
  if (screen === 'play' && !paused && !shop && game.status === 'playing') sound.resume();
  else sound.stop();
  root.innerHTML = `<main class="shell ${screen === 'play' ? 'playing' : ''}"><header class="masthead"><button class="wordmark" data-nav="menu" aria-label="Velvet Vault home"><span class="monogram">V<span>V</span></span><span>VELVET VAULT<small>THE MIDNIGHT COLLECTION</small></span></button><button class="icon-button" ${screen === 'play' ? 'data-action="pause" aria-label="Pause"' : 'data-nav="settings" aria-label="Settings"'}>${glyph(screen === 'play' ? 'pause' : 'settings')}</button></header>${screen === 'menu' ? menu() : screen === 'play' ? board() : screen === 'stats' ? stats() : screen === 'loadout' ? loadout() : screen === 'credits' ? credits() : settingsView()}</main>`;
  bind();
}
function menu() {
  const c = career();
  return `<section class="hero"><p class="eyebrow">A LITTLE LUCK. A CLEAN GETAWAY.</p><h1>Velvet<br><em>Vault</em></h1><div class="hero-art">${vault(true)}<span class="edition">Nº 25 / AFTER HOURS</span></div><div class="title-stats"><span><b>05</b> DICE</span><i>◇</i><span><b>12</b> VAULTS</span><i>◇</i><span><b>01</b> WAY OUT</span></div><div class="menu-actions"><button class="primary" data-action="start">Open a case ${glyph('arrow')}</button>${game.stage || game.misses || game.log.length > 1 ? '<button data-action="continue">Continue the case</button>' : ''}<div class="menurow"><button data-action="daily">Daily vault</button><button data-action="endless">Endless night</button></div></div><div class="meta-links"><button data-nav="loadout">Crew kit</button><button data-nav="stats">Ledger <span>${c.secured.length}/48</span></button><button data-nav="credits" aria-label="Credits">Nº 25</button></div><p class="edition">HIGH STAKES. SOFT HANDS.</p></section>`;
}
function board() {
  const ended = game.status !== 'playing',
    disabled = ended || paused || shop,
    c = contracts[selected],
    a = assess(game, selected),
    wing = chapter(game);
  const first = game.stage === 0 && game.misses === 0 && !firstTouch && game.log.length === 1;
  const activeStage = Math.min(game.stage, 11);
  return `<section class="board ${game.heat >= 7 ? 'danger' : ''}" data-stage="${game.stage}">
  <section class="heat-meter" aria-label="Laser heat ${game.heat} of 10"><div class="readout"><span><i class="alarm-dot"></i> LASER HEAT</span><b>${digits(game.heat)}<span>/10</span></b></div><div class="heat-pips">${Array.from({ length: 10 }, (_, i) => `<i class="${i < game.heat ? 'hot' : ''}"></i>`).join('')}</div></section>
  <div class="journey"><div><span class="eyebrow">${wing.name}</span><b>${digits(game.stage + 1)}<small> / ${game.mode === 'endless' ? '∞' : '12'}</small></b></div><div class="stage-track" aria-label="${game.stage} vaults secured">${Array.from({ length: 12 }, (_, i) => `<i class="${i < game.stage ? 'done' : i === activeStage ? 'current' : ''}"></i>`).join('')}</div></div>
  <section class="contract-card ${a.valid ? 'ready' : ''}" aria-label="Vault contract"><div class="contract-tabs" aria-label="Choose a contract">${available(
    game,
  )
    .map((mark) => {
      const idx = contracts.indexOf(mark);
      return `<button data-contract="${idx}" ${disabled ? 'disabled' : ''} class="${idx === selected ? 'selected' : ''}" aria-label="Select ${mark.name}" aria-pressed="${idx === selected}">${glyph(mark.family)}<span>${mark.family}</span>${assess(game, idx).valid ? glyph('check', 'tab-check') : ''}</button>`;
    })
    .join(
      '',
    )}</div><div class="contract-face"><span class="eyebrow">CONTRACT Nº ${digits(selected + 1)}</span><div class="contract-seal">${glyph(c.family)}</div><h2>${c.name}</h2><div class="requirements"><span class="${a.valid ? 'met' : ''}">${glyph(a.valid ? 'check' : 'lock')} ${game.tools.includes('wireCutter') && ['pairs', 'ascending'].includes(c.rule) ? 'Any faces' : ruleNames[c.rule]}</span><span><b>${game.dice.reduce((a, b) => a + b, 0)}</b><small> / ${a.target}+</small></span></div><span class="contract-preview" aria-hidden="true">${glyph(a.valid ? 'diamond' : 'lock')} ${a.valid ? `+${a.reward} CACHE` : `+${a.heat} HEAT`}</span></div><div class="contract-foot"><span>${wing.rule}</span><span class="risk">${glyph('lock')} +${a.heat}</span></div></section>
  <section class="felt-tray" aria-label="Five dice locking tray"><div class="tray-top"><span>THE HAND</span><span>${game.locked.filter(Boolean).length}<small> / 5 LOCKED</small></span></div><div class="dice">${game.dice.map((d, i) => `<button class="die ${game.locked[i] ? 'locked' : ''} ${first && i === 0 ? 'first-move' : ''}" data-lock="${i}" aria-label="${game.locked[i] ? 'Unlock' : 'Lock'} die ${i + 1}, face ${d}" aria-pressed="${game.locked[i]}" ${disabled ? 'disabled' : ''}>${pips(d)}<span class="lock-indicator">${glyph(game.locked[i] ? 'lock' : 'unlock')}</span><span class="lock-preview">${glyph(game.locked[i] ? 'unlock' : 'lock')}</span>${first && i === 0 ? hand : ''}</button>`).join('')}</div><div class="tray-bottom"><span class="recasts">${Array.from({ length: 3 }, (_, i) => `<i class="${i < game.rerolls ? 'filled' : ''}"></i>`).join('')} ${game.rerolls} RECASTS</span><span class="${wing.rerollHeat ? 'risk' : ''}">${wing.rerollHeat ? `+${wing.rerollHeat} HEAT / ROLL` : 'NO HEAT / ROLL'}</span></div></section>
  <div class="loot-strip"><div><small>CACHE</small><b>${game.score}</b></div><p class="feedback ${feedbackKind}" role="status">${feedback || (game.combo ? `${game.combo} CLEAN · ×${Math.min(4, game.combo + 1)} NEXT` : 'THE NIGHT IS YOURS')}</p><div class="chain"><b>×${a.multiplier}</b><small>${game.combo ? 'CHAIN' : 'PAYOUT'}</small></div></div>
  <div class="tool-belt" aria-label="Two crew tool slots">${Array.from({ length: 2 }, (_, i) => {
    const t = game.tools[i];
    return `<button data-action="shop" class="tool-chip" ${disabled ? 'disabled' : ''} aria-label="${t ? names[t] + ': ' + descriptions[t] : 'Empty tool slot. Visit the fence'}">${glyph(t ?? 'diamond')}<span>${t ? names[t] : 'Empty slot'}<small>${t ? 'ACTIVE' : 'THE FENCE'}</small></span>${t ? '' : '+'}</button>`;
  }).join('')}</div>
  <div class="split-actions"><button class="roll-action" data-action="reroll" ${disabled || game.rerolls < 1 || game.locked.every(Boolean) ? 'disabled' : ''}>${glyph('roll')}<span>Roll<small>${game.rerolls} LEFT</small></span></button><button class="cash-action ${a.valid ? 'valid' : ''}" data-action="cash" ${disabled ? 'disabled' : ''}><span>Cash in<small>${a.valid ? `+${a.reward} CACHE · ×${a.multiplier}` : `RISK +${a.heat} HEAT`}</small></span>${glyph(a.valid ? 'arrow' : 'lock')}</button></div>
  ${shop ? fence() : ''}${ended || paused ? result() : ''}</section>`;
}
function fence() {
  return `<div class="overlay"><section class="modal" role="dialog" aria-modal="true" aria-label="The fence"><p class="eyebrow">${game.score} CACHE · ${game.tools.length}/2 SLOTS</p><h1>The fence</h1>${toolList.map((t) => `<button class="tool" data-tool="${t}" ${game.tools.includes(t) || game.score < costs[t] || game.tools.length >= 2 ? 'disabled' : ''}>${glyph(t)}<span><b>${names[t]}</b><small>${descriptions[t]}</small></span><strong>${game.tools.includes(t) ? '✓' : costs[t]}</strong></button>`).join('')}<button class="primary" data-action="shop">Back to the job ${glyph('arrow')}</button></section></div>`;
}
function result() {
  const won = game.status === 'won';
  return `<div class="overlay"><section class="modal result" role="dialog" aria-modal="true" aria-label="${paused ? 'Case paused' : 'Case result'}"><span class="result-sigil ${won ? '' : 'risk'}">${glyph(paused ? 'pause' : won ? 'diamond' : 'lock')}</span><p class="eyebrow">${paused ? 'THE CITY CAN WAIT' : won ? 'TWELVE VAULTS. ONE GHOST.' : 'THE HOUSE CAUGHT ON'}</p><h1>${paused ? 'Night on<br>hold.' : won ? 'Clean<br><em>getaway.</em>' : 'One risk<br><em>too many.</em>'}</h1>${!paused ? `<p class="result-note">${won ? 'Every vault opened. Every chip earned.' : `${escapeText(game.log[0])}<br>${12 - Math.min(game.stage, 12)} vault${game.stage === 11 ? '' : 's'} from a clean getaway.`}</p><div class="result-score"><strong>${game.score}</strong><span>CACHE SECURED</span></div><div class="result-facts"><span>${game.stage}<small>VAULTS</small></span><span>×${Math.min(4, game.bestCombo)}<small>BEST CHAIN</small></span><span>${game.heat}/10<small>HEAT</small></span></div>` : ''}<button class="primary" data-action="${paused ? 'resume' : 'again'}">${paused ? 'Back to the job' : 'Try another case'} ${glyph('arrow')}</button>${paused ? '<button data-nav="settings">Sound & motion</button>' : ''}<button class="back" data-nav="menu">Return to velvet</button></section></div>`;
}
function loadout() {
  const c = career();
  return `<section class="page">${home}<p class="eyebrow">TWO SLOTS. MAKE THEM COUNT.</p><h1>The crew</h1>${toolList.map((t, i) => `<article><div>${glyph(t)}<h2>${names[t]}</h2></div><p>${descriptions[t]}</p><button data-equip="${t}" ${!c.unlocked.includes(t) ? 'disabled' : ''}>${c.equipped.includes(t) ? 'Unpack' : c.unlocked.includes(t) ? 'Pack tool' : `Find ${[0, 12, 24, 36][i]} treasures`}</button></article>`).join('')}</section>`;
}
function stats() {
  const c = career();
  return `<section class="page">${home}<p class="eyebrow">${c.secured.length} / 48 TREASURES</p><h1>The ledger</h1><p>${c.wins} escapes · ${c.bestCache} best cache · ${c.dailyBest} daily best</p><div class="collection">${contracts.map((cn) => `<span class="${c.secured.includes(cn.id) ? 'secured' : ''}">${glyph(cn.family)}<b>${cn.name}</b><small>${c.secured.includes(cn.id) ? 'SECURED' : 'UNFOUND'}</small></span>`).join('')}</div></section>`;
}
function credits() {
  return `<section class="page">${home}${vault()}<h1>Velvet Vault</h1><p>Original vault engraving, ivory dice, crew emblems and a synthesized after-hours score.</p><p>Small Worlds · Nº 25</p></section>`;
}
function settingsView() {
  return `<section class="page"><button class="back" data-action="settingsBack">← Back</button><p class="eyebrow">SET THE MOOD</p><h1>After hours</h1>${[
    ['music', 'Music'],
    ['sfx', 'Effects'],
    ['reducedMotion', 'Reduced motion'],
  ]
    .map(
      ([k, l]) =>
        `<button class="setting" data-setting="${k}" aria-pressed="${settings[k as keyof AudioSettings]}"><b>${l}</b><span>${settings[k as keyof AudioSettings] ? 'ON' : 'OFF'}</span></button>`,
    )
    .join('')}<p>Your case saves on this device. Leaving the game pauses the night.</p></section>`;
}
function commit(action: () => void) {
  action();
  persist();
  render();
}
function bind() {
  root.querySelectorAll<HTMLButtonElement>('button').forEach((button) => {
    button.addEventListener('pointerdown', () => {
      if (button.disabled) return;
      sound.unlock();
      button.classList.add('pressed');
      if (screen === 'play') {
        firstTouch = true;
        root.querySelector('.ghost-hand')?.remove();
        root.querySelector('.first-move')?.classList.remove('first-move');
      }
      if (button.dataset.action === 'cash')
        root.querySelector('.contract-card')?.classList.add('previewing');
    });
    const release = () => {
      button.classList.remove('pressed');
      root.querySelector('.contract-card')?.classList.remove('previewing');
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('pointerleave', release);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach(
    (x) =>
      (x.onclick = () => {
        previousScreen = screen;
        screen = x.dataset.nav!;
        shop = false;
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-lock]').forEach(
    (x) =>
      (x.onclick = () => {
        if (paused || shop) return;
        commit(() => {
          game = host.dispatch({
            type: 'TOGGLE_DIE',
            payload: { index: +x.dataset.lock! },
          }).snapshot.entities;
          sound.tone(196 * 2 ** (+x.dataset.lock! / 12), 0.09, 0.035);
        });
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-contract]').forEach(
    (x) =>
      (x.onclick = () => {
        selected = +x.dataset.contract!;
        feedback = '';
        render();
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(
    (x) =>
      (x.onclick = () =>
        commit(() => {
          game = host.dispatch({
            type: 'BUY_TOOL',
            payload: { tool: x.dataset.tool as Tool },
          }).snapshot.entities;
        })),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach(
    (x) =>
      (x.onclick = () => {
        setEquipped(x.dataset.equip as Tool);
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
  root.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(
    (x) =>
      (x.onclick = () => {
        const a = x.dataset.action;
        if (a === 'start' || a === 'again') {
          begin(a === 'again' ? game.mode : 'run', a === 'again');
          return;
        }
        if (a === 'daily' || a === 'endless') {
          begin(a);
          return;
        }
        if (a === 'cash' && !paused && !shop) {
          const before = game,
            prediction = assess(game, selected);
          game = host.dispatch({
            type: 'ATTEMPT',
            payload: { index: selected },
          }).snapshot.entities;
          recordContract(before, game);
          selected = game.hand[0];
          feedback = prediction.valid
            ? `+${game.lastGain} · ${game.lastBonus} RECAST BONUS`
            : `+${prediction.heat} HEAT · CHAIN BROKEN`;
          feedbackKind = prediction.valid ? 'success' : 'risk';
          sound.tone(
            prediction.valid ? 329.63 * 2 ** ((Math.max(1, game.combo) - 1) / 12) : 98,
            0.24,
            0.055,
          );
          if (prediction.valid && game.stage % 4 === 0)
            feedback = `${chapter(game).name.toUpperCase()} UNLOCKED`;
        } else if (a === 'reroll' && !paused && !shop) {
          game = host.dispatch({ type: 'REROLL', payload: {} }).snapshot.entities;
          feedback = '';
          sound.tone(146.83, 0.12, 0.04);
        } else if (a === 'continue') {
          screen = 'play';
          paused = false;
          selected = game.hand[0];
        } else if (a === 'pause') paused = true;
        else if (a === 'resume') paused = false;
        else if (a === 'shop') shop = !shop;
        else if (a === 'settingsBack') screen = previousScreen;
        if (game.status !== 'playing') recordFinish(game);
        persist();
        render();
      }),
  );
}
Object.defineProperty(window, '__velvetVault', {
  value: () =>
    structuredClone({
      game,
      career: career(),
      screen,
      paused,
      settings,
      selected,
      firstTouch,
      retryMs,
    }),
  writable: false,
  configurable: false,
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'play') {
    paused = true;
    persist();
    render();
  }
});
addEventListener('pagehide', () => {
  persist();
  sound.stop();
});
registerPWA();
render();
