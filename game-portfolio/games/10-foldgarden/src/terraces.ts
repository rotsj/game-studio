import type { Garden } from './game';

export const compass = ['North', 'East', 'South', 'West'];
export const roman = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export function marks(g: Garden, i: number) {
  const values: { id: string; label: string; short: string }[] = [];
  if (i === g.start) values.push({ id: 'seed', label: 'Seed', short: 'S' });
  if (i === g.end) values.push({ id: 'home', label: 'Home', short: 'H' });
  if (g.trees.includes(i)) values.push({ id: 'tree', label: 'Tree', short: 'T' });
  const portal = g.portals.find((pair) => pair.includes(i));
  if (portal)
    values.push(
      portal[0] === i
        ? { id: 'inlet', label: 'Portal in', short: 'IN' }
        : { id: 'landing', label: 'Portal out', short: 'OUT' },
    );
  const key = g.keys.find(([tile]) => tile === i);
  if (key) values.push({ id: 'rune', label: 'Rune ' + key[1], short: 'K' + key[1] });
  const gate = g.gates.find(([tile]) => tile === i);
  if (gate) values.push({ id: 'gate', label: 'Gate ' + gate[1], short: 'G' + gate[1] });
  const hinge = g.links.findIndex((pair) => pair.includes(i));
  if (hinge >= 0)
    values.push({
      id: 'hinge',
      label: 'Hinge ' + String.fromCharCode(65 + hinge),
      short: String.fromCharCode(65 + hinge),
    });
  if (g.lifts.includes(i)) values.push({ id: 'lift', label: 'Lift', short: '↥' });
  return values;
}
export function glaze(g: Garden, i: number) {
  const ids = marks(g, i).map((m) => m.id);
  return (
    ['inlet', 'landing', 'gate', 'rune', 'home', 'seed', 'lift', 'hinge', 'tree'].find((id) =>
      ids.includes(id),
    ) ?? 'plain'
  );
}
export const symbol = (id: string, cls = '') =>
  `<svg class="stamp ${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="./studio/marks.svg#${id}"/></svg>`;
