import type { Glaze, Pot } from './sim/rules';

export const glazeNames: Record<Glaze, string> = {
  ochre: 'Amber',
  jade: 'Celadon',
  chalk: 'Porcelain',
};
export const glyphs: Record<Glaze, string> = { ochre: '☼', jade: '≋', chalk: '◇' };

/** Local, authored ceramic illustrations. Unique IDs keep each glaze independent. */
export function potArt(pot: Pick<Pot, 'glaze' | 'shape'>, id: string, broken = false): string {
  const palettes = {
    ochre: ['#f0bd78', '#d08043', '#8e422d', '#633124'],
    jade: ['#d4dfba', '#9cbca6', '#557b6e', '#294e48'],
    chalk: ['#fff0d3', '#e7d8b8', '#b69b76', '#705c44'],
  };
  const [light, mid, dark, ink] = palettes[pot.glaze];
  const shape =
    pot.shape === 'vase'
      ? 'M48 20Q60 17 72 20L69 43C68 51 92 59 91 83C90 105 81 119 60 120C39 119 30 105 29 83C28 59 52 51 51 43Z'
      : pot.shape === 'bowl'
        ? 'M18 64Q60 54 102 64C99 93 86 110 67 114H53C34 110 21 93 18 64Z'
        : 'M29 42Q60 35 91 42L85 101Q80 114 60 114Q40 114 35 101Z';
  const lipY = pot.shape === 'vase' ? 21 : pot.shape === 'bowl' ? 65 : 43;
  const lipRx = pot.shape === 'vase' ? 12 : pot.shape === 'bowl' ? 42 : 31;
  const ornament =
    pot.glaze === 'ochre'
      ? '<g fill="none" stroke="' +
        ink +
        '" stroke-width="2.3"><circle cx="60" cy="82" r="10"/><path d="M60 66v-5m0 42v-5M44 82h-5m42 0h-5M49 71l-4-4m26 26 4 4M71 71l4-4M49 93l-4 4"/></g>'
      : pot.glaze === 'jade'
        ? '<g fill="none" stroke="' +
          ink +
          '" stroke-width="2.5"><path d="M33 76q13-8 27 0t27 0M33 85q13-8 27 0t27 0M37 94q11-8 23 0t23 0"/></g>'
        : '<g fill="none" stroke="' +
          ink +
          '" stroke-width="2"><path d="m60 66 13 17-13 17-13-17Z"/><path d="m60 73 7 10-7 10-7-10Z"/></g>';
  return (
    '<svg viewBox="0 0 120 135" fill="none" aria-hidden="true"><defs><linearGradient id="g-' +
    id +
    '" x1="20" y1="55" x2="102" y2="80" gradientUnits="userSpaceOnUse"><stop stop-color="' +
    dark +
    '"/><stop offset=".24" stop-color="' +
    light +
    '"/><stop offset=".53" stop-color="' +
    mid +
    '"/><stop offset="1" stop-color="' +
    dark +
    '"/></linearGradient><clipPath id="c-' +
    id +
    '"><path d="' +
    shape +
    '"/></clipPath></defs><ellipse cx="60" cy="122" rx="41" ry="6" fill="#080605" opacity=".3"/><path d="' +
    shape +
    '" fill="url(#g-' +
    id +
    ')" stroke="' +
    ink +
    '" stroke-width="1.5"/><g clip-path="url(#c-' +
    id +
    ')"><path d="M10 105Q60 115 110 105M10 110Q60 120 110 110" stroke="' +
    ink +
    '" stroke-width="2" opacity=".5"/><path d="M39 32Q28 75 44 100" stroke="' +
    light +
    '" stroke-width="5" opacity=".32" stroke-linecap="round"/>' +
    ornament +
    '<path d="M12 53h96M14 57h96" stroke="' +
    light +
    '" opacity=".2"/><g fill="' +
    ink +
    '" opacity=".23"><circle cx="41" cy="63" r=".8"/><circle cx="73" cy="58" r="1"/><circle cx="46" cy="93" r=".8"/><circle cx="79" cy="102" r="1"/><circle cx="53" cy="109" r=".7"/><circle cx="77" cy="71" r=".7"/></g>' +
    (broken
      ? '<path d="m61 20-9 31 16 15-17 19 12 16-8 23" stroke="#241a16" stroke-width="4"/>'
      : '') +
    '</g><ellipse cx="60" cy="' +
    lipY +
    '" rx="' +
    lipRx +
    '" ry="5" fill="' +
    ink +
    '" stroke="' +
    light +
    '" stroke-width="2.5"/><ellipse cx="60" cy="' +
    lipY +
    '" rx="' +
    (lipRx - 4) +
    '" ry="2.3" fill="#30261d" opacity=".7"/></svg>'
  );
}

export const flame =
  '<svg viewBox="0 0 24 28" fill="none" aria-hidden="true"><path d="M13 1C15 9 23 11 22 19A10 10 0 0 1 2 19C1 13 7 10 7 5C8 10 11 11 12 14C15 10 9 7 13 1Z" fill="currentColor"/><path d="M12 15C13 20 18 20 16 24C13 28 7 25 8 22C8 20 11 18 12 15Z" fill="#fbe3ad"/></svg>';
export const seal =
  '<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="m20 2 5 5 7 1 1 7 5 5-5 5-1 7-7 1-5 5-5-5-7-1-1-7-5-5 5-5 1-7 7-1Z" stroke="currentColor" stroke-width="1.5"/><path d="m20 10 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="currentColor"/></svg>';
