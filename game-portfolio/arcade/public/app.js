import { monitorUpdates } from './updates.js';

const grid = document.querySelector('#game-grid');
const template = document.querySelector('#game-card');
const search = document.querySelector('#search');
const count = document.querySelector('.result-count');
const empty = document.querySelector('.empty');
const notice = document.querySelector('.collection-notice');
const FAVORITES = 'small-worlds:favorites:v1';
const RECENT = 'small-worlds:recent:v1';
const STORAGE_KEYS = {
  '01-tideglass': 'tideglass-save',
  '02-kilnkeeper': 'kilnkeeper-save',
  '03-rookwake': 'rookwake-save',
  '04-bramble-atlas': 'bramble-atlas-profile',
  '05-countercurrent': 'countercurrent-save',
  '06-bellwether': 'bellwether-save',
  '07-mothline': 'mothline-save',
  '08-cairnfall': 'cairnfall-save',
  '09-the-ninth-seal': 'ninth-seal-save',
  '10-foldgarden': 'foldgarden-save',
  '11-redline-descent': 'redline-descent-save',
  '12-ashen-expedition': 'ashen-expedition-save',
  '13-lucky-factory': 'lucky-factory',
  '14-crown-and-consequence': 'crown-and-consequence-save',
  '15-corebound': 'corebound-save-v1',
  '16-tint-tactics': 'tint-tactics-save',
  '17-sunward-city': 'sunward-city',
  '18-clockwork-house': 'clockwork-house-save',
  '19-wordweft': 'wordweft-save',
  '20-dreadkeep': 'dreadkeep-save',
  '21-ricochet-radio': 'ricochet-radio-save',
  '22-brine-and-brass': 'brine-brass-save',
  '23-vellum-oath': 'vellum-oath-save',
  '24-switchback-links': 'switchback-links-save',
  '25-velvet-vault': 'velvet-vault-save-v2',
  '26-ember-choir': 'ember-choir-save',
  '27-junction-bloom': 'junction-bloom-save',
  '28-saffron-shift': 'saffron-shift-save',
  '29-cyber-eternal-wars': 'cyber-eternal-wars-summary',
};
const art = ['prism', 'orbit', 'terrain', 'signal'];
const artBackdrops = {
  tide: 'prism',
  kiln: 'terrain',
  rook: 'signal',
  bramble: 'terrain',
  current: 'prism',
  bell: 'orbit',
  moth: 'signal',
  cairn: 'terrain',
  seal: 'orbit',
  fold: 'prism',
  redline: 'signal',
  ashen: 'terrain',
  factory: 'signal',
  crown: 'orbit',
  core: 'prism',
  tint: 'orbit',
  sunward: 'terrain',
  clock: 'orbit',
  word: 'signal',
  dread: 'terrain',
  radio: 'signal',
  brine: 'prism',
  vellum: 'orbit',
  links: 'terrain',
  vault: 'signal',
  ember: 'orbit',
  junction: 'prism',
  saffron: 'terrain',
  cyber: 'signal',
};
let library = [];
let filter = 'All';
let view = 'all';
let favorites = load(FAVORITES, []);
let recent = load(RECENT, []);

function load(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    notice.textContent =
      'Saved lists are unavailable in this browser, but every game still plays normally.';
    notice.hidden = false;
  }
}
function readGameProgress(game) {
  const badges = [];
  let parsed = null;
  try {
    const key = STORAGE_KEYS[game.slug];
    const raw = key ? localStorage.getItem(key) : null;
    if (raw) {
      const value = JSON.parse(raw);
      if (value && typeof value === 'object') parsed = value;
    }
  } catch {
    return badges;
  }
  if (parsed) {
    const best =
      typeof parsed.bestScore === 'number'
        ? parsed.bestScore
        : typeof parsed.highScore === 'number'
          ? parsed.highScore
          : typeof parsed.best === 'number'
            ? parsed.best
            : null;
    if (best !== null && Number.isFinite(best) && best > 0) {
      badges.push({ label: `Best ${Math.floor(best)}`, highlight: true });
    }
    const stage =
      typeof parsed.stage === 'number'
        ? parsed.stage
        : typeof parsed.level === 'number'
          ? parsed.level
          : typeof parsed.floor === 'number'
            ? parsed.floor
            : typeof parsed.world === 'number'
              ? parsed.world
              : null;
    if (stage !== null && Number.isFinite(stage) && stage > 1) {
      badges.push({ label: `Stage ${Math.floor(stage)}`, highlight: false });
    } else if (typeof parsed.wins === 'number' && parsed.wins > 0) {
      badges.push({
        label: `${parsed.wins} ${parsed.wins === 1 ? 'win' : 'wins'}`,
        highlight: true,
      });
    }
  }
  if (!badges.length && (parsed || recent.includes(game.slug))) {
    badges.push({ label: 'Played', highlight: false });
  }
  return badges.slice(0, 2);
}
function artPath(game) {
  return `./library-art/${artBackdrops[game.art] || art[Number(game.slug.slice(0, 2)) % art.length]}.svg`;
}
function remember(slug) {
  recent = [slug, ...recent.filter((item) => item !== slug)].slice(0, 8);
  save(RECENT, recent);
}
function setFavorite(slug) {
  favorites = favorites.includes(slug)
    ? favorites.filter((item) => item !== slug)
    : [slug, ...favorites];
  save(FAVORITES, favorites);
  document.querySelectorAll('.saved-count').forEach((el) => (el.textContent = favorites.length));
  render(slug);
}
function matches(game) {
  const term = search.value.trim().toLowerCase();
  const matchesSearch =
    !term ||
    [game.name, game.genre, game.category, game.description].join(' ').toLowerCase().includes(term);
  const matchesFilter = filter === 'All' || game.category === filter;
  const matchesView =
    view === 'favorites'
      ? favorites.includes(game.slug)
      : view === 'recent'
        ? recent.includes(game.slug)
        : true;
  return matchesSearch && matchesFilter && matchesView;
}
function render(returnFocus) {
  const games = library
    .filter(matches)
    .sort((a, b) => (view === 'recent' ? recent.indexOf(a.slug) - recent.indexOf(b.slug) : 0));
  grid.replaceChildren();
  games.forEach((game) => {
    const node = template.content.cloneNode(true);
    const link = node.querySelector('.card-link');
    const image = node.querySelector('img');
    const star = node.querySelector('.favorite');
    link.href = game.url;
    link.addEventListener('click', () => remember(game.slug));
    image.src = game.icon || artPath(game);
    image.alt = `Artwork for ${game.name}`;
    const cardArt = node.querySelector('.card-art');
    cardArt.style.setProperty('--card-bg', game.background || '#29354b');
    cardArt.style.backgroundImage = `linear-gradient(135deg, ${game.background || '#29354b'}bb, ${game.foreground || '#d7ff37'}70), url(${artPath(game)})`;
    const swatch = node.querySelector('.accent-swatch');
    if (swatch) swatch.style.background = game.foreground || game.background || '#d7ff37';
    node.querySelector('.card-genre').textContent = game.genre;
    node.querySelector('h3').textContent = game.name;
    node.querySelector('.card-description').textContent = game.description;
    const badgesEl = node.querySelector('.card-badges');
    const badges = readGameProgress(game);
    if (badgesEl && badges.length) {
      badgesEl.hidden = false;
      badges.forEach((badge) => {
        const pill = document.createElement('span');
        pill.className = badge.highlight ? 'progress-badge is-highlight' : 'progress-badge';
        pill.textContent = badge.label;
        badgesEl.append(pill);
      });
    }
    const saved = favorites.includes(game.slug);
    star.dataset.favorite = game.slug;
    star.setAttribute('aria-pressed', saved);
    star.setAttribute('aria-label', `${saved ? 'Remove' : 'Save'} ${game.name}`);
    star.querySelector('span').textContent = saved ? '★' : '☆';
    star.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      setFavorite(game.slug);
    });
    grid.append(node);
  });
  count.textContent = `${games.length} ${games.length === 1 ? 'game' : 'games'}${view !== 'all' ? ` in ${view === 'favorites' ? 'saved' : 'recently played'}` : ''}`;
  empty.hidden = games.length !== 0;
  if (returnFocus)
    requestAnimationFrame(() =>
      document.querySelector(`[data-favorite="${returnFocus}"]`)?.focus(),
    );
}
function selectView(next, updateHash = true) {
  view = next;
  filter = 'All';
  search.value = '';
  document.querySelectorAll('.filter').forEach((button) => {
    const on = button.dataset.filter === 'All';
    button.classList.toggle('active', on);
    button.setAttribute('aria-pressed', on);
  });
  if (updateHash) location.hash = next === 'all' ? 'library' : next;
  render();
  document.querySelector('#library').scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
}
function feature(game) {
  document.querySelector('#feature-title').textContent = game.name;
  document.querySelector('#feature-description').textContent = game.description;
  document.querySelector('#feature-genre').textContent = game.genre.toUpperCase();
  const link = document.querySelector('#feature-link');
  link.hidden = false;
  link.href = game.url;
  link.addEventListener('click', () => remember(game.slug), { once: true });
  const image = artPath(game);
  const area = document.querySelector('#feature-art');
  area.style.backgroundImage = `url(${game.icon || image}), linear-gradient(135deg, ${game.background || '#27335e'}55, ${game.foreground || '#ff5b38'}44), url(${image})`;
  area.style.backgroundSize = 'min(44vw, 330px), cover, cover';
  area.style.backgroundPosition = 'center, center, center';
  area.style.backgroundRepeat = 'no-repeat';
}
function restoreHash() {
  const hash = location.hash.slice(1);
  if (hash === 'favorites' || hash === 'recent') selectView(hash, false);
  else {
    view = 'all';
    render();
  }
}
async function boot() {
  try {
    const response = await fetch('./library.json');
    if (!response.ok) throw new Error('library unavailable');
    library = await response.json();
  } catch {
    document.querySelector('#feature-title').textContent = 'We couldn’t load the games';
    document.querySelector('#feature-description').textContent =
      'Check your connection, then refresh this page to try again.';
    document.querySelector('#feature-link').hidden = true;
    document.querySelector('#feature-genre').textContent = '';
    empty.hidden = false;
    empty.querySelector('p').textContent =
      'We couldn’t load the game list. Check your connection and refresh to try again.';
    return;
  }
  library = library.filter((game) => game && game.slug && game.name && game.url);
  const known = new Set(library.map((game) => game.slug));
  favorites = favorites.filter((item) => typeof item === 'string' && known.has(item));
  recent = recent.filter((item) => typeof item === 'string' && known.has(item));
  document.querySelectorAll('.saved-count').forEach((el) => (el.textContent = favorites.length));
  if (!library.length) {
    document.querySelector('#feature-title').textContent = 'No games are available yet';
    document.querySelector('#feature-description').textContent =
      'No published games are available yet.';
    document.querySelector('#feature-link').hidden = true;
    empty.hidden = false;
    return;
  }
  feature(library.find((game) => game.slug === '20-dreadkeep') || library[0]);
  restoreHash();
}
search.addEventListener('input', render);
document.querySelectorAll('.filter').forEach((button) =>
  button.addEventListener('click', () => {
    filter = button.dataset.filter;
    view = 'all';
    document.querySelectorAll('.filter').forEach((item) => {
      const active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', active);
    });
    render();
  }),
);
document.querySelector('#clear-search').addEventListener('click', () => {
  search.value = '';
  filter = 'All';
  view = 'all';
  document.querySelector('.filter').click();
});
document.querySelectorAll('[data-view]').forEach((link) =>
  link.addEventListener('click', (event) => {
    event.preventDefault();
    selectView(link.dataset.view);
  }),
);
window.addEventListener('hashchange', restoreHash);
const updateStatus = document.querySelector('#update-status');
const checkButton = document.querySelector('#check-updates');
const refreshButton = document.querySelector('#refresh-arcade');
const updates = monitorUpdates({
  currentVersion: document.querySelector('meta[name="small-worlds-version"]')?.content,
  onStatus({ phase, siteUpdate, pendingGames, downloading }) {
    checkButton.disabled = phase === 'checking';
    refreshButton.hidden = !siteUpdate;
    const messages = [];
    if (siteUpdate)
      messages.push('A new arcade version is ready. Refresh to see the latest games and changes.');
    if (pendingGames)
      messages.push(
        `${pendingGames} game ${pendingGames === 1 ? 'update is' : 'updates are'} ready. Finish playing and close all windows for those games, then reopen them here.`,
      );
    if (downloading) messages.push('Downloading a game update. You can keep playing.');
    if (phase === 'offline') messages.push('You’re offline. We’ll check again when you reconnect.');
    else if (phase === 'unavailable')
      messages.push('We couldn’t check every update just now. We’ll try again automatically.');
    else if (!messages.length)
      messages.push(
        phase === 'checking'
          ? 'Checking for updates…'
          : 'You’re up to date. We’ll keep checking automatically.',
      );
    updateStatus.textContent = messages.join(' ');
  },
});
checkButton.addEventListener('click', () => void updates.check());
refreshButton.addEventListener('click', () => location.reload());
boot();
