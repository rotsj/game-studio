import { CHARTS, districts, stars, trace, turn, type Chart } from './game';
import { icon } from './art';
import { chartSvg, type ChartArtOptions } from './chart-art';
import type { AudioSettings } from './platform';

export type Mode = 'campaign' | 'daily' | 'remix';
export type Profile = {
  version: 4;
  unlocked: number;
  medals: number[];
  records: number[];
  current: Chart | null;
  settings: AudioSettings;
  voyages: number;
  touched: boolean;
  mode?: Mode;
};
export type Award = { medal?: 'earned' | 'improved'; district: boolean };
const pad = (n: number) => String(n).padStart(2, '0');
const chartNames = ['First light', 'The long way home', 'A little foresight'];
const districtOf = (level: number) => Math.floor(level / 10);
const chartName = (c: Chart) =>
  !c.daily && c.level < 3 ? chartNames[c.level] : districts[districtOf(c.level)].name;
export function voyageMode(c: Chart, saved?: Mode) {
  if (!c.daily) return 'campaign';
  if (saved === 'daily' || saved === 'remix') return saved;
  // Older saves record the date seed or the smaller voyage-derived remix seed.
  return /^\d{4}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/.test(String(c.seed)) ? 'daily' : 'remix';
}
const plate = (n: number, cls = '') =>
  `<div aria-hidden="true" class="harbour-plate ${cls}" data-coast="${n + 1}"><img src="./harbours/harbour-${n + 1}.avif" width="2048" height="1024" alt="" decoding="sync"><i></i><b></b></div>`;
const iconButton = (id: string, label: string, pict: Parameters<typeof icon>[0]) =>
  `<button class="icon-button" data-testid="${id}" aria-label="${label}">${icon(pict)}</button>`;
const mark = `<span class="authority-mark" aria-hidden="true">${icon('lighthouse')}</span>`;
const header = (playing = false) => `<header class="masthead">
  ${playing ? iconButton('menu', 'Return to coast', 'back') : mark}
  <span class="mast-title">${playing ? 'Tideglass' : 'Coastal Water Authority'}</span>
  ${iconButton(playing ? 'pause' : 'settings', playing ? 'Pause' : 'Settings', playing ? 'pause' : 'settings')}</header>`;
const arrow = '<span class="arrow" aria-hidden="true">→</span>';
const starRow = (count: number) =>
  [1, 2, 3].map((n) => icon('star', n <= count ? 'earned' : '')).join('');

export function homeView(profile: Profile, selected: number) {
  const running = profile.current?.status === 'playing' ? profile.current : null;
  const level = running?.level ?? selected;
  const coast = districtOf(level);
  return `<main class="home">${header()}<section class="cover cover-art">
    ${plate(coast, 'cover-sea')}<div class="cover-type"><p class="kicker">Coastal waterworks</p><h1>Tideglass</h1>
    <p class="cover-rule">Turn the brass pipes. Bring light to the harbour.</p></div>
    <div class="plate-caption"><span>${icon('lighthouse')} ${districts[coast].name}</span><span>District ${pad(coast + 1)}</span></div></section>
    <section class="depart"><div><p class="kicker">${running ? 'In progress' : 'Campaign'} · Chart ${pad(level + 1)} / 60</p>
    <h2>${running ? chartName(running) : (chartNames[level] ?? districts[coast].name)}</h2></div>
    <button data-testid="${running ? 'continue' : 'new-game'}" class="primary">${running ? 'Continue voyage' : 'Play chart'} ${arrow}</button></section>
    <div class="menu-links"><button data-action="atlas">${icon('map')} Coastal charts <span>${profile.medals.filter(Boolean).length} / 60</span></button>
    <button data-testid="credits" aria-label="About Tideglass">About ${icon('info')}</button></div></main>`;
}
export function atlasView(save: Profile, district: number, selected: number) {
  return `<main class="atlas page">${header()}<section class="atlas-cover cover-art">${plate(district)}<div><p class="kicker">Chart atlas</p><h1>The coastal charts</h1></div></section>
  <nav class="districts" aria-label="Districts">${districts.map((d, i) => `<button data-district="${i}" aria-label="District ${i + 1}" title="${d.name}" aria-pressed="${district === i}">${pad(i + 1)}</button>`).join('')}</nav>
  <div class="atlas-name"><p class="kicker">District ${pad(district + 1)}</p><h2>${districts[district].name}</h2></div>
  <div class="charts">${Array.from({ length: 10 }, (_, n) => {
    const i = district * 10 + n;
    return `<button data-level="${i}" ${i > save.unlocked ? 'disabled' : ''} aria-pressed="${i === selected}" aria-label="Chart ${i + 1}"><b>${pad(i + 1)}</b>${i > save.unlocked ? icon('lock') : `<small>${starRow(save.medals[i])}</small>`}</button>`;
  }).join('')}</div>
  <button data-testid="new-game" class="primary" ${selected > save.unlocked || districtOf(selected) !== district ? 'disabled' : ''}>Sail chart ${pad(selected + 1)} ${arrow}</button>
  <div class="extras"><button data-action="daily">${icon('tide')} Daily tide</button><button data-action="remix">${icon('retry')} Remix chart</button></div>
  <button data-testid="back" class="text-button">Back to the coast</button></main>`;
}
export function sheetView(settings: AudioSettings, credits: boolean) {
  return `<main class="sheet page">${header()}<section class="atlas-cover cover-art">${plate(credits ? 0 : 2)}<div><h1>${credits ? 'About Tideglass' : 'Settings'}</h1></div></section>
  ${
    credits
      ? `<p>Sixty waterworks wind through six coastal districts. Rotate a pipe to carry water from the pump to every lighthouse and island. Seal every open port before the last turn.</p>
  <p>Original harbour engravings, brass fittings and maritime score. Lettering in Barlow, Barlow Condensed and Spectral.</p>`
      : `<label>Harbour ambience &amp; music<input data-testid="music" type="checkbox" ${settings.music ? 'checked' : ''}></label>
  <label>Water &amp; mechanism sounds<input data-testid="sfx" type="checkbox" ${settings.sfx ? 'checked' : ''}></label>
  <label>Reduce motion<input data-setting="reducedMotion" type="checkbox" ${settings.reducedMotion ? 'checked' : ''}></label>`
  }
  <button data-testid="back" class="primary">Back</button></main>`;
}

const objective = (c: Chart) =>
  c.required.length
    ? 'Supply every island and harbour'
    : c.ends.length > 1
      ? 'Connect all the harbours'
      : 'Connect the pump to the harbour';
export const cellName = (i: number, size: number) =>
  String.fromCharCode(65 + (i % size)) + (Math.floor(i / size) + 1);
export function pipeLabel(chart: Chart, i: number) {
  const gates = ['N', 'E', 'S', 'W'].filter((_, d) => chart.tiles[i] & (1 << d)).join(' ');
  const link = chart.pairs.findIndex((p) => p.includes(i));
  const valve = chart.valves[i]
    ? ' · valve ' + ['N', 'E', 'S', 'W'][Math.log2(chart.valves[i])]
    : '';
  return (
    cellName(i, chart.size) +
    ' · ' +
    gates +
    valve +
    (link >= 0 ? ' · link ' + String.fromCharCode(65 + link) : '')
  );
}

export function playView(c: Chart, profile: Profile, options: ChartArtOptions) {
  const flow = trace(c),
    coast = districtOf(c.level),
    left = c.budget - c.used,
    mode = voyageMode(c, profile.mode);
  const title = chartName(c),
    where =
      mode === 'daily'
        ? 'Daily tide'
        : mode === 'remix'
          ? 'Remix chart'
          : `Chart ${pad(c.level + 1)} / 60`;
  const progress = Array.from(
    { length: 10 },
    (_, i) =>
      `<i class="${profile.medals[coast * 10 + i] ? 'done' : ''} ${i === c.level % 10 ? 'current' : ''}"></i>`,
  ).join('');
  const feedback = c.lastGain
    ? `+${c.lastGain} points · Surge ×${c.combo}`
    : c.used
      ? c.status === 'won'
        ? 'All routes sealed'
        : c.combo
          ? 'Flowing · Surge ×' + c.combo
          : 'Align the next pair of ports'
      : 'Hold to preview · Release to turn';
  return `<main class="play">${header(true)}<div class="workbench">
  <aside class="district-rail"><div class="district-portrait">${plate(coast)}</div><section class="play-heading"><p class="kicker">${where}</p><h1>${title}</h1>
  <div class="rail-sub"><span>District ${pad(coast + 1)}</span>${title !== districts[coast].name ? `<span> / ${districts[coast].name}</span>` : ''}</div></section>
  <div class="stages" aria-label="Chart ${(c.level % 10) + 1} of 10 in district">${progress}</div>
  <p class="district-rule">${districts[coast].rule}</p></aside>
  <section class="chart-console" aria-label="Chart instruments"><div class="utility">
    <div class="stat ${left <= 1 ? 'danger' : ''}"><span>Turns left</span><strong data-testid="turns">${pad(left)}</strong></div>
    <div class="stat"><span>Surge</span><strong data-testid="combo">${Math.max(1, c.combo)}<small>×</small></strong><div class="surge-bars" aria-hidden="true">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= c.combo ? 'charged' : ''}"></i>`).join('')}</div></div>
    <div class="stat"><span>Score</span><strong data-testid="score">${String(c.score).padStart(3, '0')}</strong></div></div>
  <div class="board-mount"><div data-testid="game-board" class="board"><div class="base-board">${chartSvg(c, options)}</div><div id="preview-layer"></div></div></div>
  <div class="route-readout"><span>${icon('lighthouse')} Lights <b>${flow.supplied.length}/${c.ends.length}</b></span>
  ${c.required.length ? `<span>${icon('island')} Islands <b>${flow.delivered.length}/${c.required.length}</b></span>` : ''}
  <span class="port-count">${icon('port')} Open ports <b>${flow.leaks}</b></span></div>
  </section><aside class="guide-rail"><p class="kicker">Chart key</p><dl class="legend">
  <div><dt><i class="swatch flowing"></i> Flowing</dt><dd>A continuous glass line carries water.</dd></div>
  <div><dt><i class="swatch dry"></i> Dry</dt><dd>Match the brass openings to fill the pipe.</dd></div>
  <div><dt>${icon('port')} Open port</dt><dd>Seal every break in the wet route.</dd></div>
  ${c.pairs.length ? '<div><dt><b class="link-sample">A</b> Linked gear</dt><dd>Matching letters turn together.</dd></div>' : ''}
  </dl></aside><section class="tool-shelf"><div class="objective"><span class="kicker">Objective</span><strong>${objective(c)}</strong></div>
  <button class="restart" data-action="restart" aria-label="Restart chart">${icon('retry')} Restart</button></section>
  <div class="telegraph"><span id="flow-feedback">${feedback}</span><span id="preview-score"></span>
  <span class="sr-only"> ${left} turns left. ${flow.supplied.length} of ${c.ends.length} lights supplied. ${flow.delivered.length} of ${c.required.length} islands supplied.</span></div></div></main>`;
}
export function pauseView() {
  return `<section class="pause-sheet" role="dialog" aria-modal="true" aria-labelledby="pause-title">${mark}<p class="kicker">Chart paused</p><h2 id="pause-title">In still water.</h2><button data-testid="resume" class="primary">Resume voyage ${arrow}</button>
  <button data-testid="restart" class="secondary">Start this chart again</button><button data-testid="settings" class="secondary">Settings</button><button data-action="menu" class="text-button">Back to the coast</button></section>`;
}
export function resultView(c: Chart, mode: Mode, award: Award) {
  const won = c.status === 'won',
    flow = trace(c);
  const oneAway =
    !won &&
    c.tiles.some(
      (_, i) =>
        !c.locked[i] && turn({ ...c, status: 'playing', budget: c.budget + 1 }, i).status === 'won',
    );
  const missing = [
    ...c.ends.filter((i) => !flow.supplied.includes(i)).map((i) => 'Light ' + cellName(i, c.size)),
    ...c.required
      .filter((i) => !flow.delivered.includes(i))
      .map((i) => 'Island ' + cellName(i, c.size)),
  ];
  const title = won ? 'Beautifully connected.' : oneAway ? 'One turn away.' : 'The tide ran out.';
  const caption = won
    ? mode === 'daily'
      ? 'Daily tide complete'
      : award.district
        ? 'District unlocked'
        : award.medal
          ? 'Medal ' + award.medal
          : 'Route sealed'
    : 'The tide ran out';
  return `<section class="result ${won ? 'won' : 'lost'}" role="dialog" aria-modal="true" aria-labelledby="result-title"><div class="award-seal ${mode === 'daily' ? 'tide-seal' : ''}">${icon(won ? (mode === 'daily' ? 'tide' : award.district ? 'map' : award.medal ? 'star' : 'lighthouse') : 'port')}</div>
  <p class="kicker">${caption.toUpperCase()}</p><h2 id="result-title">${title}</h2>
  ${
    won
      ? `<div class="earned-stars" aria-label="${stars(c)} of 3 stars">${starRow(stars(c))}</div><p>${award.district ? districts[districtOf(c.level) + 1].name + ' is open. ' : ''}${c.budget - c.used} spare ${c.budget - c.used === 1 ? 'turn' : 'turns'} · ${c.bestCombo}× best surge</p>
  <div class="result-total"><span>Chart score</span><strong>${c.score.toLocaleString()}</strong></div>
  <button data-action="${!c.daily && c.level < CHARTS - 1 ? 'next' : 'menu'}" class="primary">${!c.daily && c.level < CHARTS - 1 ? 'Next lighthouse' : 'Back to the coast'} ${arrow}</button><button data-testid="restart" class="text-button">Sail this chart again</button>`
      : `<p>${missing.length ? 'Still waiting for ' + missing.join(', ') + '.' : 'Every target has water.'} ${flow.leaks ? flow.leaks + ' open ' + (flow.leaks === 1 ? 'port remains.' : 'ports remain.') : ''}</p>
  <button data-testid="restart" class="primary">${icon('retry')} Try again</button><button data-action="menu" class="text-button">Back to the coast</button>`
  }</section>`;
}
