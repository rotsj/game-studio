import { CHARACTERS } from './content';

/**
 * Generates an illuminated-manuscript character portrait SVG harmonized with
 * the Royal Indigo & Leaf Gold 5-color LUT (#151c33, #212b4d, #f7eed7, #e0b44c, #d94854).
 */
export function portrait(id: string) {
  const n = Math.max(
    0,
    CHARACTERS.findIndex((c) => c.id === id),
  );
  const c = CHARACTERS[n];
  const bgTone = ['#192240', '#212b4d', '#151c33', '#273259'][n % 4];
  const cloakTone = ['#212b4d', '#2a355c', '#18203b', '#2e3860'][n % 4];
  const skin = ['#e8d7b9', '#dfc9a4', '#d4b88d', '#f0e2c8'][n % 4];
  const hair = ['#151c33', '#e0b44c', '#5e232e', '#263052'][n % 4];
  const trim = n % 3 === 0 ? '#d94854' : '#e0b44c';

  const hats: Record<string, string> = {
    cap: '<path d="M63 89Q88 32 147 58L165 90 88 79 49 96Z"/>',
    helm: '<path d="M60 97V63L102 35 150 62 159 100 129 85 109 53 82 91Z"/><path d="M104 36V11H114V52Z" fill="#e0b44c"/>',
    veil: '<path d="M43 159L61 71Q107 20 155 67L180 163 144 143 147 82 109 55 74 83 75 149Z"/>',
    mask: '<path d="M73 115L106 105 144 116 132 140 88 141Z" fill="#f7eed7"/>',
    staff:
      '<path d="M157 47H168V218H157Z" fill="#e0b44c"/><circle cx="162" cy="41" r="13" fill="#e0b44c"/><circle cx="162" cy="41" r="5" fill="#d94854"/>',
    hood: '<path d="M41 160L60 72 109 30 158 75 177 163 145 145 145 92 109 63 74 93 76 145Z"/>',
    crown:
      '<path d="M70 78L60 37 91 53 109 20 127 53 155 37 146 78Z" fill="#e0b44c"/><circle cx="109" cy="56" r="5" fill="#d94854"/>',
    collar: '<path d="M64 148L43 117 96 139 112 162 133 139 172 116 154 160Z" fill="#f7eed7"/>',
  };

  return `<svg viewBox="0 0 220 240" aria-hidden="true">
    <path fill="${bgTone}" d="M0 0H220V240H0Z"/>
    <path fill="#151c33" opacity=".35" d="M0 0L220 240H0ZM220 0V240L0 0Z"/>
    <circle cx="110" cy="100" r="76" fill="none" stroke="#e0b44c" stroke-width="1.5" stroke-dasharray="4 4" opacity=".55"/>
    <circle cx="110" cy="100" r="66" fill="#e0b44c" opacity=".14"/>
    <path fill="#151c33" d="M21 240L39 174 92 148H128L181 174 205 240Z"/>
    <path fill="${skin}" d="M93 130H129V173L110 193 89 172Z"/>
    <path fill="${hair}" d="M64 112V77L91 51 134 54 155 82 147 132Z"/>
    <path fill="${skin}" d="M73 89L93 72 131 77 148 99 139 139 111 156 84 139Z"/>
    <path fill="#f7eed7" opacity=".32" d="M111 78L112 152 87 137 75 94 93 76Z"/>
    <path fill="${hair}" d="M79 104H97V109H79ZM123 104H140V109H123Z"/>
    <path fill="#151c33" opacity=".45" d="M110 109L101 127H117ZM96 137H124L111 143Z"/>
    <g fill="${hair}">${hats[c.silhouette]}</g>
    <path fill="${cloakTone}" d="M39 181L83 164 111 195 136 165 181 184 199 240H21Z"/>
    <path fill="none" stroke="#e0b44c" stroke-width="1.5" opacity=".6" d="M39 181L83 164 111 195 136 165 181 184"/>
    <path fill="#f7eed7" d="M108 194H114V240H108Z"/>
    <circle cx="111" cy="213" r="6" fill="${trim}"/>
  </svg>`;
}

export const crown = `<svg viewBox="0 0 400 340" aria-hidden="true">
  <circle cx="200" cy="135" r="118" fill="none" stroke="#e0b44c" stroke-width="1.5" stroke-dasharray="5 5" opacity=".45"/>
  <circle cx="200" cy="135" r="92" fill="#e0b44c" opacity=".08"/>
  <path fill="#212b4d" stroke="#e0b44c" stroke-opacity=".35" stroke-width="2" d="M17 319L33 125 77 125 77 74 123 74 123 159 166 159 166 37 204 37 204 139 246 139 246 89 288 89 288 158 329 158 329 111 375 111 389 319Z"/>
  <path fill="#151c33" d="M1 319L1 228 61 228 61 184 111 184 111 249 171 249 171 180 231 180 231 224 286 224 286 203 345 203 345 253 400 253V340H0Z"/>
  <path fill="#e0b44c" stroke="#151c33" stroke-width="7" stroke-linejoin="round" d="M117 126L101 39 158 74 201 12 243 74 300 39 282 126Z"/>
  <path fill="#d94854" d="M185 82L200 62 216 82 200 103Z"/>
  <g fill="#f7eed7" opacity=".85">
    <path d="M47 144H60V168H47ZM89 96H102V121H89ZM178 56H191V85H178ZM258 113H271V138H258ZM342 137H355V161H342Z"/>
  </g>
</svg>`;
