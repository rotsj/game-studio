import { LAYER, gateOpen, type State } from './rules';

/**
 * A readable, zero-WebGL room view. The game controls remain the source of
 * movement, exactly as they are in the dollhouse view; this board mirrors the
 * current rules state so a failed 3D renderer never hides a playable room.
 */
export class HousePlanView {
  constructor(private element: HTMLElement) {}

  update(state: State) {
    const seen = new Set(state.room.open);
    const guards = new Map(state.guards.map((guard, index) => [guard.at, index]));
    const sightlines = new Set<number>();
    state.guards.forEach((guard, index) => {
      if (state.room.guards[index].kind === 'listener') return;
      for (let distance = 1; distance <= 3; distance++) {
        const x = (guard.at % 7) + [0, 1, 0, -1][guard.facing] * distance;
        const y = Math.floor((guard.at % 63) / 7) + [-1, 0, 1, 0][guard.facing] * distance;
        const tile = Math.floor(guard.at / 63) * 63 + y * 7 + x;
        if (x < 0 || x >= 7 || !seen.has(tile) || (tile === state.room.gate && !gateOpen(state)))
          break;
        sightlines.add(tile);
      }
    });
    const marker = (tile: number) => {
      if (!seen.has(tile)) return '<span class="wall" aria-hidden="true"></span>';
      const marks: string[] = [];
      if (sightlines.has(tile)) marks.push('sight');
      let icon = '';
      if (tile === state.at) icon = '●';
      else if (guards.has(tile))
        icon = state.room.guards[guards.get(tile)!].kind === 'listener' ? '◉' : '▲';
      else if (tile === state.room.exit) icon = '▣';
      else if (!state.key && tile === state.room.key) icon = '◆';
      else if (!state.relic && tile === state.room.relic) icon = '✦';
      else if (tile === state.crate) icon = '■';
      else if (tile === state.room.gate && !gateOpen(state)) icon = '▥';
      else if (tile === state.room.plate) icon = '⊙';
      else if (tile === state.room.lever) icon = '↯';
      else if (tile === state.room.bell) icon = '♩';
      else if (tile === state.room.lift || tile === state.room.lift + LAYER) icon = '↥';
      return `<span class="tile ${marks.join(' ')}" aria-hidden="true">${icon}</span>`;
    };
    const highest = Math.max(
      ...state.room.open,
      state.at,
      state.crate,
      state.room.exit,
      state.room.key,
      state.room.relic,
      state.room.gate,
      state.room.plate,
      state.room.lever,
      state.room.bell,
      state.room.lift,
      ...state.guards.map((guard) => guard.at),
    );
    const floors = Math.max(1, Math.floor(highest / LAYER) + 1);
    this.element.innerHTML = `<p class="plan-label">ROOM PLAN · 3D VIEW UNAVAILABLE</p><div class="room-floors" role="img" aria-label="Room plan: gold circle is you; diamond is the key; square is the exit; red tiles are guard sightlines.">${Array.from({ length: floors }, (_, floor) => `<section class="room-floor ${Math.floor(state.at / LAYER) === floor ? 'current-floor' : ''}" data-floor="${floor}"><p>FLOOR ${floor + 1}</p><div class="room-plan">${Array.from({ length: LAYER }, (_, offset) => marker(floor * LAYER + offset)).join('')}</div></section>`).join('')}</div><p class="plan-key">● you · ◆ key · ▣ exit · ■ crate · ↥ lift · red tiles are sightlines</p>`;
  }

  resize() {}
  dispose() {
    this.element.replaceChildren();
  }
}
