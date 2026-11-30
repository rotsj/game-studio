import { CHARACTERS } from './content';
export function portrait(id: string) {
  const n = Math.max(
      0,
      CHARACTERS.findIndex((c) => c.id === id),
    ),
    c = CHARACTERS[n],
    skin = ['#c68d62', '#ddaf7c', '#b57752', '#e1b68a'][n % 4],
    hair = ['#372a21', '#d9d0ad', '#773e27', '#171c19'][n % 4];
  const hats: Record<string, string> = {
    cap: '<path d="M63 89Q88 32 147 58L165 90 88 79 49 96Z"/>',
    helm: '<path d="M60 97V63L102 35 150 62 159 100 129 85 109 53 82 91Z"/><path d="M104 36V11H114V52Z"/>',
    veil: '<path d="M43 159L61 71Q107 20 155 67L180 163 144 143 147 82 109 55 74 83 75 149Z"/>',
    mask: '<path d="M73 115L106 105 144 116 132 140 88 141Z" fill="#f4ebc8"/>',
    staff:
      '<path d="M157 47H168V218H157Z" fill="#d69d29"/><circle cx="162" cy="41" r="13" fill="#d69d29"/>',
    hood: '<path d="M41 160L60 72 109 30 158 75 177 163 145 145 145 92 109 63 74 93 76 145Z"/>',
    crown: '<path d="M70 78L60 37 91 53 109 20 127 53 155 37 146 78Z" fill="#f2c94c"/>',
    collar: '<path d="M64 148L43 117 96 139 112 162 133 139 172 116 154 160Z" fill="#eee1b3"/>',
  };
  return `<svg viewBox="0 0 220 240" aria-hidden="true"><path fill="${c.palette}" d="M0 0H220V240H0Z"/><path fill="#2a241c" opacity=".12" d="M0 0L220 240H0ZM220 0V240L0 0Z"/><circle cx="110" cy="101" r="78" fill="#e6cb78" opacity=".4"/><path fill="#302b22" d="M21 240L39 174 92 148H128L181 174 205 240Z"/><path fill="${skin}" d="M93 130H129V173L110 193 89 172Z"/><path fill="${hair}" d="M64 112V77L91 51 134 54 155 82 147 132Z"/><path fill="${skin}" d="M73 89L93 72 131 77 148 99 139 139 111 156 84 139Z"/><path fill="#f1d6a4" opacity=".45" d="M111 78L112 152 87 137 75 94 93 76Z"/><path fill="${hair}" d="M79 104H97V109H79ZM123 104H140V109H123Z"/><path fill="#9a5842" d="M110 109L101 127H117ZM96 137H124L111 143Z"/><g fill="${hair}">${hats[c.silhouette]}</g><path fill="${c.palette}" d="M39 181L83 164 111 195 136 165 181 184 199 240H21Z"/><path fill="#eed7a2" d="M108 194H114V240H108Z"/><circle cx="111" cy="213" r="5" fill="#c89d33"/></svg>`;
}
export const crown = `<svg viewBox="0 0 400 340" aria-hidden="true"><path fill="#392a1f" d="M17 319L33 125 77 125 77 74 123 74 123 159 166 159 166 37 204 37 204 139 246 139 246 89 288 89 288 158 329 158 329 111 375 111 389 319Z"/><path fill="#b27b2d" d="M1 319L1 228 61 228 61 184 111 184 111 249 171 249 171 180 231 180 231 224 286 224 286 203 345 203 345 253 400 253V340H0Z"/><path fill="#f2cd4e" stroke="#30241a" stroke-width="9" d="M117 126L101 39 158 74 201 12 243 74 300 39 282 126Z"/><path fill="#d24e3c" d="M185 82L200 62 216 82 200 103Z"/><g fill="#ebcc73"><path d="M47 144H60V168H47ZM89 96H102V121H89ZM178 56H191V85H178ZM258 113H271V138H258ZM342 137H355V161H342Z"/></g></svg>`;
