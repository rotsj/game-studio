export const dish = (id: number, size = 64) => {
  const food = [
    '<path d="M13 44Q5 21 24 13Q44 19 35 46Z" fill="#754f85"/><path d="M24 13L16 9 23 5 31 11" fill="#427c45"/><path d="M20 24L28 36M17 33L25 42" stroke="#fff9ed" stroke-width="3"/>',
    '<path d="M13 53L40 10M26 53L53 10" stroke="#9b5235" stroke-width="3"/><path d="M19 30L26 19 36 24 29 35M32 30L39 19 49 24 42 35M13 41L18 33 28 38 22 47M26 41L31 33 41 38 35 47" fill="#f6432a" stroke="#ffce32" stroke-width="2"/>',
    '<path d="M12 43Q9 17 26 18Q38 15 43 29L52 39Q38 52 24 47Z" fill="#b45b3d" stroke="#713a2a" stroke-width="3"/><path d="M22 26L30 40M30 23L38 38" stroke="#ffce32" stroke-width="3"/><circle cx="46" cy="39" r="5" fill="#fff9ed"/>',
    '<path d="M13 20H51V45H13Z" fill="#ffce32" stroke="#c48c20" stroke-width="3"/><path d="M20 23L27 42M32 23L39 42M44 23L49 37" stroke="#a35a30" stroke-width="3"/>',
    '<ellipse cx="32" cy="32" rx="24" ry="17" fill="#ffce32" stroke="#d59230" stroke-width="3"/><path d="M18 29H21M32 22H35M40 36H43M26 39H29" stroke="#427c45" stroke-width="4"/>',
    '<path d="M11 45L32 10 53 45Z" fill="#f6432a" stroke="#9b5235" stroke-width="3"/><ellipse cx="32" cy="45" rx="23" ry="6" fill="#ffce32" stroke="#9b5235" stroke-width="3"/><circle cx="32" cy="12" r="4" fill="#ffce32"/>',
    '<circle cx="32" cy="33" r="20" fill="#89ac51" stroke="#ffce32" stroke-width="6"/><path d="M17 22L45 44M15 34L34 49M30 15L49 30M19 45L43 21M16 33L31 17M33 49L49 33" stroke="#ffce32" stroke-width="3"/>',
    '<path d="M13 19L28 16 31 33 15 35ZM34 19L49 16 52 33 36 35ZM20 36L35 33 38 50 22 52Z" fill="#ffce32" stroke="#a35a30" stroke-width="2"/><path d="M20 21L26 29M41 21L47 29M27 39L33 47" stroke="#427c45" stroke-width="2"/>',
    '<path d="M10 29H54L46 49H18Z" fill="#2d8be6" stroke="#142c4e" stroke-width="2"/><ellipse cx="32" cy="29" rx="22" ry="8" fill="#f89735"/><g fill="#89ac51"><circle cx="22" cy="27" r="3"/><circle cx="35" cy="31" r="3"/><circle cx="43" cy="26" r="2"/></g>',
    '<path d="M13 46Q13 17 32 17Q51 17 51 46Z" fill="#ffce32"/><path d="M23 27L27 29M34 22L38 24M35 36L40 38M21 39L25 41M42 29L46 31" stroke="#fff9ed" stroke-width="3"/><path d="M9 46H55" stroke="#2d8be6" stroke-width="4"/>',
    '<path d="M15 22H49V43Q32 54 15 43Z" fill="#f6432a" stroke="#142c4e" stroke-width="3"/><path d="M15 28H7V38H15M49 28H57V38H49" fill="none" stroke="#142c4e" stroke-width="3"/><ellipse cx="32" cy="22" rx="17" ry="6" fill="#b45b3d"/><circle cx="25" cy="21" r="3" fill="#89ac51"/>',
    '<ellipse cx="32" cy="33" rx="22" ry="16" fill="#ffce32"/><path d="M15 29L24 25M36 21L43 27M35 40L46 37M20 40L25 36" stroke="#427c45" stroke-width="4"/><g fill="#f6432a"><circle cx="30" cy="30" r="3"/><circle cx="40" cy="33" r="3"/></g>',
  ][id % 12];
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="48" rx="29" ry="10" fill="#fffdf2" stroke="#142c4e" stroke-width="2"/>${food}</svg>`;
};
export const equipmentArt = (station: number) =>
  `<svg viewBox="0 0 70 60" aria-hidden="true"><path d="M7 55H63V22H7Z" fill="${['#f6432a', '#2d8be6', '#ffce32'][station]}" stroke="#142c4e" stroke-width="3"/><path d="M4 20H66" stroke="#142c4e" stroke-width="5"/>${station === 0 ? '<path d="M14 13H57M19 5V17M30 5V17M41 5V17M52 5V17" stroke="#142c4e" stroke-width="3"/>' : station === 1 ? '<rect x="16" y="30" width="38" height="18" rx="3" fill="#142c4e"/><path d="M22 37H48" stroke="#ffce32" stroke-width="4"/>' : '<path d="M16 8H54L49 23H21Z" fill="#2d8be6" stroke="#142c4e" stroke-width="3"/><path d="M12 8H58" stroke="#142c4e" stroke-width="3"/>'}<circle cx="21" cy="29" r="3" fill="#fff9ed"/><circle cx="49" cy="29" r="3" fill="#fff9ed"/></svg>`;
export const shopArt = () =>
  `<svg class="shop-art" viewBox="0 0 380 205" aria-hidden="true"><path d="M29 180V61H351V180Z" fill="#2d8be6" stroke="#142c4e" stroke-width="5"/><path d="M16 57L39 13H341L364 57Z" fill="#f6432a" stroke="#142c4e" stroke-width="4"/><path d="M72 15L61 56M129 15L124 56M189 15V56M249 15L254 56M308 15L319 56" stroke="#fff9ed" stroke-width="24"/><path d="M16 57Q45 80 74 57Q103 80 132 57Q161 80 190 57Q219 80 248 57Q277 80 306 57Q335 80 364 57" fill="#f6432a" stroke="#142c4e" stroke-width="4"/><rect x="48" y="87" width="93" height="72" rx="8" fill="#fff9ed" stroke="#142c4e" stroke-width="4"/><rect x="239" y="87" width="93" height="72" rx="8" fill="#fff9ed" stroke="#142c4e" stroke-width="4"/><path d="M164 181V99Q190 72 216 99V181" fill="#142c4e"/><circle cx="204" cy="139" r="4" fill="#ffce32"/><path d="M13 184H367" stroke="#142c4e" stroke-width="9"/><g transform="translate(62 97)">${dish(
    0,
  )
    .replace(/<svg[^>]*>/, '')
    .replace('</svg>', '')}</g><g transform="translate(254 97)">${dish(2)
    .replace(/<svg[^>]*>/, '')
    .replace('</svg>', '')}</g></svg>`;
