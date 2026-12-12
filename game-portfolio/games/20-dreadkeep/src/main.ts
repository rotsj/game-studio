import { Sound } from './sound';
import './style.css';
import { dailyScore, validReplay, type DailyReplay, type ReplayAction } from './replay';
import {
  FACADES,
  CAPTIVES,
  defaultAppearance,
  validAppearance,
  wear,
  type Appearance,
} from './wardrobe';
import { TOOLS, TOOL, HERO, BIOMES, STAGES, EQUIPMENT, POWERS, ACHIEVEMENTS } from './content';
import { createDreadkeepHost, dreadkeepDefinition, type DreadkeepAction } from './kernel';
import {
  canPlace,
  createRun,
  freshCareer,
  medals,
  place,
  upgradeCost,
  validCareer,
  validRun,
  buildCost,
  type Career,
  type Mode,
  type Run,
} from './rules';
import { KeepView, cellPosition, HEIGHT, WIDTH, type PlacementPreview } from './keep-view';
import { cover, symbol, portrait, traits } from './art';
import { defaultAudio, readStored, registerPWA, writeStored, type AudioSettings } from './platform';
type Save = {
  version: 1;
  career: Career;
  run: Run | null;
  tutorial: boolean;
  settings: AudioSettings;
  dailyRecords: Record<string, number>;
  appearance: Appearance;
  dailyReplay: DailyReplay | null;
  kernelCheckpoint?: string;
};
const fresh = (): Save => ({
  version: 1,
  career: freshCareer(),
  run: null,
  tutorial: false,
  settings: defaultAudio(),
  dailyRecords: {},
  appearance: defaultAppearance(),
  dailyReplay: null,
});
function valid(v: unknown): v is Save {
  if (!v || typeof v !== 'object') return false;
  const s = v as Save;
  return (
    s.version === 1 &&
    validCareer(s.career) &&
    validAppearance(s.appearance) &&
    (s.dailyReplay === null || validReplay(s.dailyReplay)) &&
    (s.run === null || validRun(s.run)) &&
    typeof s.tutorial === 'boolean' &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    ) &&
    !!s.dailyRecords &&
    Object.values(s.dailyRecords).every(
      (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0,
    )
  );
}
const save = readStored('dreadkeep-save', fresh, valid, (value) => {
  if (value && typeof value === 'object') {
    const old = value as Save;
    if (old.version === 1 && old.dailyReplay === undefined) old.dailyReplay = null;
    if (old.version === 1 && !old.appearance) old.appearance = defaultAppearance();
    if (old.version === 1 && old.career && Array.isArray(old.career.medals) && !old.career.crowns)
      old.career.crowns = old.career.medals.map((n) => n === 3);
  }
  return value;
});
const host = createDreadkeepHost(save.run?.seed ?? dreadkeepDefinition.defaultSeed);
if (typeof save.kernelCheckpoint === 'string' && save.kernelCheckpoint.length > 0) {
  try {
    const restored = host.load(save.kernelCheckpoint);
    save.career = restored.entities.career;
    save.run = restored.entities.run;
  } catch {
    host.dispatch({
      type: 'HYDRATE_STATE',
      payload: { career: save.career, run: save.run },
    });
  }
} else {
  host.dispatch({
    type: 'HYDRATE_STATE',
    payload: { career: save.career, run: save.run },
  });
}
function dispatch(action: DreadkeepAction) {
  const prior = save.run;
  const res = host.dispatch(action);
  save.career = res.snapshot.entities.career;
  save.run = res.snapshot.entities.run;
  if (
    prior &&
    save.run &&
    (res.events.length || (action.type === 'TICK' && prior.phase === 'wave'))
  ) {
    view?.observe(prior, save.run, performance.now());
    sound.observe(prior, save.run);
    if (action.type === 'IMPROVE') sound.cue('upgrade');
    else if (action.type === 'RECYCLE') sound.cue('recycle');
    else if (action.type === 'CAST') sound.cue(action.payload.id, 0.3);
  }
  return res;
}
const root = document.querySelector<HTMLDivElement>('#app')!;
const sound = new Sound(save.settings);
type Screen =
  | 'menu'
  | 'campaign'
  | 'play'
  | 'tutorial'
  | 'pause'
  | 'workshop'
  | 'settings'
  | 'credits'
  | 'chronicle'
  | 'wardrobe'
  | 'leaderboard';
let screen: Screen = 'menu',
  back: Screen = 'menu',
  tab: 'tools' | 'relics' | 'heroes' = 'tools',
  book = Math.floor(save.career.unlocked / 15),
  chosen = save.career.unlocked,
  selectedTool = save.career.loadout[0],
  selectedCell: { floor: number; x: number } | null = null,
  preview: PlacementPreview | null = null,
  lastCombo = 0,
  detail: string | null = null,
  view: KeepView | null = null,
  raf = 0,
  last = 0,
  acc = 0,
  saveClock = 0,
  uiClock = 0,
  speed = 1,
  lesson = 0,
  lessonRun = createRun(freshCareer()),
  message = 'Choose a trap below, then tap a castle room. Each trap costs fear.',
  returnToPlay = false;
let onlineMessage = '',
  onlineRows: { name: string; score: number; seconds: number; kills: number; crown: boolean }[] =
    [],
  posting = false;
const challengeSeed = /^#daily=([0-9]{8})$/.exec(location.hash)?.[1];
const persist = () => {
  if (save.dailyReplay && save.run?.mode === 'daily' && save.dailyReplay.seed === save.run.seed)
    save.dailyReplay.ticks = Math.round(save.run.time * 10);
  save.kernelCheckpoint = host.save();
  return writeStored('dreadkeep-save', save);
};
function record(a: ReplayAction) {
  if (save.dailyReplay && save.run?.mode === 'daily' && save.dailyReplay.seed === save.run.seed) {
    if (save.dailyReplay.events.length < 3000)
      save.dailyReplay.events.push({ ...a, tick: Math.round(save.run.time * 10) });
    else save.dailyReplay = null;
  }
}
const button = (label: string, action: string, cls = '', extra = '') =>
  `<button class="${cls}" data-action="${action}" ${extra}>${label}</button>`;
const top = (label: string, control = '') =>
  `<header><span class="mark" aria-hidden="true">D</span><span>${label}</span>${control}</header>`;
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
  view?.destroy();
  view = null;
  last = 0;
  acc = 0;
  sound.stop();
}
function change(s: Screen) {
  stop();
  screen = s;
  render();
  if (s === 'play') {
    sound.resume();
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
}
function start(mode: Mode = 'campaign', id = chosen, dailySeed?: number) {
  const seed =
    mode === 'daily'
      ? (dailySeed ?? Number(new Date().toISOString().slice(0, 10).replaceAll('-', '')))
      : Math.floor(Date.now() / 1000) % 1000000;
  dispatch({ type: 'START_RUN', payload: { stageId: id, mode, seed } });
  const run = save.run!;
  if (mode === 'daily') save.dailyReplay = { version: 1, seed: run.seed, ticks: 0, events: [] };
  selectedCell = null;
  preview = null;
  lastCombo = 0;
  selectedTool = run.loadout[0];
  persist();
  change('play');
}
function menu() {
  return `${top('SMALL WORLDS ARCADE', button('Sound & settings', 'settings', 'icon', 'data-testid="settings"'))}<section class="title">${cover}<div class="title-print"><p class="eyebrow">Gothic crypt defense</p><h1 aria-label="Dreadkeep"><img src="./theatre/wordmark.svg" alt="Dreadkeep"></h1></div><div class="title-label"><b>Six stage books</b><span>90 sieges · 36 defenses</span></div></section><nav class="menu-actions">${challengeSeed ? button('Play a friend’s daily · ' + challengeSeed, 'friend-daily', 'secondary') : ''}${button('Start campaign <span>Defend the keep</span>', 'new', 'primary', 'data-testid="new-game"')}${save.run ? button('Continue siege <span>' + esc(save.run.stage.name) + '</span>', 'continue', 'secondary', 'data-testid="continue"') : ''}<div class="mode-row">${button('Endless<br><small>Hold the crypt</small>', 'endless')}${button('Nightmare<br><small>Growing keep</small>', 'rogue')}${button('Daily<br><small>Shared seed</small>', 'daily')}</div><div class="menu-links">${button('Levels', 'campaign')}${button('Workshop', 'workshop')}${button('Feats', 'chronicle')}${button('Facades', 'wardrobe')}${button('Scorebook', 'leaderboard')}${button('Credits', 'credits', '', 'data-testid="credits"')}</div></nav><p class="menu-foot">${save.career.medals.filter((n) => n > 0).length}/90 defended · ${save.career.coins} coins · ${save.career.achievements.length}/30 feats</p>`;
}
function campaign() {
  const stages = STAGES.slice(book * 15, book * 15 + 15);
  return `${top('THE SIX STAGE BOOKS', button('Back', 'menu', '', 'data-testid="back"'))}<section class="book-heading" style="--chapter:${BIOMES[book].color}"><p class="eyebrow">BOOK ${book + 1} OF SIX</p><h1>${BIOMES[book].name}</h1><p>${BIOMES[book].rule}</p><div class="book-tabs">${BIOMES.map((b, i) => button(String(i + 1), 'book', '', 'data-book="' + i + '" aria-label="' + b.name + '" aria-pressed="' + (book === i) + '"')).join('')}</div></section><section class="stage-list">${stages.map((s) => `<button class="stage ${chosen === s.id ? 'chosen' : ''}" data-stage="${s.id}" ${s.id > save.career.unlocked ? 'disabled' : ''}><span class="stage-number">${s.id + 1}</span><span><b>${s.name.split(' · ')[1]}</b><small>${s.floors} floors · ${s.waves.length} parties${s.entry ? ' · upper breach' : ''}</small></span><span class="medals">${'◆'.repeat(save.career.medals[s.id])}${'◇'.repeat(3 - save.career.medals[s.id])}</span></button>`).join('')}</section><p class="help">Each siege has a clear, an untouched-captive crown and a distinct bonus objective. Earn coins here; invest them in the workshop.</p>`;
}
function tutorial() {
  return `${top('YOUR FIRST WICKED IDEA')}<section class="lesson"><p class="eyebrow">LEARN BY BUILDING · ${lesson + 1}/3</p><h1>${['Protect the captive', 'Build one trap per surface', 'Start the hero wave'][lesson]}</h1><p>${['Heroes are climbing your castle to free the captive at the top. Tap the button below to try a ceiling trap: the Pendulum Scythe.', 'Tap the button below to add a floor trap to the same room. A floor trap and a ceiling trap can share a room; two floor traps cannot.', 'In the castle, select a trap from the bar, then tap a room to place it. Traps cost fear: the number at the top. When your defenses are ready, tap Start wave to let the heroes in.'][lesson]}</p><div class="practice">${symbol(lesson === 0 ? 'scythe' : lesson === 1 ? 'teeth' : 'meteor')}<div class="practice-cell">${lesson > 0 ? symbol('scythe') : ''}${lesson > 1 ? symbol('teeth') : ''}<span>FLOOR 1</span></div></div>${lesson < 2 ? button(lesson === 0 ? 'Place the scythe' : 'Add the floor trap', 'lesson', 'primary', 'data-action-lesson="true"') : button('Build my defenses', 'tutorial-start', 'primary', 'data-testid="tutorial-start"')}<p class="help">${lesson < 2 ? 'This practice placement cannot fail.' : 'Survive all waves to win. If a hero takes the captive, stop them before they escape through the gate. You can pause at any time.'}</p></section>`;
}
function toolButton(id: string) {
  const g = save.run!,
    t = TOOL[id],
    cool = g.manual[id] ?? 0,
    cost = buildCost(g, id),
    unaffordable = g.fear < cost;
  return `<button class="tool ${selectedTool === id ? 'selected' : ''} ${cool > 0 ? 'cooling' : ''} ${unaffordable ? 'unaffordable' : ''}" data-tool="${id}" aria-pressed="${selectedTool === id}" aria-label="${t.name}, ${t.surface}, ${cost} fear${cool > 0 ? ', cooldown ' + Math.ceil(cool) + ' seconds' : ''}">${symbol(id)}<b>${t.name}</b><span data-tool-cost>${t.surface === 'manual' && cool > 0 ? Math.ceil(cool) + 's' : cost + '◈'}</span></button>`;
}
function selectedFixtures(g = save.run!) {
  return selectedCell
    ? g.fixtures.filter(
        (f) => f.floor === selectedCell!.floor && Math.abs(f.x - selectedCell!.x) < 0.6,
      )
    : [];
}
function panelStructure(g = save.run!) {
  // The arsenal is a persistent touch target during a wave. Fixture death or
  // selection changes belong to the separate inspection strip below, so they
  // must not replace a tool button between pointer down and pointer up.
  return g.loadout.join('|');
}
function inspection(g = save.run!) {
  const fs = selectedFixtures(g);
  return {
    key: `${selectedCell ? `${selectedCell.floor}:${selectedCell.x}` : '-'}:${fs.map((f) => f.uid).join(',')}`,
    html:
      selectedCell && fs.length
        ? fs
            .map(
              (f) =>
                `<div data-fixture="${f.uid}"><span data-fixture-label>${TOOL[f.id].name} · Lv ${f.level}${f.jam > 0 ? ' · JAMMED' : ''}</span><button data-improve="${f.uid}" ${f.level >= 3 ? 'disabled' : ''}>Upgrade ${Math.ceil(buildCost(g, f.id) * (0.65 + 0.25 * f.level))}</button><button data-recycle="${f.uid}">Recycle</button></div>`,
            )
            .join('')
        : '',
  };
}
function buildPanel() {
  const g = save.run!,
    t = TOOL[selectedTool],
    inspect = inspection(g);
  return `<div class="arsenal" aria-label="Equipped arsenal">${g.loadout.map(toolButton).join('')}</div><div class="tool-readout"><span class="floor-selection" data-selection></span><b><span data-selected-tool>${t?.name ?? 'Choose a tool'}</span> <em data-selected-surface>${t?.surface ?? ''}</em></b><button data-action="inspect-tool" aria-label="Inspect selected tool">Details</button></div><p class="command-message" role="status">${esc(message)}</p><div class="inspect-strip" data-fixtures="${inspect.key}">${inspect.html}</div>`;
}
function wavePreview() {
  const g = save.run!,
    wave = g.stage.waves[g.wave],
    counts = Object.entries(
      wave.reduce<Record<string, number>>((a, id) => ((a[id] = (a[id] ?? 0) + 1), a), {}),
    );
  return `<div class="scout"><b>Party ${g.wave + 1}/${g.stage.waves.length}</b><span>${counts.map(([id, n]) => `${n} ${HERO[id].name}`).join(' · ')}</span>${g.stage.entry ? `<strong>Upper breach: floor ${g.stage.entry + 1}</strong>` : ''}</div>`;
}
function onboardingActive(g = save.run!) {
  return !save.tutorial && g.phase === 'build' && g.wave === 0 && g.fixtures.length === 0;
}
function ghostHandMarkup(g: Run) {
  if (!onboardingActive(g)) return '';
  const target = cellPosition(g, 0, 2);
  return `<svg class="ghost-hand" data-ghost-hand viewBox="0 0 40 40" style="left:${(target.x / WIDTH) * 100}%;top:${((target.y - target.h * 0.45) / HEIGHT) * 100}%" aria-hidden="true"><path d="M16 4v18l-4-4a3 3 0 0 0-4 4l9 11a4 4 0 0 0 3 1.5h9a4 4 0 0 0 4-4V18a2.5 2.5 0 0 0-5 0v-2a2.5 2.5 0 0 0-5 0v-2a2.5 2.5 0 0 0-5 0V4a2 2 0 0 0-4 0Z" fill="#eae2f0" stroke="#09060e" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
}
function play() {
  const g = save.run!,
    onboard = onboardingActive(g),
    combo = g.combo ?? 0,
    manualReady =
      TOOL[selectedTool]?.surface === 'manual' &&
      (g.manual[selectedTool] ?? 0) <= 0 &&
      g.phase === 'wave';
  return `${top(g.mode === 'campaign' ? g.stage.name : `${g.mode.toUpperCase()} · ${g.round + 1}`, button('Pause', 'pause', '', 'data-testid="pause"'))}<div class="hud"><span><small>FEAR</small><b id="fear">${Math.floor(g.fear)}</b></span><span><small>BINDING</small><b id="captive" class="captive-val ${g.captive !== 'safe' ? 'danger' : ''}">${g.captive === 'safe' ? (g.recoveries ? 'Last seal' : 'Bound') : g.captive === 'carried' ? 'RESCUE!' : 'Escaped'}</b></span><span><small>PARTY</small><b id="wave">${g.wave + 1}/${g.stage.waves.length}</b></span><span aria-label="Kill combo" class="combo-pill ${combo > 1 ? 'hot' : ''}" id="combo-pill">${Math.max(1, combo)}×</span><button data-action="speed" aria-label="Change simulation speed">${speed}×</button></div><div class="gate-strip"><span id="gate-label"></span><span id="floor-label"></span></div><div class="keep-wrap" style="--floor-count:${g.stage.floors}" data-testid="game-board" aria-label="Castle cutaway"><div id="keep-view"></div><div class="combo-banner ${combo >= 2 ? 'visible' : ''}" id="combo-banner">DREAD COMBO ${combo}×</div><div class="cell-layer" style="--floors:${g.stage.floors}">${Array.from(
    { length: g.stage.floors },
    (_, f) =>
      Array.from({ length: 6 }, (_, x) => {
        const p = cellPosition(g, f, x),
          isTarget = onboard && f === 0 && x === 2,
          isValid = onboard && f === 0 && !canPlace(g, selectedTool, f, x);
        return `<button class="cell ${isTarget ? 'hint-target' : isValid ? 'hint-valid' : ''}" data-floor="${f}" data-x="${x}" aria-label="Floor ${f + 1}, cell ${x + 1}" style="left:${((p.x - 26) / WIDTH) * 100}%;top:${((p.y - p.h + 12) / HEIGHT) * 100}%;width:${(52 / WIDTH) * 100}%;height:${((p.h - 10) / HEIGHT) * 100}%"></button>`;
      }).join(''),
  ).join(
    '',
  )}${ghostHandMarkup(g)}</div><div id="terminal"></div></div><div class="floor-triggers" aria-label="Floor selection">${Array.from(
    { length: g.stage.floors },
    (_, f) => {
      return `<button class="floor-btn ${manualReady ? 'manual-ready' : ''}" data-floor-trigger="${f}" aria-label="Trigger floor ${f + 1}" aria-pressed="${f === (selectedCell?.floor ?? g.stage.entry)}">F${f + 1}</button>`;
    },
  ).join(
    '',
  )}</div><div id="phase-controls" data-phase="${g.phase}:${g.wave}">${phaseControls()}</div><div id="build-panel" data-structure="${panelStructure(g)}">${buildPanel()}</div><p class="objective">BONUS · ${g.stage.goal}</p><div id="log" class="log">${esc(g.log[0])}</div>${detail ? toolDetail(detail) : ''}`;
}
function phaseControls() {
  const g = save.run!;
  if (g.phase === 'build')
    return `${wavePreview()}${button(g.wave ? 'Start next wave' : 'Start wave', 'release', 'release', 'data-testid="release"')}`;
  if (g.phase === 'wave')
    return `<div class="live-progress"><span>HEROES DEFEATED <b data-live-kills>${g.stats.kills}</b></span><span>ARRIVED <b data-live-spawn>${g.spawn}/${g.stage.waves[g.wave].length}</b></span></div><div class="live-party" data-next-hero></div>`;
  return '';
}
function terminal() {
  const g = save.run!;
  if (g.phase === 'draft')
    return `<section class="result draft" data-testid="draft"><p class="eyebrow">THE HOUSE WANTS MORE</p><h2>Choose a nightmare</h2>${g.draft
      .map((id) => {
        const p = id.startsWith('tool:')
          ? {
              ...TOOL[id.slice(5)],
              description: 'Add to your eight-slot arsenal. ' + TOOL[id.slice(5)].description,
            }
          : POWERS.find((p) => p.id === id)!;
        return button(
          `<b>${p.name}</b><small>${p.description}</small>`,
          'power',
          '',
          'data-power="' + id + '"',
        );
      })
      .join('')}</section>`;
  if (!['won', 'lost'].includes(g.phase)) return '';
  const remaining = g.heroes.length + Math.max(0, (g.stage.waves[g.wave]?.length ?? 0) - g.spawn);
  return `<section class="result ${g.phase}" data-testid="result" data-outcome="${g.phase}"><p class="eyebrow">${g.phase === 'won' ? 'THE VILLAIN PREVAILS' : g.log.some((l) => l.includes('second rescue')) ? 'FINAL BINDING BROKEN' : 'THE CARRIER ESCAPED'}</p><h2>${g.phase === 'won' ? (g.mode === 'rogue' && g.round === 9 ? 'Nightmare mastered' : 'Keep defended') : 'Breached'}</h2><p>${g.phase === 'won' ? `${'◆'.repeat(medals(g))} · ${g.stats.kills} heroes routed` : `Party ${g.wave + 1}/${g.stage.waves.length} · Just ${Math.max(1, remaining)} hero${remaining === 1 ? '' : 'es'} left!`}</p><p class="result-detail">${g.crown ? 'Crown intact' : g.recoveries ? 'Captive recovered once' : 'Crown lost'} · ${Math.floor(g.time)}s · Max combo ${Math.max(1, g.maxCombo ?? 1)}×</p>${g.phase === 'won' && ((g.mode === 'campaign' && g.stage.id < 89) || g.mode === 'endless' || (g.mode === 'rogue' && g.round < 9)) ? button(g.mode === 'campaign' ? 'Next siege' : g.mode === 'rogue' ? 'Expand the nightmare' : 'Another endless siege', 'next', 'primary', 'data-testid="next-stage"') : ''}${g.mode === 'daily' && g.phase === 'won' ? button('Share this daily run', 'leaderboard', 'secondary') : ''}${button('Retry siege', 'restart', g.phase === 'lost' ? 'primary' : 'secondary', 'data-testid="restart"')}${button('Return to keep', 'menu')}</section>`;
}
function toolDetail(id: string) {
  const t = TOOL[id];
  return `<div class="modal-shade"><section class="tool-detail" role="dialog" aria-modal="true" aria-label="${t.name}">${symbol(id)}<p class="eyebrow">${t.surface} · ${t.element}</p><h2>${t.name}</h2><p>${t.description}</p><dl><div><dt>Base power</dt><dd>${t.damage || 'Support'}</dd></div><div><dt>Recharge</dt><dd>${t.cooldown}s</dd></div><div><dt>Rank</dt><dd>${save.career.ranks[id] ?? 0}/4</dd></div></dl>${save.career.branches[id] !== undefined ? `<p><b>${t.branches[save.career.branches[id]]}</b> · ${t.branchText[save.career.branches[id]]}</p>` : ''}${button('Back to the keep', 'close-detail', 'primary')}</section></div>`;
}
function workshop() {
  const c = save.career;
  return `${top('THE WICKED WORKSHOP', button('Back', 'menu', '', 'data-testid="back"'))}<section class="workshop-heading"><h1>MAKE IT<br><span>HURT.</span></h1><div class="purse"><small>EARNED COINS</small><b>${c.coins}</b></div></section><div class="work-tabs">${button('Arsenal', 'tab', '', 'data-tab="tools" aria-pressed="' + (tab === 'tools') + '"')}${button('Relics', 'tab', '', 'data-tab="relics" aria-pressed="' + (tab === 'relics') + '"')}${button('Scouting', 'tab', '', 'data-tab="heroes" aria-pressed="' + (tab === 'heroes') + '"')}</div>${
    tab === 'tools'
      ? `<p class="help">${c.loadout.length}/8 equipped. Four permanent ranks increase power by 15% each; rank IV opens two specializations. Choose one per tool.</p><div class="arsenal-catalog">${TOOLS.map(
          (t) => {
            const locked = t.unlock > c.unlocked,
              rank = c.ranks[t.id] ?? 0;
            return `<article class="catalog-tool ${locked ? 'locked' : ''}">${symbol(t.id)}<div><h3>${t.name}</h3><p>${t.surface} · ${t.element} · ${t.cost} fear</p></div><p class="description">${t.description}</p>${locked ? `<p class="unlock">Clear siege ${t.unlock} to unlock</p>` : `<div class="rank">${'◆'.repeat(rank)}${'◇'.repeat(4 - rank)}</div><div class="tool-actions">${button(c.loadout.includes(t.id) ? 'Equipped' : 'Equip', 'equip', '', 'data-id="' + t.id + '" aria-pressed="' + c.loadout.includes(t.id) + '"')}${rank < 4 ? button('Rank ' + (rank + 1) + ' · ' + upgradeCost(c, t.id), 'rank', '', 'data-id="' + t.id + '" ' + (c.coins < upgradeCost(c, t.id) ? 'disabled' : '')) : ''}${button('Details', 'tool-detail', '', 'data-id="' + t.id + '"')}</div>${rank === 4 ? `<div class="branches">${t.branches.map((b, i) => button(`${b}<small>${t.branchText[i]}</small>${c.branches[t.id] === undefined ? '<b>80 coins</b>' : c.branches[t.id] === i ? '<b>CHOSEN</b>' : ''}`, 'branch', '', 'data-id="' + t.id + '" data-branch="' + i + '" ' + (c.branches[t.id] !== undefined || c.coins < 80 ? 'disabled' : ''))).join('')}</div>` : ''}`}</article>`;
          },
        ).join('')}</div>`
      : tab === 'relics'
        ? `<p class="help">Equip up to three relics. Their effects apply to new campaign, endless and nightmare sieges. Daily play uses equal equipment for everyone.</p><div class="relics">${EQUIPMENT.map((e, i) => `<article><div class="relic-art" style="--tilt:${i % 2 ? 12 : -12}deg">${symbol(TOOLS[(i * 5) % 36].id)}</div><h3>${e.name}</h3><p>${e.description}</p>${c.owned.includes(e.id) ? button(c.equipment.includes(e.id) ? 'Equipped' : 'Equip relic', 'relic-equip', '', 'data-id="' + e.id + '" aria-pressed="' + c.equipment.includes(e.id) + '"') : button(e.unlock > c.unlocked ? 'Unlock at siege ' + (e.unlock + 1) : 'Buy · ' + e.cost, 'relic-buy', '', 'data-id="' + e.id + '" ' + (e.unlock > c.unlocked || c.coins < e.cost ? 'disabled' : ''))}</article>`).join('')}</div>`
        : `<section class="bestiary">${Object.values(HERO)
            .map(
              (h) =>
                `<article>${portrait(h.id + '-walk-0', 'hero-emblem')}<div><h3>${h.name}</h3><p>${h.description}</p><small>${traits(h.id)} ${h.hp} health · ${h.armor} armor${h.resist ? ' · resists ' + h.resist : ''}</small></div></article>`,
            )
            .join('')}</section>`
  }${detail ? toolDetail(detail) : ''}`;
}
function chronicle() {
  const c = save.career;
  return `${top('THE KEEPER’S CHRONICLE', button('Back', 'menu', '', 'data-testid="back"'))}<section class="chronicle"><h1>A REPUTATION<br>TO <span>FEAR.</span></h1><p>${c.stats.kills.toLocaleString()} heroes defeated · ${c.stats.wins} victories<br>${Math.floor(c.stats.seconds / 60)} minutes in active sieges · ${c.earned} coins earned</p><div class="records"><p><b>${c.stats.endless}</b>Best endless siege</p><p><b>${c.stats.rogue}</b>Nightmares mastered</p><p><b>${c.stats.daily}</b>Daily victories</p></div><h2>Thirty wicked feats</h2>${ACHIEVEMENTS.map((a) => `<article class="feat ${c.achievements.includes(a.id) ? 'earned' : ''}"><span>${c.achievements.includes(a.id) ? '◆' : '◇'}</span><div><h3>${a.name}</h3><p>${a.description}</p></div></article>`).join('')}<h2>Daily scorebook</h2>${
    Object.entries(save.dailyRecords)
      .slice(-14)
      .reverse()
      .map(([day, score]) => `<p>${day} <b>${score}</b></p>`)
      .join('') || '<p>Your first daily crown is waiting.</p>'
  }</section>`;
}
const boardDay = () =>
  save.dailyReplay?.seed ?? Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));
function leaderboard() {
  const ready =
    save.run?.mode === 'daily' &&
    save.run.phase === 'won' &&
    save.dailyReplay?.seed === save.run.seed;
  return `${top('THE DAILY SCOREBOOK', button('Back', 'menu', '', 'data-testid="back"'))}<section class="scorebook"><h1>WICKED<br><span>COMPANY.</span></h1><p>Daily ${boardDay()} · identical tools, ranks and equipment. Scores are accepted only after the server replays every action.</p>${ready ? `<p>Your daily score: <b>${dailyScore(save.run!)}</b></p><label>Keeper name<input id="keeper-name" maxlength="20" autocomplete="nickname" placeholder="Your chosen name"></label>${button(posting ? 'Checking your replay…' : 'Submit this daily replay', 'post-score', 'primary', posting ? 'disabled' : '')}` : '<p>Complete a daily siege on this device to submit its recorded replay.</p>'}<p class="online-status" role="status">${esc(onlineMessage)}</p><div class="mode-row">${button('Refresh scorebook', 'refresh-board')}${button('Copy friend challenge', 'copy-challenge')}</div><textarea id="challenge-link" readonly aria-label="Friend challenge link" hidden></textarea><ol class="online-rows">${onlineRows.map((r) => `<li><b>${esc(r.name)}</b><strong>${r.score}</strong><small>${r.seconds}s · ${r.kills} heroes · ${r.crown ? 'crown intact' : 'captive recovered'}</small></li>`).join('')}</ol><p class="help">Submitting publishes your chosen name, score and battle summary on this host. No email or account is needed. Online entries expire after 30 days. Your local record book works offline.</p></section>`;
}
async function loadBoard() {
  onlineMessage = 'Opening the scorebook…';
  if (screen === 'leaderboard') render();
  try {
    const r = await fetch('./api/leaderboard?day=' + boardDay()),
      body = await r.json();
    if (!r.ok) throw Error(body.error ?? 'The scorebook is unavailable.');
    onlineRows = Array.isArray(body.rows)
      ? body.rows
          .filter((x: unknown) => {
            const r = x as { name: string; score: number };
            return r && typeof r.name === 'string' && Number.isFinite(r.score);
          })
          .slice(0, 100)
      : [];
    onlineMessage = onlineRows.length
      ? 'Verified daily runs.'
      : 'No submitted runs for this daily yet.';
  } catch {
    onlineMessage =
      'The online scorebook is unavailable on this host. Your local daily records and friend challenge still work.';
  }
  if (screen === 'leaderboard') render();
}
async function postScore() {
  const name = root.querySelector<HTMLInputElement>('#keeper-name')?.value.trim();
  if (!name || posting || !save.dailyReplay) return;
  posting = true;
  onlineMessage = 'Verifying the complete replay…';
  render();
  try {
    const r = await fetch('./api/leaderboard?day=' + boardDay(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, replay: save.dailyReplay }),
      }),
      body = await r.json();
    if (!r.ok) throw Error(body.error ?? 'Submission unavailable.');
    onlineMessage = 'Your verified daily run is in the scorebook.';
    sound.cue('seal');
    await loadBoard();
  } catch (e) {
    onlineMessage = e instanceof Error ? e.message : 'Could not submit this run.';
  } finally {
    posting = false;
    if (screen === 'leaderboard') render();
  }
}
async function copyChallenge() {
  const link = new URL(location.href);
  link.hash = 'daily=' + boardDay();
  try {
    await navigator.clipboard.writeText(link.href);
    onlineMessage = 'Friend challenge link copied. Everyone gets this exact daily.';
  } catch {
    onlineMessage = 'Copy the link below to challenge a friend.';
  }
  render();
  const field = root.querySelector<HTMLTextAreaElement>('#challenge-link');
  if (field) {
    field.hidden = false;
    field.value = link.href;
    field.select();
  }
}
function wardrobe() {
  const c = save.career;
  return `${top('DRESSED TO DISTRESS', button('Back', 'menu', '', 'data-testid="back"'))}<section class="wardrobe"><h1>EVIL HAS<br><span>STYLE.</span></h1><p>Earn every look by defending the keep. Costumes change its appearance without changing battle rules.</p><h2>Six castle facades</h2><div class="costume-grid">${FACADES.map((s) => `<article><img class="facade-print" src="./theatre/facade-${s.id}.webp" alt=""><h3>${s.name}</h3>${button(save.appearance.facade === s.id ? 'Wearing' : c.medals.filter(Boolean).length >= s.clears ? 'Wear facade' : s.clears + ' sieges defended', 'wear', '', `data-kind="facade" data-id="${s.id}" ${c.medals.filter(Boolean).length < s.clears ? 'disabled' : ''}`)}</article>`).join('')}</div><h2>Six distinguished captives</h2><div class="costume-grid">${CAPTIVES.map((s) => `<article>${portrait('guest-' + s.id, 'guest-portrait')}<h3>${s.name}</h3>${button(save.appearance.captive === s.id ? 'Wearing' : c.crowns.filter(Boolean).length >= s.crowns ? 'Wear costume' : s.crowns + ' untouched crowns', 'wear', '', `data-kind="captive" data-id="${s.id}" ${c.crowns.filter(Boolean).length < s.crowns ? 'disabled' : ''}`)}</article>`).join('')}</div></section>`;
}
function render() {
  view?.destroy();
  view = null;
  document.documentElement.classList.toggle('reduced-motion', save.settings.reducedMotion);
  root.className = 'screen-' + screen;
  if (screen === 'menu') root.innerHTML = menu();
  else if (screen === 'campaign') root.innerHTML = campaign();
  else if (screen === 'tutorial') root.innerHTML = tutorial();
  else if (screen === 'play') {
    root.innerHTML = play();
    const mount = root.querySelector<HTMLElement>('#keep-view')!;
    const theatre = new KeepView(save.appearance, save.settings.reducedMotion);
    view = theatre;
    void theatre.init(mount, save.run!, selectedCell).catch(() => {
      if (view !== theatre || !mount.isConnected) return;
      message = 'The graphics device could not start. Reload this game to retry.';
      mount.textContent = message;
    });
    updateTerminal();
    updateLive();
  } else if (screen === 'workshop') root.innerHTML = workshop();
  else if (screen === 'chronicle') root.innerHTML = chronicle();
  else if (screen === 'wardrobe') root.innerHTML = wardrobe();
  else if (screen === 'leaderboard') root.innerHTML = leaderboard();
  else if (screen === 'pause')
    root.innerHTML = `${top('THE KEEP CAN WAIT')}<section class="pause-sheet">${symbol('alarm')}<h1>EVIL NEEDS<br>A <span>MOMENT.</span></h1><p>All heroes, cooldowns and creatures are paused.</p>${button('Resume siege', 'resume', 'primary', 'data-testid="resume"')}${button('Restart this siege', 'restart', 'secondary', 'data-testid="restart"')}${button('Sound & settings', 'settings', '', 'data-testid="settings"')}${button('Return to keep', 'menu')}</section>`;
  else if (screen === 'settings')
    root.innerHTML = `${top('THE CONTROL CRYPT', button('Back', 'back', '', 'data-testid="back"'))}<section class="settings"><h1>YOUR KEEP.<br>YOUR <span>RULES.</span></h1>${(['music', 'sfx', 'reducedMotion'] as const).map((k) => `<label>${{ music: 'Haunted music', sfx: 'Trap & battle sounds', reducedMotion: 'Reduced motion' }[k]}<input type="checkbox" data-setting="${k}" data-testid="${k === 'reducedMotion' ? 'motion' : k}" ${save.settings[k] ? 'checked' : ''}></label>`).join('')}<p>Progress stays on this device. Your earned arsenal works offline. No ads, purchases or waiting timers.</p>${button('Replay the building lesson', 'lesson-reset')}</section>`;
  else
    root.innerHTML = `${top('BEHIND THE BATTLEMENTS', button('Back', 'menu', '', 'data-testid="back"'))}<section class="credits"><h1>BUILT FOR<br><span>BAD IDEAS.</span></h1>${cover}<p>Dreadkeep is an original reverse tower-defense game by Small Worlds. Design benchmark: Castle Doombad’s multi-floor defense, varied arsenal and long campaign.</p><p>Castle prints, cut-paper players and the chamber score were created for Dreadkeep. Barlow Semi Condensed and Montagu Slab are distributed under the SIL Open Font License. PixiJS renders the cutaway. No reference artwork or game data is included.</p><p>Campaign, endless, daily and nightmare modes run offline. Daily scores stay local until you choose to submit a replay to this host’s online scorebook. A same-seed link lets friends play the identical daily. The online service must be configured by the host; this web edition does not use native Game Center.</p></section>`;
  root.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    if (!b.type) b.type = 'button';
  });
}
function updateTerminal() {
  let g = save.run!;
  if (['won', 'lost'].includes(g.phase) && !g.rewarded) {
    const res = dispatch({ type: 'REWARD', payload: {} });
    g = save.run!;
    const coins = Number((res.events[0]?.data as { coins?: number } | undefined)?.coins ?? 0);
    if (g.mode === 'daily' && g.phase === 'won') {
      const day = String(g.seed),
        score = dailyScore(g);
      save.dailyRecords[day] = Math.max(save.dailyRecords[day] ?? 0, score);
    }
    message = coins ? `Victory earned ${coins} workshop coins.` : g.log[0];
    persist();
  }
  document.querySelector('#terminal')!.innerHTML = terminal();
}
function updatePanel() {
  if (screen !== 'play') return;
  const g = save.run!,
    panel = document.querySelector<HTMLElement>('#build-panel')!,
    structure = panelStructure(g);
  if (panel.dataset.structure !== structure) {
    const scroll = panel.querySelector<HTMLElement>('.arsenal')?.scrollLeft ?? 0;
    panel.innerHTML = buildPanel();
    panel.dataset.structure = structure;
    const arsenal = panel.querySelector<HTMLElement>('.arsenal');
    if (arsenal) arsenal.scrollLeft = scroll;
  }
  const inspect = inspection(g),
    strip = panel.querySelector<HTMLElement>('.inspect-strip')!;
  if (strip.dataset.fixtures !== inspect.key) {
    strip.innerHTML = inspect.html;
    strip.dataset.fixtures = inspect.key;
  }
  for (const id of g.loadout) {
    const button = panel.querySelector<HTMLButtonElement>(`[data-tool="${id}"]`),
      tool = TOOL[id],
      cool = g.manual[id] ?? 0,
      costVal = buildCost(g, id);
    if (!button) continue;
    button.classList.toggle('selected', selectedTool === id);
    button.classList.toggle('cooling', cool > 0);
    button.style.setProperty('--cool', `${Math.min(100, (100 * cool) / tool.cooldown)}%`);
    button.classList.toggle('unaffordable', g.fear < costVal);
    button.setAttribute('aria-pressed', String(selectedTool === id));
    button.setAttribute(
      'aria-label',
      `${tool.name}, ${tool.surface}, ${costVal} fear${cool > 0 ? ', cooldown ' + Math.ceil(cool) + ' seconds' : ''}`,
    );
    const cost = button.querySelector('[data-tool-cost]');
    if (cost)
      cost.textContent =
        tool.surface === 'manual' && cool > 0 ? `${Math.ceil(cool)}s` : `${costVal}◈`;
  }
  const tool = TOOL[selectedTool],
    selectedToolName = panel.querySelector('[data-selected-tool]'),
    selectedSurface = panel.querySelector('[data-selected-surface]'),
    status = panel.querySelector('.command-message');
  const selection = panel.querySelector('[data-selection]');
  if (selection) selection.textContent = `F${(selectedCell?.floor ?? g.stage.entry) + 1}`;
  if (selectedToolName)
    selectedToolName.textContent = tool
      ? `${tool.name} · R${g.ranks[tool.id] ?? 0}`
      : 'Choose a tool';
  if (selectedSurface) selectedSurface.textContent = tool?.surface ?? '';
  if (status) status.textContent = message;
  for (const fixture of selectedFixtures(g)) {
    const row = panel.querySelector<HTMLElement>(`[data-fixture="${fixture.uid}"]`);
    if (!row) continue;
    const label = row.querySelector('[data-fixture-label]'),
      improve = row.querySelector<HTMLButtonElement>('[data-improve]');
    if (label)
      label.textContent = `${TOOL[fixture.id].name} · Lv ${fixture.level}${fixture.jam > 0 ? ' · JAMMED' : ''}`;
    if (improve) {
      improve.disabled = fixture.level >= 3;
      improve.textContent = `Upgrade ${Math.ceil(buildCost(g, fixture.id) * (0.65 + 0.25 * fixture.level))}`;
    }
  }
}
function updatePhaseControls() {
  const g = save.run!,
    controls = document.querySelector<HTMLElement>('#phase-controls')!,
    phase = `${g.phase}:${g.wave}`;
  if (controls.dataset.phase !== phase) {
    controls.innerHTML = phaseControls();
    controls.dataset.phase = phase;
  }
  const kills = controls.querySelector('[data-live-kills]'),
    spawned = controls.querySelector('[data-live-spawn]');
  const next = controls.querySelector<HTMLElement>('[data-next-hero]');
  if (next) {
    const id = g.stage.waves[g.wave]?.[g.spawn] ?? '';
    if (next.dataset.id !== id) {
      next.dataset.id = id;
      next.innerHTML = id
        ? `${portrait(id + '-walk-0')}<b>Next arrival</b><strong>${HERO[id].name} ${traits(id)}</strong>`
        : 'All heroes have arrived';
    }
  }
  if (kills) kills.textContent = String(g.stats.kills);
  if (spawned) spawned.textContent = `${g.spawn}/${g.stage.waves[g.wave]?.length ?? 0}`;
}
function updateLive() {
  const g = save.run!;
  document.querySelector('#fear')!.textContent = String(Math.floor(g.fear));
  document.querySelector('#gate-label')!.textContent =
    `Gate ${g.phase === 'wave' ? 'open' : 'closed'} · Floor ${g.stage.entry + 1}`;
  document.querySelector('#floor-label')!.textContent =
    `Floor ${(selectedCell?.floor ?? g.stage.entry) + 1} selected`;
  const cap = document.querySelector('#captive')!;
  cap.textContent =
    g.captive === 'safe'
      ? g.recoveries
        ? 'Last seal'
        : 'Bound'
      : g.captive === 'carried'
        ? 'RESCUE!'
        : 'Escaped';
  cap.classList.toggle('danger', g.captive !== 'safe');
  document.querySelector('#wave')!.textContent = `${g.wave + 1}/${g.stage.waves.length}`;
  const combo = g.combo ?? 0;
  const pill = document.querySelector('#combo-pill');
  if (pill) {
    pill.textContent = `${Math.max(1, combo)}×`;
    pill.classList.toggle('hot', combo > 1);
  }
  const banner = document.querySelector('#combo-banner');
  if (banner) {
    banner.textContent = `DREAD COMBO ${combo}×`;
    banner.classList.toggle('visible', combo >= 2);
  }
  const manualReady =
    TOOL[selectedTool]?.surface === 'manual' &&
    (g.manual[selectedTool] ?? 0) <= 0 &&
    g.phase === 'wave';
  document.querySelectorAll<HTMLElement>('.floor-btn').forEach((btn) => {
    const armed = manualReady && previewValid(g, Number(btn.dataset.floorTrigger), 2);
    btn.classList.toggle('manual-ready', armed);
    btn.setAttribute(
      'aria-label',
      `Trigger floor ${Number(btn.dataset.floorTrigger) + 1}${armed ? ', ready' : ''}`,
    );
    btn.setAttribute(
      'aria-pressed',
      String(Number(btn.dataset.floorTrigger) === (selectedCell?.floor ?? g.stage.entry)),
    );
  });
  if (!onboardingActive(g)) {
    document.querySelector('[data-ghost-hand]')?.remove();
    document.querySelectorAll('.hint-target, .hint-valid').forEach((el) => {
      el.classList.remove('hint-target', 'hint-valid');
    });
  }
  updatePhaseControls();
  document.querySelector('#log')!.textContent = g.log[0];
  updatePanel();
}
function frame(now: number) {
  if (screen !== 'play') return;
  const dt = Math.min(0.12, (now - last) / 1000);
  last = now;
  acc += dt * speed;
  saveClock += dt;
  uiClock += dt;
  const before = save.run!.phase,
    beforeCaptive = save.run!.captive;
  let count = 0;
  while (acc >= 0.1 && count++ < 10) {
    dispatch({ type: 'TICK', payload: { dt: 0.1 } });
    acc -= 0.1;
  }
  const g = save.run!;
  const combo = g.combo ?? 0;
  if (combo > lastCombo && combo >= 1) {
    if (combo > 1) sound.cue('party', 0.11);
  }
  lastCombo = combo;
  if (g.phase !== before) {
    updateTerminal();
    updateLive();

    persist();
  }
  if (uiClock > 0.35 || beforeCaptive !== g.captive) {
    uiClock = 0;
    updateLive();
  }
  if (saveClock > 3) {
    saveClock = 0;
    persist();
  }
  if (view?.ready) sound.arrangementFor(g, selectedCell?.floor ?? g.stage.entry);
  view?.draw(g, selectedCell, preview, acc / 0.1);
  raf = requestAnimationFrame(frame);
}
root.addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement,
    k = input.dataset.setting as keyof AudioSettings | undefined;
  if (k) {
    save.settings[k] = input.checked;
    persist();
    document.documentElement.classList.toggle('reduced-motion', save.settings.reducedMotion);
    sound.settings = save.settings;
    sound.unlock();
    sound.cue('seal');
  }
});
// A manual preview uses the same cast guard as the authoritative action.
function previewValid(g: Run, floor: number, x: number) {
  if (TOOL[selectedTool]?.surface !== 'manual') return !canPlace(g, selectedTool, floor, x);
  return (
    g.phase === 'wave' &&
    (g.manual[selectedTool] ?? 0) <= 0 &&
    g.fear >= buildCost(g, selectedTool) &&
    (selectedTool === 'frenzy' || g.heroes.some((h) => h.floor === floor && h.hp > 0))
  );
}
root.addEventListener('pointerdown', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.tool, .cell');
  if (btn && !btn.disabled) btn.classList.add('pressing');
  const cell = (e.target as HTMLElement).closest<HTMLButtonElement>('.cell');
  const g = save.run;
  if (cell && g && screen === 'play') {
    const floor = Number(cell.dataset.floor),
      x = Number(cell.dataset.x);
    preview = { floor, x, id: selectedTool, valid: previewValid(g, floor, x) };
    view?.draw(g, selectedCell, preview);
  }
});
root.addEventListener('pointermove', (e) => {
  if (screen !== 'play' || !save.run) return;
  const cell = (e.target as HTMLElement).closest<HTMLButtonElement>('.cell');
  if (cell) {
    const floor = Number(cell.dataset.floor),
      x = Number(cell.dataset.x);
    if (!preview || preview.floor !== floor || preview.x !== x || preview.id !== selectedTool) {
      preview = {
        floor,
        x,
        id: selectedTool,
        valid: previewValid(save.run, floor, x),
      };
      view?.draw(save.run, selectedCell, preview);
    }
  } else if (preview) {
    preview = null;
    view?.draw(save.run, selectedCell, null);
  }
});
const clearPress = () => {
  root.querySelectorAll('.pressing').forEach((el) => el.classList.remove('pressing'));
  if (preview && screen === 'play' && save.run) {
    preview = null;
    view?.draw(save.run, selectedCell, null);
  }
};
root.addEventListener('pointerup', clearPress);
root.addEventListener('pointercancel', clearPress);
root.addEventListener('pointerleave', clearPress);
root.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
  if (!b || b.disabled) return;
  sound.unlock();
  const a = b.dataset.action;
  const g = save.run;
  if (b.dataset.stage) {
    chosen = Number(b.dataset.stage);
    start('campaign', chosen);
    return;
  }
  if (b.dataset.tool) {
    selectedTool = b.dataset.tool;
    sound.cue('seal', 0.07);
    message = `${TOOL[selectedTool].description} Tap a ${TOOL[selectedTool].surface === 'manual' ? 'target floor' : 'valid cell'}.`;
    updateLive();
    return;
  }
  if (b.dataset.floorTrigger !== undefined && g) {
    const floor = Number(b.dataset.floorTrigger);
    selectedCell = { floor, x: 2 };
    const t = TOOL[selectedTool];
    if (t.surface === 'manual') {
      const ok = dispatch({ type: 'CAST', payload: { id: t.id, floor } }).events.length > 0;
      const updated = save.run!;
      message = ok
        ? `${t.name} unleashed on Floor ${floor + 1}.`
        : (updated.manual[t.id] ?? 0) > 0
          ? 'This device is recharging.'
          : updated.phase !== 'wave'
            ? 'Start the wave before using this power.'
            : 'Choose a floor with heroes and keep enough fear.';
      if (!ok) sound.cue('reject');
      if (ok) {
        record({ kind: 'cast', id: t.id, floor });
      }
    } else {
      message = `Floor ${floor + 1} selected. Tap a room cell to place ${t.name}.`;
    }
    if (g.phase !== save.run!.phase) updateTerminal();
    persist();
    updateLive();
    return;
  }
  if (b.dataset.floor !== undefined && g) {
    selectedCell = { floor: Number(b.dataset.floor), x: Number(b.dataset.x) };
    preview = null;
    const t = TOOL[selectedTool];
    if (t.surface === 'manual') {
      const ok =
        dispatch({ type: 'CAST', payload: { id: t.id, floor: selectedCell.floor } }).events.length >
        0;
      const updated = save.run!;
      message = ok
        ? `${t.name} unleashed.`
        : (updated.manual[t.id] ?? 0) > 0
          ? 'This device is recharging.'
          : updated.phase !== 'wave'
            ? 'Start the wave before using this power.'
            : 'Choose a floor with heroes and keep enough fear.';
      if (!ok) sound.cue('reject');
      if (ok) {
        record({ kind: 'cast', id: t.id, floor: selectedCell.floor });
      }
    } else {
      const error = canPlace(g, t.id, selectedCell.floor, selectedCell.x);
      if (!error) {
        if (
          dispatch({
            type: 'PLACE',
            payload: { id: t.id, floor: selectedCell.floor, x: selectedCell.x },
          }).events.length > 0
        ) {
          save.tutorial = true;
          record({ kind: 'place', id: t.id, floor: selectedCell.floor, x: selectedCell.x });
        }
        message = `${t.name} placed. Different surfaces can share this cell.`;
        sound.cue(
          g.fixtures.some(
            (f) => f.floor === selectedCell!.floor && Math.abs(f.x - selectedCell!.x) < 0.5,
          )
            ? 'stack'
            : 'place',
        );
      } else {
        message = error;
        sound.cue('reject');
      }
    }
    if (g.phase !== save.run!.phase) updateTerminal();
    persist();
    updateLive();
    return;
  }
  if (b.dataset.improve && g) {
    const uid = Number(b.dataset.improve);
    const ok = dispatch({ type: 'IMPROVE', payload: { uid } }).events.length > 0;
    if (ok) record({ kind: 'improve', uid });
    message = ok ? 'Defense upgraded.' : 'Not enough fear, or already level III.';
    persist();
    updateLive();
    return;
  }
  if (b.dataset.recycle && g) {
    const uid = Number(b.dataset.recycle);
    if (dispatch({ type: 'RECYCLE', payload: { uid } }).events.length > 0)
      record({ kind: 'recycle', uid });
    message = 'Recycled. Fear returned to the treasury.';
    persist();
    updateLive();
    return;
  }
  if (a === 'wear') {
    if (wear(save.career, save.appearance, b.dataset.kind as 'facade' | 'captive', b.dataset.id!))
      sound.cue('seal');
    persist();
    render();
  } else if (a === 'wardrobe') change('wardrobe');
  else if (a === 'friend-daily' && challengeSeed) start('daily', 0, Number(challengeSeed));
  else if (a === 'leaderboard') {
    change('leaderboard');
    void loadBoard();
  } else if (a === 'refresh-board') void loadBoard();
  else if (a === 'post-score') void postScore();
  else if (a === 'copy-challenge') void copyChallenge();
  else if (a === 'new') start();
  else if (a === 'continue' && g) {
    selectedTool = g.loadout[0];
    change('play');
  } else if (a === 'endless' || a === 'rogue' || a === 'daily') start(a);
  else if (a === 'menu') {
    persist();
    detail = null;
    change('menu');
  } else if (a === 'campaign') {
    book = Math.floor(save.career.unlocked / 15);
    change('campaign');
  } else if (a === 'book') {
    book = Number(b.dataset.book);
    render();
  } else if (a === 'workshop') {
    detail = null;
    change('workshop');
  } else if (a === 'chronicle') change('chronicle');
  else if (a === 'credits') change('credits');
  else if (a === 'settings') {
    back = screen;
    returnToPlay = screen === 'pause';
    change('settings');
  } else if (a === 'back') change(back);
  else if (a === 'pause') {
    persist();
    change('pause');
  } else if (a === 'resume') change('play');
  else if (a === 'restart' && g) start(g.mode, g.stage.id);
  else if (a === 'lesson') {
    const id = lesson === 0 ? 'scythe' : 'teeth';
    if (place(lessonRun, id, 0, 2)) {
      lesson++;
      sound.cue('place');
      render();
    }
  } else if (a === 'tutorial-start') {
    save.tutorial = true;
    persist();
    change('play');
  } else if (a === 'lesson-reset') {
    lesson = 0;
    lessonRun = createRun(freshCareer());
    if (!save.run) {
      dispatch({
        type: 'START_RUN',
        payload: { stageId: 0, mode: 'campaign', seed: dreadkeepDefinition.defaultSeed },
      });
    }
    change('tutorial');
  } else if (a === 'release' && g) {
    if (dispatch({ type: 'RELEASE', payload: {} }).events.length > 0) record({ kind: 'release' });
    message = 'Keep building while heroes advance. Manual tools target a whole floor.';
    updateLive();
    persist();
  } else if (a === 'speed') {
    speed = speed === 1 ? 2 : speed === 2 ? 3 : 1;
    b.textContent = speed + '×';
  } else if (a === 'next' && g) {
    if (g.mode === 'campaign') {
      chosen = Math.min(89, g.stage.id + 1);
      start('campaign', chosen);
    } else {
      dispatch({ type: 'EXPAND', payload: {} });
      persist();
      change('play');
    }
  } else if (a === 'power' && g && b.dataset.power) {
    sound.cue('seal');
    dispatch({ type: 'CHOOSE_POWER', payload: { id: b.dataset.power } });
    persist();
    change('play');
  } else if (a === 'tab') {
    tab = b.dataset.tab as typeof tab;
    render();
  } else if (a === 'equip' && b.dataset.id) {
    const ok =
      dispatch({ type: 'WORKSHOP_TOGGLE_LOADOUT', payload: { id: b.dataset.id } }).events.length >
      0;
    message = ok ? 'Arsenal updated.' : 'Eight tools fit. Unequip one first.';
    persist();
    render();
  } else if (a === 'rank' && b.dataset.id) {
    const id = b.dataset.id;
    const bought = dispatch({ type: 'WORKSHOP_BUY_RANK', payload: { id } }).events.length > 0;
    persist();
    render();
    if (bought) {
      sound.cue('upgrade');
      root
        .querySelector(`[data-action="equip"][data-id="${id}"]`)
        ?.closest('article')
        ?.classList.add('rank-stamped');
    }
  } else if (a === 'branch' && b.dataset.id) {
    dispatch({
      type: 'WORKSHOP_SPECIALIZE',
      payload: { id: b.dataset.id, branch: Number(b.dataset.branch) as 0 | 1 },
    });
    persist();
    render();
  } else if (a === 'relic-buy' && b.dataset.id) {
    dispatch({ type: 'WORKSHOP_BUY_EQUIPMENT', payload: { id: b.dataset.id } });
    persist();
    render();
  } else if (a === 'relic-equip' && b.dataset.id) {
    dispatch({ type: 'WORKSHOP_TOGGLE_EQUIPMENT', payload: { id: b.dataset.id } });
    persist();
    render();
  } else if (a === 'inspect-tool' || a === 'tool-detail') {
    detail = b.dataset.id ?? selectedTool;
    if (screen === 'play') {
      returnToPlay = true;
      cancelAnimationFrame(raf);
      sound.stop();
      root.insertAdjacentHTML('beforeend', toolDetail(detail));
    } else render();
  } else if (a === 'close-detail') {
    detail = null;
    if (screen === 'play' && returnToPlay) {
      returnToPlay = false;
      change('play');
    } else render();
  }
});
function suspend() {
  if (screen === 'play') {
    persist();
    change('pause');
  } else sound.stop();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend();
});
window.addEventListener('pagehide', () => {
  persist();
  stop();
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) change('menu');
});
window.addEventListener('beforeunload', () => {
  persist();
  stop();
  sound.dispose();
});
// Read-only observation for browser playtests; callers receive an isolated copy.
Object.defineProperty(window, '__dreadkeep', {
  value: Object.freeze({ state: () => structuredClone(save.run) }),
});
registerPWA();
render();
