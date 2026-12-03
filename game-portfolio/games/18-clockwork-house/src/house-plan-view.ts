import { LAYER, gateOpen, sightlineTiles, type State } from './rules';

/**
 * A readable, zero-WebGL room view using the Brass Horology & Verdigris Velvet
 * 5-color LUT. Mirrors the current rules state and live preview/onboarding cues.
 */
export class HousePlanView {
  private hintTile = -1;
  private previewTile = -1;
  private previewDanger = false;
  private lastState?: State;

  constructor(private element: HTMLElement) {}

  setOnboardingHint(tile: number) {
    this.hintTile = tile;
    if (this.lastState) this.update(this.lastState);
  }

  setPreview(tile: number, dangerous = false) {
    this.previewTile = tile;
    this.previewDanger = dangerous;
    if (this.lastState) this.update(this.lastState);
  }

  update(state: State) {
    this.lastState = state;
    const seen = new Set(state.room.open);
    const guards = new Map(state.guards.map((guard, index) => [guard.at, index]));
    const sightlines = sightlineTiles(state);

    const marker = (tile: number) => {
      if (!seen.has(tile)) return '<span class="wall" aria-hidden="true"></span>';
      const marks: string[] = [];
      if (sightlines.has(tile)) marks.push('sight');
      if (tile === this.hintTile) marks.push('hint-tile');
      if (tile === this.previewTile) marks.push(this.previewDanger ? 'preview-danger' : 'preview-safe');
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
    this.element.innerHTML = `<p class="plan-label">HOROLOGY PLAN</p><div class="room-floors" role="img" aria-label="Room plan: brass circle is you; diamond is the key; square is the exit; ruby tiles are guard sightlines.">${Array.from(
      { length: floors },
      (_, floor) =>
        `<section class="room-floor ${Math.floor(state.at / LAYER) === floor ? 'current-floor' : ''}" data-floor="${floor}"><p>LEVEL ${floor + 1}</p><div class="room-plan">${Array.from({ length: LAYER }, (_, offset) => marker(floor * LAYER + offset)).join('')}</div></section>`,
    ).join('')}</div>`;
  }

  resize() {}
  dispose() {
    this.element.replaceChildren();
  }
}
