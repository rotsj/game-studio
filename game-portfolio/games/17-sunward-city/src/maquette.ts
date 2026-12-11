import {
  BUILDINGS,
  SCENARIOS,
  connected,
  objectiveStatus,
  stats,
  validParcels,
  type City,
  type Kind,
  type Terrain,
} from './city';

export const art = (name: string) => new URL('./coast/' + name, document.baseURI).href;
export const kinds = BUILDINGS.map((b) => b.kind);
export const props = [
  'cypress',
  'olive',
  'pine',
  'palm',
  'shrub',
  'lavender',
  'reeds',
  'boulder',
  'shingle',
  'driftwood',
  'skiff',
  'buoy',
];
export const terrains: Terrain[] = ['land', 'water', 'ridge', 'marsh', 'clay', 'coast'];
export const pigments = ['#acc18b', '#60a6a4', '#abab92', '#93b399', '#cc9872', '#dfca98'];
export const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const seasonOf = (city: City) => Math.floor(city.month / 3) % 4;
export const address = (i: number) => String.fromCharCode(65 + (i % 6)) + (1 + Math.floor(i / 6));
export const neighbors = (i: number) =>
  [i - 6, i + 6, ...(i % 6 ? [i - 1] : []), ...(i % 6 < 5 ? [i + 1] : [])].filter(
    (j) => j >= 0 && j < 36,
  );
export const spritePosition = (kind: Kind, size: number) => {
  const i = kinds.indexOf(kind);
  return `background-size:${8 * size}px ${(5 * size * 144) / 128}px;background-position:-${(i % 8) * size}px -${(Math.floor(i / 8) * size * 144) / 128}px`;
};
export function dressing(terrain: Terrain, i: number, family: number) {
  const id = i * 7 + family * 13;
  const items = {
    land: ['olive', 'shrub', 'cypress', 'lavender', ''],
    water: ['buoy', '', 'skiff', '', ''],
    coast: ['shingle', 'palm', 'driftwood', 'shrub'],
    marsh: ['reeds', 'olive', 'reeds', 'shrub'],
    clay: ['boulder', 'shingle', 'lavender'],
    ridge: ['pine', 'boulder', 'shingle'],
  };
  return items[terrain][id % items[terrain].length];
}

const summaries = new WeakMap<City, ReturnType<typeof stats>>();
export function summaryStats(city: City) {
  let summary = summaries.get(city);
  if (!summary) {
    summary = stats(city);
    summaries.set(city, summary);
  }
  return summary;
}

const objectives = new WeakMap<City, ReturnType<typeof objectiveStatus>>();
export function summaryGoals(city: City) {
  let goals = objectives.get(city);
  if (!goals) {
    goals = objectiveStatus(city);
    objectives.set(city, goals);
  }
  return goals;
}

function describeNetwork(city: City, active: Kind, erase: boolean) {
  const roads = connected(city);
  const legal = new Set(
    erase ? city.cells.flatMap((c, i) => (c.kind ? [i] : [])) : validParcels(city, active),
  );
  const supplies = summaryStats(city);
  const linked = (i: number) => roads.has(i) || neighbors(i).some((j) => roads.has(j));
  const mark = (i: number) => {
    const k = city.cells[i].kind;
    if (!k) return '';
    if (!linked(i)) return '×';
    if ((k === 'home' || k === 'tower') && !supplies.served) return '!';
    if (k === 'water') return '≈';
    if (k === 'solar' || k === 'wind' || k === 'dam') return 'ϟ';
    if (k === 'farm') return '❧';
    return '';
  };
  return { roads, legal, linked, mark, entrance: SCENARIOS[city.scenario].entrance };
}

let lastNetwork:
  | { city: City; active: Kind; erase: boolean; value: ReturnType<typeof describeNetwork> }
  | undefined;
export function network(city: City, active: Kind, erase: boolean) {
  if (lastNetwork?.city !== city || lastNetwork.active !== active || lastNetwork.erase !== erase) {
    lastNetwork = { city, active, erase, value: describeNetwork(city, active, erase) };
  }
  return lastNetwork.value;
}

/** One primary press owns a preview. Leaving the board or a second contact cancels it. */
export function bindParcels(
  canvas: HTMLCanvasElement,
  hit: (e: PointerEvent) => number,
  preview: (i: number) => void,
  pick: (i: number) => void,
) {
  let owner: number | null = null;
  const controller = new AbortController();
  const options = { signal: controller.signal };
  function clear() {
    owner = null;
    preview(-1);
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (owner !== null || !e.isPrimary || e.button !== 0) {
        clear();
        return;
      }
      owner = e.pointerId;
      preview(hit(e));
    },
    options,
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (owner === e.pointerId) preview(hit(e));
    },
    options,
  );
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (owner !== e.pointerId) return;
      const i = hit(e);
      clear();
      if (i >= 0) pick(i);
    },
    options,
  );
  canvas.addEventListener('pointerleave', clear, options);
  canvas.addEventListener('pointercancel', clear, options);
  canvas.addEventListener('lostpointercapture', clear, options);
  window.addEventListener('blur', clear, options);
  return () => controller.abort();
}
