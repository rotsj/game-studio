import { stages, type Pot, type Shape } from '../sim/rules';

export const glazeNames = {
  ochre: 'Amber',
  jade: 'Celadon',
  chalk: 'Porcelain',
};
const forms: Record<Shape, [string, string]> = {
  cup: ['beaker', 'mug'],
  bowl: ['basin', 'footed'],
  vase: ['bottle', 'urn'],
};

// Each shape keeps its game identity while the potter alternates mould and slip pattern.
const counts = { cup: 0, bowl: 0, vase: 0 };
const shelves = stages.map((stage) =>
  stage.pots.map((pot) => {
    const index = counts[pot.shape]++;
    return {
      form: forms[pot.shape][index % 2],
      row: Math.floor(index / 2) % 4,
    };
  }),
);
export const bodyFor = (stage: number, pot: Pot) => shelves[stage][pot.id];
export type Finish = 'raw' | 'exact' | 'near' | 'cracked' | 'finished';
export function firingGrade(pot: Pot, heat: number): Finish {
  const gap = Math.abs(pot.heat - heat);
  return gap === 0 ? 'exact' : gap === 1 ? 'near' : 'cracked';
}
export const gradeName = {
  raw: 'Raw',
  exact: 'Exact',
  near: 'Near',
  cracked: 'Crack',
  finished: 'Fired',
};
export const pieceName = (pot: Pot) => glazeNames[pot.glaze] + ' ' + pot.shape;
export const bandName = (heat: number) =>
  heat < 3 ? 'Low' : heat < 7 ? 'Working' : 'High';
export type Entry = { pot: Pot; finish: Finish; points: number };
export type Receipt = {
  entries: Entry[];
  synergy: number;
  chain: number;
  total: number;
  label: string;
};
export function ticket(
  pots: Pot[],
  heat: number,
  result: { points: number; label: string; synergy: number },
): Receipt {
  const entries = pots.map((pot) => {
    const finish = firingGrade(pot, heat);
    return {
      pot,
      finish,
      points: finish === 'exact' ? 3 : finish === 'near' ? 2 : 0,
    };
  });
  return {
    entries,
    synergy: result.synergy,
    chain:
      result.points -
      result.synergy -
      entries.reduce((sum, e) => sum + e.points, 0),
    total: result.points,
    label: result.label,
  };
}

// CSS image URLs inherited from the DOM must resolve against the game document,
// even when Vite places the stylesheet one directory below it.
export const workshopAsset = (file: string) =>
  new URL('./workshop/' + file, document.baseURI).href;
