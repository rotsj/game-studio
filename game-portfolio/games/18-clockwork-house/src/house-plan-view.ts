import {
  LAYER,
  exitUnlocked,
  gateOpen,
  visibleThreatTiles,
  type State,
} from './rules';

type Cell = { element: HTMLSpanElement; face: HTMLImageElement };
const asset = (id: string) => './atelier/' + id + '.svg';

export class HousePlanView {
  private hint = -1;
  private preview = -1;
  private dangerous = false;
  private crate = -1;
  private forecast = new Set<number>();
  private last?: State;
  private cells: Cell[] = [];
  private room = -1;
  private floor = 0;
  private occupied = new Set<number>();
  private shadows = new Set<number>();

  constructor(private element: HTMLElement) {}
  setOnboardingHint(tile: number) {
    if (this.hint === tile) return;
    this.cells[this.hint]?.element.classList.remove('hint-tile');
    this.hint = tile;
    this.cells[tile]?.element.classList.add('hint-tile');
  }
  setPreview(
    tile: number,
    danger = false,
    crate = -1,
    sight: Iterable<number> = [],
  ) {
    if (this.preview === tile && tile < 0) return;
    const forecast = new Set(sight);
    for (const n of this.forecast)
      if (!forecast.has(n)) this.cells[n]?.element.classList.remove('forecast');
    for (const n of forecast)
      if (!this.forecast.has(n))
        this.cells[n]?.element.classList.add('forecast');
    this.cells[this.crate]?.element.classList.remove('crate-target');
    this.cells[this.preview]?.element.classList.remove(
      'preview-safe',
      'preview-danger',
    );
    this.preview = tile;
    this.dangerous = danger;
    this.crate = crate;
    this.forecast = forecast;
    this.cells[crate]?.element.classList.add('crate-target');
    this.cells[tile]?.element.classList.add(
      danger ? 'preview-danger' : 'preview-safe',
    );
  }
  private build(s: State) {
    const upper = s.room.open.some((n) => n >= LAYER);
    this.occupied = new Set(s.room.open);
    this.shadows = new Set(s.room.shadows);
    this.room = s.room.id;
    this.element.innerHTML =
      '<div class="plan-heading"><span class="eyebrow">Measured drawing</span><strong>Floor plan</strong></div><div class="floor-select"></div><div class="room-floors"></div><div class="plan-legend"><span><img src="./atelier/courier.svg" alt="">Courier</span><span><img src="./atelier/key.svg" alt="">Key</span><span><i></i>Sight</span></div>';
    this.cells = [];
    const container = this.element.querySelector<HTMLElement>('.room-floors')!;
    for (let i = 0; i < (upper ? 2 : 1); i++) {
      const section = document.createElement('section');
      section.className = 'room-floor';
      section.dataset.floor = String(i);
      section.innerHTML = '<div class="room-plan" role="img"></div>';
      container.append(section);
      const grid = section.firstElementChild!;
      for (let j = 0; j < LAYER; j++) {
        const element = document.createElement('span');
        const face = document.createElement('img');
        face.alt = '';
        face.hidden = true;
        element.append(face);
        element.dataset.cell = String(i * LAYER + j);
        grid.append(element);
        this.cells.push({ element, face });
      }
    }
    const selector = this.element.querySelector<HTMLElement>('.floor-select')!;
    if (upper) {
      for (const [i, name] of ['Ground', 'Gallery'].entries()) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = name;
        btn.dataset.layer = String(i);
        btn.onclick = () => {
          this.floor = i;
          this.paint();
        };
        selector.append(btn);
      }
    } else selector.textContent = 'Ground floor';
  }
  update(s: State) {
    if (s.room.id !== this.room) this.build(s);
    if (
      !this.last ||
      s.room.id !== this.last.room.id ||
      Math.floor(s.at / LAYER) !== Math.floor(this.last.at / LAYER)
    )
      this.floor = Math.floor(s.at / LAYER);
    this.last = s;
    this.paint();
  }
  private paint() {
    const s = this.last;
    if (!s) return;
    const sight = visibleThreatTiles(s);
    const guards = new Map(s.guards.map((g, i) => [g.at, i]));
    const pieces = new Map<number, string>();
    for (const [n, k] of [
      [s.room.exit, 'door'],
      [s.room.plate, 'plate'],
      [s.room.lever, 'lever'],
      [s.room.bell, 'bell'],
    ] as const)
      if (n >= 0) pieces.set(n, k);
    if (s.room.lift >= 0) {
      pieces.set(s.room.lift, 'lift');
      pieces.set(s.room.lift + LAYER, 'lift');
    }
    for (const n of s.room.gears) pieces.set(n, 'gear');
    if (s.room.gate >= 0) pieces.set(s.room.gate, 'gate');
    if (!s.relic) pieces.set(s.room.relic, 'memory');
    if (!s.key) pieces.set(s.room.key, 'key');
    pieces.set(s.crate, 'crate');
    for (const [tile, index] of guards)
      pieces.set(tile, s.room.guards[index].kind);
    pieces.set(s.at, 'courier');
    for (const [n, { element, face }] of this.cells.entries()) {
      const classes = this.occupied.has(n) ? ['tile'] : ['wall'];
      if (this.shadows.has(n)) classes.push('shadow-cell');
      if (sight.has(n)) classes.push('sight');
      if (this.forecast.has(n)) classes.push('forecast');
      if (n === s.room.gate && gateOpen(s) && !guards.has(n) && n !== s.at)
        classes.push('gate-open');
      if (
        (n === s.room.lever && s.lever) ||
        (n === s.room.bell && s.bell > 0) ||
        (n === s.room.plate && (s.at === n || s.crate === n)) ||
        (n === s.room.exit && exitUnlocked(s))
      )
        classes.push('engaged');
      if (n === this.hint) classes.push('hint-tile');
      if (n === this.crate) classes.push('crate-target');
      if (n === this.preview)
        classes.push(this.dangerous ? 'preview-danger' : 'preview-safe');
      if (n === s.at) classes.push(s.lamp ? 'lamp-on' : 'lamp-off');
      const className = classes.join(' ');
      if (element.className !== className) element.className = className;
      const kind = pieces.get(n);
      if (kind !== face.dataset.kind) {
        face.hidden = !kind;
        if (kind) {
          face.src = asset(kind);
          face.dataset.kind = kind;
        } else {
          face.removeAttribute('src');
          delete face.dataset.kind;
        }
      }
      const guard = guards.get(n);
      const rotation =
        kind !== 'courier' && guard !== undefined
          ? s.guards[guard].facing * 90
          : 0;
      const transform = rotation ? 'rotate(' + rotation + 'deg)' : '';
      if (face.style.transform !== transform) face.style.transform = transform;
      const flags = [
        kind,
        this.shadows.has(n) ? 'shadow' : '',
        sight.has(n) ? 'watched' : '',
      ].filter(Boolean);
      const title = flags.length
        ? flags.join(', ')
        : this.occupied.has(n)
          ? 'Floor'
          : 'Wall';
      if (element.title !== title) element.title = title;
    }
    this.element
      .querySelectorAll<HTMLElement>('[data-floor]')
      .forEach((section) => {
        section.hidden = Number(section.dataset.floor) !== this.floor;
      });
    this.element
      .querySelectorAll<HTMLElement>('[data-layer]')
      .forEach((btn) =>
        btn.setAttribute(
          'aria-pressed',
          String(Number(btn.dataset.layer) === this.floor),
        ),
      );
    const row = Math.floor((s.at % LAYER) / 7) + 1,
      column = (s.at % 7) + 1;
    this.element
      .querySelectorAll('[role=img]')
      .forEach((grid) =>
        grid.setAttribute(
          'aria-label',
          'Floor plan. Courier at column ' +
            column +
            ', row ' +
            row +
            '. Lamp ' +
            (s.lamp ? 'open' : 'closed') +
            '. ' +
            sight.size +
            ' watched cells.',
        ),
      );
    this.element.dataset.beat = String(s.turn);
    this.element.dataset.courier = String(s.at);
    this.element.dataset.guards = s.guards
      .map((g) => g.at + '/' + g.facing)
      .join(',');
  }
  dispose() {
    this.element.replaceChildren();
  }
}
