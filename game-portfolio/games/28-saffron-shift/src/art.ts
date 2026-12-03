// Strict 5-Color Hex LUT:
// BG #1c1917 | SURFACE #2c2724 | INK #faf6ef | ACCENT #f59e0b | ALERT #ef4444

export const dish = (id: number, size = 56) => {
  const food = [
    // 0: Charred aubergine (grill)
    '<path d="M16 42Q10 22 26 16Q42 20 36 44Z" fill="#2c2724" stroke="#faf6ef" stroke-width="2.5"/><path d="M26 16L19 11 26 7 33 13" fill="#f59e0b"/><path d="M20 26L30 36M18 34L27 42" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round"/>',
    // 1: Cumin skewers (grill)
    '<path d="M14 50L40 12M26 50L52 12" stroke="#faf6ef" stroke-width="2.5" stroke-linecap="round"/><path d="M19 30L25 20 35 25 29 35M31 30L37 20 47 25 41 35M14 40L19 32 28 37 23 45" fill="#ef4444" stroke="#f59e0b" stroke-width="2"/>',
    // 2: Lamb saffron (grill)
    '<path d="M14 42Q12 18 28 19Q39 17 44 30L51 39Q39 50 25 45Z" fill="#ef4444" stroke="#faf6ef" stroke-width="2.5"/><path d="M22 26L29 39M30 24L37 37" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/><circle cx="46" cy="39" r="4" fill="#faf6ef"/>',
    // 3: Sumac halloumi (grill)
    '<rect x="15" y="21" width="34" height="22" rx="3" fill="#faf6ef" stroke="#f59e0b" stroke-width="2.5"/><path d="M21 23L27 41M32 23L38 41M43 23L47 37" stroke="#1c1917" stroke-width="3" stroke-linecap="round"/><circle cx="26" cy="28" r="2" fill="#ef4444"/><circle cx="38" cy="35" r="2" fill="#ef4444"/>',
    // 4: Rose flatbread (oven)
    '<ellipse cx="32" cy="33" rx="22" ry="15" fill="#f59e0b" stroke="#faf6ef" stroke-width="2.5"/><path d="M19 30H23M32 24H36M39 37H43M26 39H30" stroke="#ef4444" stroke-width="3.5" stroke-linecap="round"/><circle cx="32" cy="33" r="3" fill="#faf6ef"/>',
    // 5: Apricot tagine (oven)
    '<path d="M13 43L32 12 51 43Z" fill="#ef4444" stroke="#faf6ef" stroke-width="2.5"/><ellipse cx="32" cy="43" rx="21" ry="6" fill="#f59e0b" stroke="#faf6ef" stroke-width="2"/><circle cx="32" cy="12" r="4" fill="#f59e0b"/>',
    // 6: Pistachio pie (oven)
    '<circle cx="32" cy="33" r="19" fill="#2c2724" stroke="#f59e0b" stroke-width="5"/><path d="M19 23L45 43M17 34L34 47M30 17L47 30M19 43L43 21" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round"/>',
    // 7: Zaatar parcels (oven)
    '<path d="M14 20L28 17 31 32 16 34ZM34 20L48 17 51 32 36 34ZM21 36L35 33 38 48 23 50Z" fill="#f59e0b" stroke="#faf6ef" stroke-width="2"/><path d="M21 23L26 29M41 23L46 29M28 39L33 45" stroke="#1c1917" stroke-width="2.5" stroke-linecap="round"/>',
    // 8: Lentil harira (pot)
    '<path d="M12 29H52L45 47H19Z" fill="#2c2724" stroke="#faf6ef" stroke-width="2.5"/><ellipse cx="32" cy="29" rx="20" ry="7" fill="#ef4444" stroke="#f59e0b" stroke-width="2"/><circle cx="24" cy="28" r="2.5" fill="#f59e0b"/><circle cx="36" cy="30" r="2.5" fill="#faf6ef"/>',
    // 9: Saffron rice (pot)
    '<path d="M14 44Q14 18 32 18Q50 18 50 44Z" fill="#f59e0b" stroke="#faf6ef" stroke-width="2"/><path d="M23 28L27 30M34 23L38 25M35 36L40 38M21 38L25 40" stroke="#faf6ef" stroke-width="2.5" stroke-linecap="round"/><path d="M10 44H54" stroke="#ef4444" stroke-width="3.5" stroke-linecap="round"/>',
    // 10: Cardamom stew (pot)
    '<path d="M16 23H48V42Q32 52 16 42Z" fill="#ef4444" stroke="#faf6ef" stroke-width="2.5"/><path d="M16 28H9V37H16M48 28H55V37H48" fill="none" stroke="#faf6ef" stroke-width="2.5"/><ellipse cx="32" cy="23" rx="16" ry="5.5" fill="#f59e0b"/>',
    // 11: Mint couscous (pot)
    '<ellipse cx="32" cy="33" rx="20" ry="14" fill="#f59e0b" stroke="#faf6ef" stroke-width="2"/><path d="M18 30L25 26M36 23L42 28M35 39L44 36" stroke="#1c1917" stroke-width="3" stroke-linecap="round"/><circle cx="30" cy="31" r="3" fill="#ef4444"/><circle cx="39" cy="33" r="2.5" fill="#faf6ef"/>',
  ][id % 12];
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="48" rx="27" ry="9" fill="#1c1917" stroke="#faf6ef" stroke-width="2"/>${food}</svg>`;
};

export const equipmentArt = (station: number, active = false, ready = false) => {
  const glow = ready ? '#f59e0b' : active ? '#ef4444' : '#443d38';
  const body = '#1c1917';
  const trim = ready ? '#f59e0b' : '#faf6ef';
  if (station === 0) {
    // Grill: Cast-iron chargrill grates + embers
    return `<svg viewBox="0 0 64 52" aria-hidden="true">
      <rect x="6" y="18" width="52" height="28" rx="4" fill="${body}" stroke="${trim}" stroke-width="2.5"/>
      <path d="M12 12H52M16 6V16M26 6V16M38 6V16M48 6V16" stroke="${trim}" stroke-width="2.5" stroke-linecap="round"/>
      <rect x="14" y="25" width="36" height="8" rx="2" fill="${glow}"/>
      <circle cx="20" cy="39" r="3" fill="${trim}"/><circle cx="44" cy="39" r="3" fill="${trim}"/>
    </svg>`;
  }
  if (station === 1) {
    // Oven: Copper-trimmed deck oven
    return `<svg viewBox="0 0 64 52" aria-hidden="true">
      <rect x="8" y="10" width="48" height="36" rx="4" fill="${body}" stroke="${trim}" stroke-width="2.5"/>
      <rect x="15" y="18" width="34" height="16" rx="2" fill="${glow}" stroke="${trim}" stroke-width="2"/>
      <path d="M21 26H43" stroke="#faf6ef" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="20" cy="40" r="2.5" fill="#f59e0b"/><circle cx="32" cy="40" r="2.5" fill="#faf6ef"/><circle cx="44" cy="40" r="2.5" fill="#f59e0b"/>
    </svg>`;
  }
  // Pot: Copper-clad stockpot on burner
  return `<svg viewBox="0 0 64 52" aria-hidden="true">
    <path d="M14 16H50L46 38H18Z" fill="${body}" stroke="${trim}" stroke-width="2.5"/>
    <path d="M10 16H54" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M14 23H9V30H15M50 23H55V30H49" fill="none" stroke="${trim}" stroke-width="2.5"/>
    <rect x="14" y="41" width="36" height="6" rx="2" fill="${glow}"/>
  </svg>`;
};

export const shopArt = () =>
  `<svg class="shop-art" viewBox="0 0 380 180" aria-hidden="true">
    <rect x="14" y="12" width="352" height="156" rx="8" fill="#2c2724" stroke="#443d38" stroke-width="3"/>
    <path d="M14 46H366" stroke="#f59e0b" stroke-width="3"/>
    <circle cx="95" cy="30" r="5" fill="#f59e0b"/><circle cx="190" cy="30" r="5" fill="#ef4444"/><circle cx="285" cy="30" r="5" fill="#f59e0b"/>
    <rect x="34" y="58" width="92" height="72" rx="6" fill="#1c1917" stroke="#443d38" stroke-width="2"/>
    <rect x="144" y="58" width="92" height="72" rx="6" fill="#1c1917" stroke="#f59e0b" stroke-width="2.5"/>
    <rect x="254" y="58" width="92" height="72" rx="6" fill="#1c1917" stroke="#443d38" stroke-width="2"/>
    <g transform="translate(48 64)">${dish(2, 64).replace(/<svg[^>]*>/, '').replace('</svg>', '')}</g>
    <g transform="translate(158 64)">${dish(5, 64).replace(/<svg[^>]*>/, '').replace('</svg>', '')}</g>
    <g transform="translate(268 64)">${dish(10, 64).replace(/<svg[^>]*>/, '').replace('</svg>', '')}</g>
    <rect x="24" y="140" width="332" height="14" rx="4" fill="#1c1917" stroke="#443d38" stroke-width="2"/>
    <rect x="44" y="144" width="72" height="6" rx="2" fill="#f59e0b"/>
    <rect x="154" y="144" width="72" height="6" rx="2" fill="#ef4444"/>
    <rect x="264" y="144" width="72" height="6" rx="2" fill="#f59e0b"/>
  </svg>`;

export const ghostHand = () =>
  `<svg class="ghost-hand" width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M13 5a2.5 2.5 0 0 1 5 0v9h1.5a2 2 0 0 1 2 2v1h1.5a2 2 0 0 1 2 2v4c0 3.5-2.8 6-6.5 6h-3.5c-2.5 0-4.6-1.4-5.7-3.6L6.6 20a2 2 0 0 1 3.4-2.1l3 3.1V5Z" fill="#faf6ef" stroke="#1c1917" stroke-width="2" stroke-linejoin="round"/>
  </svg>`;
