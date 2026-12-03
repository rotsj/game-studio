// Original vector artwork: carved rescue pieces and engraved coastal chart.
export type Mark =
  | 'rook'
  | 'lantern'
  | 'lighthouse'
  | 'shield'
  | 'heart'
  | 'pause'
  | 'sound'
  | 'muted'
  | 'arrow'
  | 'wait'
  | 'chart'
  | 'close'
  | 'star'
  | 'rock';
const paths: Record<Mark, string> = {
  rook: '<ellipse cx="32" cy="55" rx="24" ry="6" fill="#10251e" opacity=".25"/><path d="M13 51h38v7H13z" fill="#833c2c"/><path d="M19 48l5-25h16l5 25 6 3H13z" fill="#d95a39"/><path d="M24 24h16v6H24z" fill="#8e3d2c"/><path d="M16 9h8v9h5V7h7v11h5V9h8v17H16z" fill="#ed7954"/><path d="M19 11h3v7h-3M31 9h3v9h-3M43 11h3v7h-3" stroke="#ffc29a" stroke-width="2"/><path d="M26 32l-2 12M18 51h28" stroke="#ffb38b" stroke-width="3"/><path d="M38 31l3 15" stroke="#a34630" stroke-width="4"/>',
  lantern:
    '<circle cx="32" cy="32" r="26" fill="#eac66b" opacity=".13"/><path d="M25 19v-5a7 7 0 0 1 14 0v5" fill="none" stroke="#b48540" stroke-width="3"/><path d="M21 23l4-7h14l4 7-3 26H24z" fill="#af7f36"/><path d="M25 25h14l-2 19H27z" fill="#ffdf84"/><path d="M32 25v20" stroke="#fff2bd" stroke-width="2"/><path d="M21 48h22v5H21zM20 20h24v4H20z" fill="#755b32"/>',
  lighthouse:
    '<path d="M27 21L21 54h24l-7-33" fill="#f5ebce" stroke="currentColor" stroke-width="2"/><path d="M24 39h18l-1-6H25z" fill="#d95a39"/><path d="M24 17h17v8H24z" fill="#efd27e" stroke="currentColor" stroke-width="2"/><path d="M21 16l12-9 12 9zM17 55h32" fill="currentColor" stroke="currentColor" stroke-width="2"/><path d="M11 18H3m50 0h8M14 11L7 7m45 4 7-4" stroke="#d5ab64" stroke-width="2"/><path d="M29 48h7v7h-7z" fill="#172d29"/>',
  shield:
    '<path d="M32 8l19 8v17c0 11-19 23-19 23S13 44 13 33V16z" fill="none" stroke="currentColor" stroke-width="4"/><path d="M23 32l7 7 13-16" fill="none" stroke="currentColor" stroke-width="4"/>',
  heart:
    '<path d="M32 51S9 37 9 23c0-15 17-17 23-5 6-12 23-10 23 5 0 14-23 28-23 28Z" fill="currentColor"/>',
  pause: '<path d="M23 15v34m18-34v34" stroke="currentColor" stroke-width="6"/>',
  sound:
    '<path d="M11 26h11l13-11v34L22 38H11z" fill="currentColor"/><path d="M43 23q11 9 0 18m6-25q18 16 0 32" fill="none" stroke="currentColor" stroke-width="3"/>',
  muted:
    '<path d="M11 26h11l13-11v34L22 38H11z" fill="currentColor"/><path d="m43 25 14 14m0-14L43 39" stroke="currentColor" stroke-width="3"/>',
  arrow:
    '<path d="M12 32h39L37 18m14 14L37 46" fill="none" stroke="currentColor" stroke-width="3"/>',
  wait: '<path d="M18 10h28M18 54h28M22 11v9l20 24v9M42 11v9L22 44v9" fill="none" stroke="currentColor" stroke-width="3"/>',
  chart:
    '<path d="m9 15 15-5 16 7 15-6v38l-15 5-16-7-15 5zm15-5v37m16-30v37" fill="none" stroke="currentColor" stroke-width="3"/>',
  close: '<path d="m18 18 28 28m0-28L18 46" stroke="currentColor" stroke-width="3"/>',
  star: '<path d="m32 5 7 18 20 1-15 13 5 20-17-11-17 11 5-20L5 24l20-1z" fill="currentColor"/>',
  rock: '<path d="m7 46 8-24 13-7 12 4 15 26-14 8H18z" fill="#8c967f"/><path d="m7 46 21-31 6 33 21-3-14 8H18z" fill="#647d6c"/><path d="m16 24 11-7 11 5M12 45l18 6" fill="none" stroke="#c2c6a9" stroke-width="2"/>',
};
export const icon = (mark: Mark, cls = '') =>
  `<svg class="art ${cls}" viewBox="0 0 64 64" aria-hidden="true">${paths[mark]}</svg>`;
export const compass = `<svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="59"/><circle cx="80" cy="80" r="54"/><path d="M80 9v142M9 80h142M29 29l102 102M29 131 131 29"/><path d="m80 24 10 46 46 10-46 10-10 46-10-46-46-10 46-10Z"/><path d="m80 24 10 46-10 10Z" fill="currentColor"/></svg>`;
export const hero = `<svg viewBox="0 0 400 320" aria-hidden="true">
<defs><pattern id="sea-lines" width="40" height="16" patternUnits="userSpaceOnUse"><path d="M0 10q10-8 20 0t20 0" fill="none" stroke="#849b7c" stroke-width=".8" opacity=".35"/></pattern></defs>
<circle cx="200" cy="152" r="133" fill="#d5ab64" opacity=".06" stroke="#d5ab64"/><path d="M0 135h400v175H0z" fill="url(#sea-lines)"/>
<path d="m32 221 98-78 93 9 139-75-18 134-108 85-95-13z" fill="#0e221e" stroke="#a3aa86"/>
<path d="m32 209 98-78 93 9 139-75-18 134-108 85-95-13z" fill="#cfc9a6" stroke="#eee3c5"/>
<path d="m34 211 107 49 95 14 107-85M53 196l102 46 80 13 110-83M73 181l94 43 69 14 110-85M94 164l83 42 61 11 112-81M116 146l74 42 50 10 112-81M130 132l69 37 43 11 112-81" fill="none" stroke="#798b75"/>
<path d="m77 174 95 47 122-122M105 153l91 46 122-112M105 244l104-93M153 265l85-90M206 280l32-36" stroke="#798b75" fill="none"/>
<path d="M196 234v-55h98V119" stroke="#d95a39" stroke-dasharray="3 7" stroke-width="3" fill="none"/>
<g transform="translate(150 115) scale(1.6)">${paths.rook}</g><g transform="translate(267 99) scale(.8)">${paths.lantern}</g><g transform="translate(303 19) scale(.9)">${paths.lighthouse}</g>
<path d="m53 111 42-20m-28 29 44-21M262 290l57-40m-41 47 55-39" stroke="#7c9479"/>
<circle cx="77" cy="58" r="23" fill="none" stroke="#d5ab64" opacity=".6"/><path d="m77 26 5 27 27 5-27 5-5 27-5-27-27-5 27-5z" fill="none" stroke="#d5ab64"/>
</svg>`;
