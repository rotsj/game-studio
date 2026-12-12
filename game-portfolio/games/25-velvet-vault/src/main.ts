import './style.css';
import {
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
  valid,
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
import { glyph, hand } from './art';
import { AuctionSound } from './audio';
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
  return host.dispatch({ type: 'HYDRATE_RUN', payload: { game: loaded } })
    .snapshot.entities;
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
const sound = new AuctionSound(settings);
const root = document.querySelector<HTMLDivElement>('#app')!;
const wideDesk = matchMedia('(min-width:800px)');
wideDesk.addEventListener('change', () => render());
const toolList: Tool[] = [
  'velvetGlove',
  'wireCutter',
  'falseBadge',
  'luckyCharm',
];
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
const home =
  '<button class="back" data-nav="menu">← Back to the vault</button>';
const escapeText = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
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
      seed:
        mode === 'daily'
          ? hashDay(new Date().toISOString().slice(0, 10))
          : Date.now(),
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
// Reconcile the small DOM in place. Die buttons and the cabinet scroll container stay
// mounted while their contents change, preserving focus and continuous pointer input.
function syncChildren(current: Element, incoming: Element) {
  // The assembled arcade injects its own navigation beside menu headings.
  // Keep its live controls outside the game's positional matching.
  const owned = Array.from(current.childNodes).filter(
    (node) =>
      !(
        node instanceof Element &&
        node.classList.contains('small-worlds-menu-tools')
      ),
  );
  for (let i = 0; i < incoming.childNodes.length; i++) {
    const src = incoming.childNodes[i],
      dst = owned[i];
    if (dst?.isEqualNode(src)) continue;
    if (!dst || dst.nodeName !== src.nodeName) {
      const copy = src.cloneNode(true);
      if (dst) current.replaceChild(copy, dst);
      else current.appendChild(copy);
    } else if (src instanceof Element && dst instanceof Element) {
      const changedLedger =
        src.getAttribute('data-ledger') !== dst.getAttribute('data-ledger');
      for (const attr of Array.from(dst.attributes))
        if (!src.hasAttribute(attr.name)) dst.removeAttribute(attr.name);
      for (const attr of Array.from(src.attributes))
        if (dst.getAttribute(attr.name) !== attr.value)
          dst.setAttribute(attr.name, attr.value);
      if (
        !src.hasAttribute('data-ledger') ||
        dst.childElementCount === 0 ||
        changedLedger
      )
        syncChildren(dst, src);
    } else if (dst.nodeValue !== src.nodeValue) dst.nodeValue = src.nodeValue;
  }
  for (let i = incoming.childNodes.length; i < owned.length; i++)
    owned[i].remove();
}

const district = () => Math.min(2, Math.floor(game.stage / 4));
const wingNames = ['Quiet Wing', 'Laser Wing', 'High Stakes'];
const romans = ['I', 'II', 'III'];
const mark =
  '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M4 9 14 31 20 17 26 31 36 9M8 9l6 14 6-14 6 14 6-14M3 5h34M15 35h10" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const photo = (id: string) => `./auction/${id}.webp`;
function render() {
  document.documentElement.classList.toggle('quiet', settings.reducedMotion);
  sound.scene(
    district(),
    screen === 'play' && !paused && !shop && game.status === 'playing',
  );
  const temp = document.createElement('template');
  temp.innerHTML = `<main class="shell ${screen === 'play' ? 'playing' : ''}"><header class="masthead"><button class="wordmark" data-nav="menu" aria-label="Velvet Vault home">${mark}<span>Velvet Vault<small>THE MIDNIGHT AUCTION</small></span></button><button class="icon-button" ${screen === 'play' ? 'data-action="pause" aria-label="Pause"' : 'data-nav="settings" aria-label="Settings"'}>${glyph(screen === 'play' ? 'pause' : 'settings')}</button></header>${screen === 'menu' ? menu() : screen === 'play' ? board() : screen === 'stats' ? stats() : screen === 'loadout' ? loadout() : screen === 'credits' ? credits() : settingsView()}</main>`;
  const el = temp.content.firstElementChild!;
  if (root.firstElementChild) {
    root.firstElementChild.className = el.className;
    syncChildren(root.firstElementChild, el);
  } else root.append(el);
  const modal = root.querySelector<HTMLElement>('.overlay');
  if (modal) {
    root.querySelector<HTMLElement>('.masthead')!.inert = true;
    for (const sibling of Array.from(modal.parentElement!.children))
      if (sibling instanceof HTMLElement && sibling !== modal)
        sibling.inert = true;
    if (!modal.contains(document.activeElement))
      modal
        .querySelector<HTMLElement>('button:not(:disabled)')
        ?.focus({ preventScroll: true });
  }
  bind();
}
function menu() {
  const c = career();
  return `<section class="hero"><div class="case-art" role="img" aria-label="A closed emerald velvet auction case with gilt fittings"></div><div class="cover-copy"><p class="eyebrow">THE MIDNIGHT COLLECTION</p><h1>Velvet <em>Vault</em></h1><p class="intro">Five dice. Twelve vaults. Claim a treasure before the heat catches up.</p><div class="menu-actions"><button class="primary" data-action="start">Open a case ${glyph('arrow')}</button>${game.stage || game.misses || game.log.length > 1 ? '<button data-action="continue">Continue the case</button>' : ''}<div class="menurow"><button data-action="daily">Daily vault</button><button data-action="endless">Endless night</button></div></div><div class="meta-links"><button data-nav="loadout">Crew kit</button><button data-nav="stats">Ledger <span>${c.secured.length}/48</span></button><button data-nav="credits">Credits</button></div></div></section>`;
}

let savedCabinet = { key: '', html: '' };
function cabinet() {
  const c = career(),
    next = [12, 24, 36].find((n) => n > c.secured.length);
  const key = c.secured.join(',') || 'empty';
  if (savedCabinet.key === key) return savedCabinet.html;
  const ordered = contracts
    .map((cn, i) => ({ cn, i, recovered: c.secured.indexOf(cn.id) }))
    .sort((a, b) => b.recovered - a.recovered);
  const html = `<div class="cab-heading"><div><p class="eyebrow">PRIVATE COLLECTION</p><h2>The ledger</h2></div><strong>${digits(c.secured.length)}<small> /48</small></strong></div><p class="unlock-note">${next ? `${next - c.secured.length} new treasures to unlock ${names[toolList[next / 12]]}.` : 'All starting tools unlocked.'}</p><div class="collection" data-ledger="${key}">${ordered.map(({ cn, i }) => `<span data-lot="${cn.id}" class="${c.secured.includes(cn.id) ? 'secured' : ''}"><i class="thumb" style="background-image:url('${photo(cn.family + '-cabinet')}');background-position:${((i % 8) * 100) / 7}% 50%" aria-hidden="true"></i><b>${cn.name}</b><small>${c.secured.includes(cn.id) ? '✓ SECURED' : 'UNFOUND'}</small></span>`).join('')}</div>`;
  savedCabinet = { key, html };
  return html;
}
function sideCabinet() {
  if (!wideDesk.matches) return '';
  const html = cabinet(),
    key = savedCabinet.key;
  const mounted =
    root.querySelector('.side-cabinet')?.getAttribute('data-ledger') === key;
  return `<aside class="side-cabinet" aria-label="Collection cabinet" data-ledger="${key}">${mounted ? '' : html}</aside>`;
}
function board() {
  const ended = game.status !== 'playing',
    disabled = ended || paused || shop;
  const c = contracts[selected],
    a = assess(game, selected),
    wing = chapter(game);
  const first =
    !firstTouch &&
    game.stage === 0 &&
    game.misses === 0 &&
    game.log.length === 1;
  const locked = game.locked.filter(Boolean).length,
    total = game.dice.reduce((x, y) => x + y, 0);
  const bypass =
    game.tools.includes('wireCutter') &&
    ['pairs', 'ascending'].includes(c.rule);
  const pattern = bypass || valid({ ...c, target: 0 }, game.dice);
  return `<section class="board ${game.heat >= 7 ? 'danger' : ''}" data-stage="${game.stage}" data-wing="${district()}">
  <div class="instrument"><div class="journey"><span class="eyebrow">DISTRICT ${romans[district()]}</span><b>${wingNames[district()]}</b></div><div class="heat-meter" aria-label="Laser heat ${game.heat} of 10"><div class="readout"><span>LASER HEAT</span><b>${digits(game.heat)}<small>/10</small></b></div><div class="heat-pips">${Array.from({ length: 10 }, (_, i) => `<i class="${i < game.heat ? 'hot' : ''}"></i>`).join('')}</div></div></div>
  <section class="contract-card ${a.valid ? 'ready' : ''}" aria-label="Vault contract"><div class="catalog-heading"><span class="eyebrow">AUCTION CATALOGUE</span><span>VAULT ${digits(Math.min(game.stage + 1, game.mode === 'endless' ? Infinity : 12))} / ${game.mode === 'endless' ? '∞' : '12'}</span></div><div class="contract-tabs" aria-label="Choose a contract">${available(
    game,
  )
    .map((mark, i) => {
      const idx = game.hand[i];
      return `<button data-contract="${idx}" ${disabled ? 'disabled' : ''} class="${idx === selected ? 'selected' : ''}" aria-label="Select ${mark.name}" aria-pressed="${idx === selected}">${glyph(mark.family)}<span>${mark.family}</span>${assess(game, idx).valid ? glyph('check', 'tab-check') : ''}</button>`;
    })
    .join(
      '',
    )}</div><div class="showcase"><div class="object-plate"><span class="lot-id">LOT ${digits(selected + 1)}</span><img class="treasure" src="${photo(c.id)}" alt="${c.name} from the ${c.family} collection"><span class="stand"></span></div><div class="contract-face"><div class="caption"><div><p class="eyebrow">${c.family.toUpperCase()} COLLECTION</p><h2>${c.name}</h2></div><span class="valuation ${a.valid ? '' : 'at-risk'}"><b>+${a.valid ? a.reward : a.heat}</b><small>${a.valid ? 'CACHE' : 'HEAT'}</small></span></div><div class="requirements"><span class="${pattern ? 'met' : ''}"> ${glyph(bypass ? 'sum' : c.rule, 'rule-cut')}${bypass ? 'Any faces' : ruleNames[c.rule]}${glyph(pattern ? 'check' : 'lock')}</span><span class="${total >= a.target ? 'met' : ''}">${glyph(total >= a.target ? 'check' : 'lock')}Total <b>${total}</b> / ${a.target}+</span></div></div><span class="contract-preview" aria-hidden="true">${glyph(a.valid ? 'diamond' : 'lock')} ${a.valid ? `+${a.reward} cache` : `+${a.heat} heat`}</span></div></section>
  <section class="desk"><section class="felt-tray" aria-label="Five dice locking tray"><div class="tray-top"><span>The hand</span><span>${locked}<small> / 5 HELD</small></span></div><div class="dice">${game.dice.map((d, i) => `<button class="die ${game.locked[i] ? 'locked' : ''} ${first && i === 0 ? 'first-move' : ''}" data-lock="${i}" aria-label="${game.locked[i] ? 'Unlock' : 'Lock'} die ${i + 1}, face ${d}" aria-pressed="${game.locked[i]}" ${disabled ? 'disabled' : ''}><img class="pip-art" src="${photo('die-' + d)}" alt=""><span class="tumble" style="--row:${(d - 1) * 20}%"></span><span class="lock-indicator"></span><span class="lock-preview">${glyph(game.locked[i] ? 'unlock' : 'lock')}</span>${first && i === 0 ? hand : ''}</button>`).join('')}</div><div class="tray-bottom"><span>${locked === 5 ? 'Release a die to roll' : game.rerolls ? 'Tap dice to hold' : 'No recasts left'}</span><span>${wing.rerollHeat ? '+1 heat / roll' : 'Free recasts'}</span></div></section>
  <div class="loot-strip"><div><small>CACHE</small><b>${game.score}</b></div><p class="feedback ${feedbackKind}" role="status">${feedback || ''}</p><div class="chain"><small>PAYOUT</small><b>×${a.multiplier}</b></div></div>
  <div class="tool-belt" aria-label="Two crew tool slots">${Array.from(
    { length: 2 },
    (_, i) => {
      const t = game.tools[i];
      return `<button data-action="shop" class="tool-chip" ${disabled ? 'disabled' : ''} aria-label="${t ? names[t] + ': ' + descriptions[t] : 'Empty tool slot. Visit the fence'}">${glyph(t ?? 'diamond')}<span><small>SLOT 0${i + 1}</small>${t ? names[t] : 'Visit the fence'}</span>${t ? '' : '+'}</button>`;
    },
  ).join('')}</div>
  <div class="split-actions"><button class="roll-action" data-action="reroll" ${disabled || game.rerolls < 1 || locked === 5 ? 'disabled' : ''}>${glyph('roll')}<span>Roll<small>${game.rerolls} RECASTS</small></span></button><button class="cash-action ${a.valid ? 'valid' : ''}" data-action="cash" ${disabled ? 'disabled' : ''}><span>Cash in<small>${a.valid ? `+${a.reward} CACHE · ×${a.multiplier}` : `RISK +${a.heat} HEAT`}</small></span>${glyph(a.valid ? 'arrow' : 'lock')}</button></div></section>
  ${sideCabinet()}
  ${shop ? fence() : ''}${ended || paused ? result() : ''}</section>`;
}
function fence() {
  return `<div class="overlay"><section class="modal" role="dialog" aria-modal="true" aria-label="The fence"><p class="eyebrow">${game.score} CACHE · ${game.tools.length}/2 SLOTS</p><h2>The fence</h2>${toolList.map((t) => `<button class="tool" data-tool="${t}" ${game.tools.includes(t) || game.score < costs[t] || game.tools.length >= 2 ? 'disabled' : ''}>${glyph(t)}<span><b>${names[t]}</b><small>${descriptions[t]}</small></span><strong>${game.tools.includes(t) ? 'Equipped' : game.tools.length >= 2 ? 'Slots full' : game.score < costs[t] ? `Need ${costs[t] - game.score} more` : `${costs[t]} cache`}</strong></button>`).join('')}<button class="primary" data-action="shop">Back to the job ${glyph('arrow')}</button></section></div>`;
}
function result() {
  const won = game.status === 'won';
  return `<div class="overlay"><section class="modal result" role="dialog" aria-modal="true" aria-label="${paused ? 'Case paused' : 'Case result'}"><span class="result-sigil ${paused ? 'pause-sigil' : won ? '' : 'risk'}">${glyph(paused ? 'pause' : won ? 'diamond' : 'lock')}</span><p class="eyebrow">${paused ? 'CASE PAUSED' : 'FINAL AUCTION RECEIPT'}</p><h2>${paused ? 'Night on<br>hold.' : won ? 'Clean getaway' : 'Case closed'}</h2>${!paused ? `<p class="result-note">${won ? 'All twelve vaults secured.' : escapeText(game.log[0])}</p><dl class="bill-lines"><div><dt>Last claim</dt><dd>+${game.lastGain} cache</dd></div><div><dt>Included recast bonus</dt><dd>+${game.lastBonus}</dd></div><div><dt>Missed claims</dt><dd>${game.misses}</dd></div></dl><div class="result-score"><strong>${game.score}</strong><span>CACHE SECURED</span></div><div class="result-facts"><span>${game.stage}<small>VAULTS</small></span><span>×${Math.min(4, game.bestCombo)}<small>BEST CHAIN</small></span><span>${game.heat}/10<small>HEAT</small></span></div>` : ''}<button class="primary" data-action="${paused ? 'resume' : 'again'}">${paused ? 'Back to the job' : 'Try another case'} ${glyph('arrow')}</button>${paused ? '<button data-nav="settings">Sound & motion</button>' : ''}<button class="back" data-nav="menu">Return to velvet</button></section></div>`;
}
function loadout() {
  const c = career();
  return `<section class="page">${home}<p class="eyebrow">TWO SLOTS. MAKE THEM COUNT.</p><h1>The crew</h1>${toolList.map((t, i) => `<article><div>${glyph(t)}<h2>${names[t]}</h2></div><p>${descriptions[t]}</p><button data-equip="${t}" ${!c.unlocked.includes(t) ? 'disabled' : ''}>${c.equipped.includes(t) ? 'Unpack' : c.unlocked.includes(t) ? 'Pack tool' : `Find ${[0, 12, 24, 36][i]} treasures`}</button></article>`).join('')}</section>`;
}
function stats() {
  const c = career();
  return `<section class="page ledger-page">${home}<h1>The ledger</h1><p>${c.wins} escapes · ${c.bestCache} best cache · ${c.dailyBest} daily best</p>${cabinet()}</section>`;
}
function credits() {
  return `<section class="page">${home}<h1>Velvet Vault</h1><p>Original treasure illustrations, engraved fittings, modeled ivory dice and three after-hours jazz arrangements. All artwork, composition and synthesized recordings were created for Small Worlds.</p><p>Small Worlds · Nº 25</p></section>`;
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
    .join(
      '',
    )}<p>Your case saves on this device. Leaving the game pauses the night.</p></section>`;
}
function commit(action: () => void) {
  action();
  persist();
  render();
}
function bind() {
  root.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach(
    (x) =>
      (x.onclick = () => {
        sound.stop();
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
          sound.cue(game.locked[+x.dataset.lock!] ? 'latch' : 'release');
        });
      }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-contract]').forEach(
    (x) =>
      (x.onclick = () => {
        if (selected !== +x.dataset.contract!) sound.cue('drawer');
        selected = +x.dataset.contract!;
        feedback = '';
        render();
        animate('.treasure', 'presenting');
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
          sound.cue('latch');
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
        let stampedLot: string | undefined;
        if (a === 'start' || a === 'again') {
          begin(a === 'again' ? game.mode : 'run', a === 'again');
          return;
        }
        if (a === 'daily' || a === 'endless') {
          begin(a);
          return;
        }
        if (a === 'cash' && !paused && !shop) {
          const claimed = contracts[selected].name;
          const before = game,
            prediction = assess(game, selected);
          game = host.dispatch({
            type: 'ATTEMPT',
            payload: { index: selected },
          }).snapshot.entities;
          recordContract(before, game);
          if (prediction.valid) stampedLot = contracts[selected].id;
          selected = game.hand[0];
          feedback = prediction.valid
            ? `${claimed} +${game.lastGain} · ×${prediction.multiplier} · ${game.lastBonus} bonus${before.heat > game.heat ? ' · −1 heat' : ''}`
            : `+${prediction.heat} heat · chain broken`;
          feedbackKind = prediction.valid ? 'success' : 'risk';
          sound.cue(
            game.status === 'won'
              ? 'win'
              : game.status === 'lost'
                ? 'lose'
                : prediction.valid
                  ? game.combo > 1
                    ? 'chain'
                    : 'cash'
                  : 'miss',
          );
        } else if (a === 'reroll' && !paused && !shop) {
          game = host.dispatch({ type: 'REROLL', payload: {} }).snapshot
            .entities;
          feedback = '';
          sound.cue('roll');
          if (chapter(game).rerollHeat && game.heat >= 7) sound.duck();
          if (game.status === 'lost') sound.cue('lose');
        } else if (a === 'continue') {
          screen = 'play';
          paused = false;
          selected = game.hand[0];
        } else if (a === 'pause') {
          paused = true;
          sound.stop();
        } else if (a === 'resume') paused = false;
        else if (a === 'shop') {
          shop = !shop;
          sound.cue('drawer');
        } else if (a === 'settingsBack') screen = previousScreen;
        if (game.status !== 'playing') recordFinish(game);
        persist();
        render();
        if (a === 'reroll' && game.status === 'playing')
          animate('.die:not(.locked) .tumble', 'rolling');
        if (a === 'cash') {
          if (stampedLot && game.status === 'playing') sealLot(stampedLot);
          animate('.feedback.success', 'stamping');
          animate('.treasure', 'presenting');
        }
        if (a === 'resume')
          root.querySelector<HTMLButtonElement>('[data-action=pause]')?.focus();
        if (a === 'shop' && !shop)
          root.querySelector<HTMLButtonElement>('.tool-chip')?.focus();
      }),
  );
}
function sealLot(id: string) {
  if (
    settings.reducedMotion ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;
  const price = root.querySelector('.valuation')?.getBoundingClientRect();
  const shelf = root
    .querySelector('.side-cabinet .collection')
    ?.getBoundingClientRect();
  const lot = root.querySelector(`[data-lot="${id}"]`)?.getBoundingClientRect();
  const end =
    shelf && lot && lot.top >= shelf.top - 1 && lot.bottom <= shelf.bottom + 1
      ? lot
      : root.querySelector('.feedback')?.getBoundingClientRect();
  if (!price || !end) return;
  const seal = document.createElement('i');
  seal.className = 'travel-seal';
  seal.setAttribute('aria-hidden', 'true');
  const x = price.left + price.width / 2 - 12,
    y = price.top + price.height / 2 - 12;
  seal.style.left = x + 'px';
  seal.style.top = y + 'px';
  document.body.append(seal);
  const flight = seal.animate(
    [
      { transform: 'translate(0,0) rotate(-13deg)' },
      {
        transform: `translate(${end.left + end.width / 2 - 12 - x}px,${end.top + end.height / 2 - 12 - y}px) scale(.75)`,
      },
    ],
    { duration: 170, easing: 'ease-out' },
  );
  flight.onfinish = flight.oncancel = () => seal.remove();
}
function animate(selector: string, name: string) {
  for (const el of root.querySelectorAll<HTMLElement>(selector)) {
    el.classList.remove(name);
    void el.offsetWidth;
    el.classList.add(name);
  }
}
let armed: HTMLButtonElement | null = null;
const cancelled = new WeakSet<HTMLButtonElement>();
function cancelPress() {
  if (armed) cancelled.add(armed);
  release();
}
function release() {
  armed?.classList.remove('pressed');
  armed = null;
  root.querySelector('.contract-card')?.classList.remove('previewing');
}
function press(button: HTMLButtonElement) {
  if (button.disabled || armed) return;
  cancelled.delete(button);
  sound.unlock();
  armed = button;
  button.classList.add('pressed');
  if (screen === 'play') {
    firstTouch = true;
    root.querySelector('.ghost-hand')?.remove();
    root.querySelector('.first-move')?.classList.remove('first-move');
  }
  if (button.dataset.action === 'cash')
    root.querySelector('.contract-card')?.classList.add('previewing');
}
root.addEventListener('pointerdown', (e) => {
  const b = (e.target as Element).closest('button');
  if (!b) return;
  if (armed || (e.isTrusted && !e.isPrimary)) {
    cancelled.add(b);
    return;
  }
  press(b);
});
root.addEventListener('pointerout', (e) => {
  if (
    armed &&
    !(e.relatedTarget instanceof Node && armed.contains(e.relatedTarget))
  )
    cancelPress();
});
root.addEventListener('pointermove', (e) => {
  if (!armed) return;
  const box = armed.getBoundingClientRect();
  if (
    e.clientX < box.left ||
    e.clientX > box.right ||
    e.clientY < box.top ||
    e.clientY > box.bottom
  )
    cancelPress();
});
root.addEventListener(
  'click',
  (e) => {
    const b = (e.target as Element).closest('button');
    if (b && cancelled.has(b)) {
      cancelled.delete(b);
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
root.addEventListener('pointerup', release);
root.addEventListener('pointercancel', cancelPress);
root.addEventListener('focusout', release);
root.addEventListener('keydown', (e) => {
  if (e.key !== ' ' && e.key !== 'Enter') return;
  if (e.repeat) {
    e.preventDefault();
    return;
  }
  const b = (e.target as Element).closest('button');
  if (b) press(b);
});
root.addEventListener('keyup', release);
window.addEventListener('blur', cancelPress);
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
  if (document.hidden && screen === 'play' && game.status === 'playing') {
    release();
    sound.stop();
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
