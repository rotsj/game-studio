import { neighbor, rotate, suggestedTurn, trace, type Chart } from './game';
import board from './chart-assets/board.svg?raw';
import socket from './chart-assets/ceramic-socket.svg?raw';
import capDry from './chart-assets/cap-dry.svg?raw';
import capWet from './chart-assets/cap-wet.svg?raw';
import elbowDry from './chart-assets/elbow-dry.svg?raw';
import elbowWet from './chart-assets/elbow-wet.svg?raw';
import straightDry from './chart-assets/straight-dry.svg?raw';
import straightWet from './chart-assets/straight-wet.svg?raw';
import manifoldDry from './chart-assets/manifold-dry.svg?raw';
import manifoldWet from './chart-assets/manifold-wet.svg?raw';
import crossDry from './chart-assets/cross-dry.svg?raw';
import crossWet from './chart-assets/cross-wet.svg?raw';
import pump from './chart-assets/pump.svg?raw';
import harbour from './chart-assets/harbour.svg?raw';
import valve from './chart-assets/valve.svg?raw';
import delivery from './chart-assets/delivery.svg?raw';
import targetWaiting from './chart-assets/target-waiting.svg?raw';
import targetLit from './chart-assets/target-lit.svg?raw';
import islandWaiting from './chart-assets/island-waiting.svg?raw';
import islandLit from './chart-assets/island-lit.svg?raw';
import fixed from './chart-assets/fixed.svg?raw';
import linked from './chart-assets/linked.svg?raw';
import blocked from './chart-assets/blocked.svg?raw';
import hintMark from './chart-assets/hint.svg?raw';
import ripple from './chart-assets/ripple.svg?raw';
import spark from './chart-assets/spark.svg?raw';
import frame1 from './chart-assets/frame-1.svg?raw';
import frame2 from './chart-assets/frame-2.svg?raw';
import frame3 from './chart-assets/frame-3.svg?raw';
import frame4 from './chart-assets/frame-4.svg?raw';
import frame5 from './chart-assets/frame-5.svg?raw';
import frame6 from './chart-assets/frame-6.svg?raw';
import './chart-art.css';

// Every SVG owns its gradient IDs. Prefix them before inlining to keep neighbouring
// fittings and the simultaneous preview from resolving one another's paint servers.
const modules = {
  board,
  socket,
  capDry,
  capWet,
  elbowDry,
  elbowWet,
  straightDry,
  straightWet,
  manifoldDry,
  manifoldWet,
  crossDry,
  crossWet,
  pump,
  harbour,
  valve,
  delivery,
  targetWaiting,
  targetLit,
  islandWaiting,
  islandLit,
  fixed,
  linked,
  blocked,
  hintMark,
  ripple,
  spark,
  frame1,
  frame2,
  frame3,
  frame4,
  frame5,
  frame6,
};
const moduleNames = new Map(Object.entries(modules).map(([name, source]) => [source, name]));
function symbolDefinitions(prefix: string) {
  return Object.entries(modules)
    .map(([name, source]) => {
      const viewBox = source.match(/viewBox="([^"]+)"/)?.[1];
      const idPrefix = `${prefix}-${name}`;
      const contents = source
        .replace(/^<svg[^>]*>/, '')
        .replace(/<\/svg>\s*$/, '')
        .replace(/id="([^"]+)"/g, (_match, id: string) => `id="${idPrefix}-${id}"`)
        .replace(/url\(#([^)]+)\)/g, (_match, id: string) => `url(#${idPrefix}-${id})`)
        .replace(
          /(href=")#([^"]+)"/g,
          (_match, attr: string, id: string) => `${attr}#${idPrefix}-${id}"`,
        );
      return `<symbol id="${idPrefix}" viewBox="${viewBox}">${contents}</symbol>`;
    })
    .join('');
}
const spriteId = 'tideglass-chart-sprite';
const symbolPrefix = 'tideglass-chart';
const symbols = symbolDefinitions(symbolPrefix);

/** A single shared sprite remains mounted while the app replaces its screens. */
export function chartSymbolSprite() {
  return `<svg id="${spriteId}" aria-hidden="true" width="0" height="0" style="position:absolute;overflow:hidden"><defs>${symbols}</defs></svg>`;
}
export function installChartSymbols() {
  if (typeof document === 'undefined' || document.getElementById(spriteId)) return;
  document.body.insertAdjacentHTML('beforeend', chartSymbolSprite());
}

const frames = [frame1, frame2, frame3, frame4, frame5, frame6];
const families = [
  { mask: 1, dry: capDry, wet: capWet },
  { mask: 3, dry: elbowDry, wet: elbowWet },
  { mask: 5, dry: straightDry, wet: straightWet },
  { mask: 7, dry: manifoldDry, wet: manifoldWet },
  { mask: 15, dry: crossDry, wet: crossWet },
];

/** Explain the boundary of the authoritative wet set for both the arrow and its sound. */
export function portStop(c: Chart, wet: ReadonlySet<number>, i: number, d: number) {
  const bit = 1 << d;
  if (!(c.tiles[i] & bit)) return;
  const j = neighbor(i, d, c.size),
    opposite = 1 << ((d + 2) % 4);
  if (j < 0 || !(c.tiles[j] & opposite)) return 'open-port';
  if (!wet.has(j) && ((c.valves[i] !== 0 && c.valves[i] !== bit) || c.valves[j] === opposite))
    return 'valve-blocked';
}

export type ChartArtOptions = {
  preview?: boolean;
  pressed?: number;
  arrival?: number[];
  gesture?: boolean;
  previous?: Chart;
  moved?: number;
};

export function chartSvg(c: Chart, options: ChartArtOptions = {}) {
  const {
    preview = false,
    pressed = -1,
    arrival = [],
    gesture = false,
    previous,
    moved = -1,
  } = options;
  installChartSymbols();
  const moduleId = (source: string) => `${symbolPrefix}-${moduleNames.get(source)}`;
  // Each original module uses a 104-unit viewBox for two units of port bleed.
  const moduleImage = (source: string, step: number, angle = 0, cls = '') => {
    const extent = step * 1.04;
    return `<use class="chart-module ${cls}" href="#${moduleId(source)}" x="${-extent / 2}" y="${-extent / 2}" width="${extent}" height="${extent}" transform="rotate(${angle})"/>`;
  };
  const fitting = (mask: number, active: boolean, step: number) => {
    for (const family of families) {
      for (let quarter = 0; quarter < 4; quarter++) {
        if (rotate(family.mask, quarter) === mask) {
          return moduleImage(
            active ? family.wet : family.dry,
            step,
            quarter * 90,
            active ? 'wet-fitting' : 'dry-fitting',
          );
        }
      }
    }
    return '';
  };
  const pipeLine = (mask: number) => {
    const ends = [
      [0, -reach],
      [reach, 0],
      [0, reach],
      [-reach, 0],
    ].filter((_, direction) => mask & (1 << direction));
    if (ends.length === 2) return `M${ends[0]}Q0 0 ${ends[1]}`;
    return ends.map(([x, y]) => `M0 0L${x} ${y}`).join('');
  };
  const flow = trace(c);
  const wet = new Set(flow.wet);
  const previousWet = new Set(previous ? trace(previous).wet : []);
  const newFlow = previous ? flow.wet.filter((i) => !previousWet.has(i)) : arrival;
  const newlyRewarded = new Set(
    previous ? flow.wet.filter((i) => !previous.rewarded.includes(i)) : [],
  );
  const movedPair = c.pairs.find((pair) => pair.includes(moved));
  const movedTiles: number[] =
    moved >= 0 ? [moved, ...(movedPair?.filter((i) => i !== moved) ?? [])] : [];
  const step = 360 / c.size;
  const reach = step / 2;
  const sparse = c.tiles.filter(Boolean).length < c.tiles.length / 2;
  const compassCell = sparse ? c.tiles.slice(0, c.size).findIndex((tile) => !tile) : -1;
  const contourCell = sparse
    ? c.tiles.length - c.size + c.tiles.slice(-c.size).findIndex((tile) => !tile)
    : -1;
  const hint = gesture && c.status === 'playing' ? suggestedTurn(c) : -1;
  const frame = frames[Math.min(5, Math.floor(c.level / 10))];
  const compact =
    c.size === 6 && typeof matchMedia !== 'undefined' && matchMedia('(max-width: 360px)').matches;
  const viewBox = compact ? '12 12 360 360' : '0 0 384 384';
  let svg = `<svg viewBox="${viewBox}" ${preview ? 'aria-hidden="true"' : 'role="group" aria-label="Waterworks chart"'}><use href="#${moduleId(board)}" width="384" height="384"/>${compact ? '' : `<use href="#${moduleId(frame)}" width="384" height="384" class="chart-frame"/>`}`;
  for (let i = 0; i < c.tiles.length; i++) {
    const x = 12 + ((i % c.size) + 0.5) * step;
    const y = 12 + (Math.floor(i / c.size) + 0.5) * step;
    if (!c.tiles[i]) {
      const decoration =
        i === compassCell
          ? '<circle r="12"/><circle r="8"/><path d="M0-15v30M-15 0h30M0-12l3 9-3-2-3 2Z"/>'
          : i === contourCell
            ? '<path d="M-20 1q8-11 20-7t20-7M-20 7q8-11 20-7t20-7M-20 13q8-11 20-7t20-7"/>'
            : '<path d="M-3 0h6M0-3v6"/>';
      svg += `<g class="empty-cell" transform="translate(${x} ${y})">${decoration}</g>`;
      continue;
    }
    const active = wet.has(i);
    const pair = c.pairs.findIndex((p) => p.includes(i));
    const beacon = c.required.includes(i);
    const terminal = c.ends.includes(i);
    const source = c.source === i;
    const interactive = !c.locked[i] && c.status === 'playing';
    const rect = `x="${-reach}" y="${-reach}" width="${step}" height="${step}"`;
    const label = `Rotate pipe ${i + 1}${pair >= 0 ? ', linked gear ' + String.fromCharCode(65 + pair) : ''}${c.valves[i] ? ', one-way valve' : ''}${beacon ? ', island delivery' : ''}${active ? ', flowing' : ', dry'}`;
    const arrivalIndex = newFlow.indexOf(i);
    const arrivalDelay = (preview ? 0 : 160) + Math.max(0, arrivalIndex) * (preview ? 140 : 90);
    const turnIndex = movedTiles.indexOf(i);
    const turnDelay = turnIndex > 0 ? 40 : 0;
    const rotatedPreview = preview && previous && c.rotations[i] !== previous.rotations[i];
    const freshFitting =
      arrivalIndex >= 0
        ? preview
          ? `${fitting(c.tiles[i], false, step)}<svg x="${-reach}" y="${-reach}" width="${step}" height="${step}" viewBox="${-reach} ${-reach} ${step} ${step}" overflow="hidden"><path class="preview-water" d="${pipeLine(c.tiles[i])}" pathLength="100" style="animation-delay:${arrivalDelay}ms"/></svg>`
          : `${fitting(c.tiles[i], false, step)}<g class="water-arrival" style="animation-delay:${arrivalDelay}ms">${fitting(c.tiles[i], true, step)}</g>`
        : fitting(c.tiles[i], active, step);
    svg += `<g transform="translate(${x} ${y})" ${!preview && interactive ? `data-tile="${i}" role="button" tabindex="0" aria-label="${label}"` : ''} class="tile ${interactive ? 'rotatable' : 'fixed'} ${active ? 'wet' : 'dry'} ${arrival.includes(i) && !preview ? 'arrival' : ''} ${i === hint ? 'hinted' : ''} ${i === pressed ? 'pressed' : ''}"><rect ${rect} class="tile-hit"/><g class="tile-body">${moduleImage(socket, step)}<g class="${turnIndex >= 0 && !preview ? 'turning-fitting' : ''}" style="animation-delay:${turnDelay}ms">${freshFitting}`;
    if (c.valves[i]) svg += moduleImage(valve, step, [1, 2, 4, 8].indexOf(c.valves[i]) * 90);
    svg += '</g>';
    if (source) svg += moduleImage(pump, step);
    if (terminal)
      svg += `<g class="target-marker ${active ? 'lit' : 'unlit'} ${!active && c.used >= c.budget ? 'target-exhausted' : ''}">${moduleImage(harbour, step)}${moduleImage(active ? targetLit : targetWaiting, step)}</g>`;
    if (beacon) {
      const marker = `${moduleImage(delivery, step)}${moduleImage(active ? islandLit : islandWaiting, step)}`;
      svg += `<g class="${!active && c.used >= c.budget ? 'target-exhausted' : ''}">${c.valves[i] ? `<g transform="translate(${-reach * 0.55} ${-reach * 0.55}) scale(.6)">${marker}</g>` : marker}</g>`;
    }
    if (c.locked[i] && !source && !terminal) svg += moduleImage(fixed, step);
    if (active) {
      for (let d = 0; d < 4; d++) {
        const stop = portStop(c, wet, i, d);
        if (stop) {
          svg += `<g class="port-warning ${stop}">${moduleImage(blocked, step, d * 90)}</g>`;
          if (previous && !preview) {
            svg += `<svg x="${-reach}" y="${-reach}" width="${step}" height="${step}" viewBox="${-reach} ${-reach} ${step} ${step}" overflow="hidden"><g transform="rotate(${d * 90})"><g class="port-sputter" style="animation-delay:160ms"><path d="M0 ${-reach + 4}v${step * 0.12}M${-step * 0.06} ${-reach + 7}l${-step * 0.04} ${step * 0.05}M${step * 0.06} ${-reach + 7}l${step * 0.04} ${step * 0.05}"/></g></g></svg>`;
          }
        }
      }
    }
    if (pair >= 0)
      svg += `<g class="gear-tag">${moduleImage(linked, step)}<text x="${(step * 36) / 100}" y="${(-step * 35) / 100 + 3.5}">${String.fromCharCode(65 + pair)}</text></g>`;
    if (arrivalIndex >= 0 && !preview) {
      const variant = i % 12;
      const rays = Array.from({ length: 3 + (variant % 4) }, (_, n) => {
        const angle = (n * 360) / (3 + (variant % 4)) + variant * 17;
        return `<path transform="rotate(${angle})" d="M0 ${-step * 0.2}v${-step * 0.07}"/>`;
      }).join('');
      const foam =
        c.combo >= 3
          ? Array.from({ length: (c.combo - 2) * 2 }, (_, n) => {
              const angle = (n * Math.PI * 2) / ((c.combo - 2) * 2);
              const radius = step * (0.12 + (n % 2) * 0.06);
              return `<circle cx="${Math.cos(angle) * radius}" cy="${Math.sin(angle) * radius}" r="${step * 0.018}"/>`;
            }).join('')
          : '';
      svg += `<svg x="${-reach}" y="${-reach}" width="${step}" height="${step}" viewBox="${-reach} ${-reach} ${step} ${step}" overflow="hidden"><g class="arrival-bloom" style="animation-delay:${arrivalDelay}ms">${moduleImage(ripple, step)}${moduleImage(spark, step, variant * 15)}${rays}<g class="surge-foam">${foam}</g></g></svg>`;
    }
    if (newlyRewarded.has(i) && !preview)
      svg += `<text class="tile-score" x="0" y="${-step * 0.25}" style="animation-delay:${arrivalDelay}ms">+${100 * c.combo}</text>`;
    if (rotatedPreview) svg += `<rect ${rect} class="preview-rotation"/>`;
    if (i === hint) svg += `<g class="turn-hint">${moduleImage(hintMark, step)}</g>`;
    svg += `</g><rect ${rect} class="tile-focus"/></g>`;
    if (i === hint && !preview)
      svg += `<g class="ghost-gesture" transform="translate(${x + 12} ${y + 16})" aria-hidden="true"><circle class="ghost-ring" r="15"/><path d="M-4 14V-5a4 4 0 0 1 8 0v9q10-3 13 4l-2 17H0l-9-11q-3-5 1-7Z"/></g>`;
  }
  for (let n = 0; n < c.size; n++) {
    const center = 12 + (n + 0.5) * step;
    const columnX = compact ? center - step * 0.36 : center;
    const rowY = compact ? center + step * 0.35 : center + 2.5;
    svg += `<g class="chart-coordinates" aria-hidden="true"><text x="${columnX}" y="${compact ? 20 : 10}">${String.fromCharCode(65 + n)}</text><text x="${compact ? 18 : 8}" y="${rowY}">${n + 1}</text></g>`;
  }
  if (compact)
    svg += `<use href="#${moduleId(frame)}" x="12" y="12" width="360" height="360" class="chart-frame"/>`;
  return svg + '</svg>';
}
