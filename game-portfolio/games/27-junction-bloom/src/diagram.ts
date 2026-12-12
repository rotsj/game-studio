import { apply, type Action, type Board, type Edge, type Node, type Stage } from './rules';

type Point = { x: number; y: number };
export const nextEdge = (s: Stage, b: Board) =>
  s.edges.find(
    (e) => e.from === b.node && (e.lever === undefined || b.levers[e.lever] === e.value),
  );
export const stopName = (s: Stage, id: string) => {
  const n = s.nodes.find((n) => n.id === id)!;
  return n.kind === 'cream' ? 'Ivory' : n.label[0] + n.label.slice(1).toLowerCase();
};
const point = (n: Node): Point => ({ x: 21 + n.x * 1.12, y: 30 + n.y * 1.24 });
function coordinates(s: Stage, e: Edge) {
  const a = point(s.nodes.find((n) => n.id === e.from)!),
    z = point(s.nodes.find((n) => n.id === e.to)!);
  const sign = z.x > a.x ? 1 : -1;
  if (e.from === 'depot') return [a, { x: a.x, y: 32 }, { x: z.x - sign * 24, y: 32 }, z];
  if (e.from === 'stamp')
    return [a, { x: a.x, y: z.y + 24 }, { x: z.x - sign * 27, y: z.y + 24 }, z];
  if (e.from.startsWith('view') && e.to === 'j1')
    return [a, { x: a.x, y: z.y + 32 }, { x: z.x - sign * 38, y: z.y + 32 }, z];
  if (e.from === 'bridge') return [a, { x: a.x + sign * 18, y: z.y }, z];
  return [a, z];
}
const dPath = (p: Point[]) => 'M' + p.map((p) => p.x + ' ' + p.y).join('L');
const namespace = 'http://www.w3.org/2000/svg';
const shapes: Record<string, string> = {
  seed: '<path d="M-1 8V0Q-9 0 -9 -7Q-2 -8 0 -2Q2 -9 9 -9Q11 -1 1 1"/>',
  red: '<path d="M-5 8V-9L8 -6 -5 -1" fill="currentColor"/>',
  cream: '<path d="M-5 8V-9L8 -6 -5 -1"/>',
  bell: '<path d="M-8 4Q-5 2 -5 -2Q-5 -7 0 -7Q5 -7 5 -2Q5 2 8 4ZM-2 7h4"/>',
  depot: '<path d="M-8 7V-3L0 -8 8 -3V7ZM-4 7V0H4V7"/>',
  crossing: '<path d="M-7 -7L7 7M7 -7L-7 7M-8 -3l5 -5M3 8l5 -5"/>',
  bridge: '<path d="M-9 6v-9m18 9v-9M-9 1h18M-9 -3l7 4m4 0 7 -4"/>',
  raised: '<path d="M-9 6v-8m18 8v-8M-9 2l6 -8m6 0 6 8"/>',
  stamp: '<path d="M-7 6h14v-3L3 1v-4q4 -6 -3 -6q-7 0 -3 6v4l-4 2ZM-8 9H8"/>',
  goal: '<path d="M0 8V1Q-12 1 -6 -6Q-2 -7 0 -2Q-3 -12 3 -10Q7 -8 4 -3Q11 -8 11 -2Q9 3 3 2ZM-1 6Q-8 6 -8 2"/>',
  start: '<path d="M-6 8V-7Q0 -11 6 -6V5H-6ZM-3 -4h6v4h-6m-5 7h16"/>',
  track: '<path d="M-7 4l5 -8 4 5 2 -3 4 6Z"/>',
};
const cab =
  '<path d="M-12 12V-7Q-12 -19 0 -19Q12 -19 12 -7V12L8 16H-8Z" fill="#121212" stroke="#fafaf7" stroke-width="2"/><path d="M-8 -8Q-8 -13 0 -13Q8 -13 8 -8V-2H-8Z" fill="#fafaf7"/><path d="M-9 3h18M-7 10h4m6 0h4M-8 19h16" stroke="#fafaf7" stroke-width="2"/>';
export const wagon =
  '<rect x="-10" y="-6" width="20" height="11" rx="1" fill="currentColor"/><path d="m-7 -4 14 7m0 -7 -14 7" stroke="#fafaf7" stroke-width="1.7"/><circle cx="-6" cy="7" r="2" fill="currentColor"/><circle cx="6" cy="7" r="2" fill="currentColor"/>';
const defs = Object.entries(shapes)
  .map(
    ([key, shape]) =>
      '<g id="mark-' +
      key +
      '" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">' +
      shape +
      '</g>',
  )
  .join('');
const abbreviations: Record<string, string> = {
  seed: 'Seed',
  depot: 'Depot',
  cream: 'Ivory',
  cross: 'Cross',
  bridge: 'Span',
  loop: 'Rtn',
  express: 'Exp',
  stamp: 'Stamp',
  view0: 'V1',
  view1: 'V2',
};
const visibleLabel = (n: Node) =>
  n.kind === 'junction'
    ? ''
    : n.id.startsWith('view')
      ? 'View ' + (Number(n.id.slice(4)) + 1)
      : n.id === 'cream'
        ? 'Ivory'
        : n.label[0] + n.label.slice(1).toLowerCase();
function labelX(n: Node) {
  return n.id.startsWith('view') ? (n.x < 160 ? 27 : -27) : 0;
}
function labelY(n: Node) {
  if (n.id.startsWith('view')) return 4;
  return n.id === 'depot' || n.id === 'bridge' || n.id === 'j3'
    ? 25
    : n.id === 'stamp'
      ? 27
      : n.kind === 'track' && n.id !== 'loop'
        ? 20
        : 25;
}
function arrow(s: Stage, p: Point[]) {
  const labels = s.nodes.map((n) => ({
    pos: point(n),
    word: visibleLabel(n),
    dx: labelX(n),
    dy: labelY(n),
  }));
  const runs = p
    .slice(1)
    .map((z, i) => ({ a: p[i], z, len: Math.hypot(z.x - p[i].x, z.y - p[i].y) }))
    .sort((a, b) => b.len - a.len);
  for (const { a, z, len } of runs)
    for (const t of [0.55, 0.42, 0.7, 0.3, 0.82, 0.19]) {
      if (len * Math.min(t, 1 - t) < 11) continue;
      const x = a.x + (z.x - a.x) * t,
        y = a.y + (z.y - a.y) * t;
      if (
        labels.some(
          ({ pos, word, dx, dy }) =>
            Math.hypot(x - pos.x, y - pos.y) < 19 ||
            (word &&
              Math.abs(x - pos.x - dx) < word.length * 3.55 + 7 &&
              y >= pos.y + dy - 13 &&
              y <= pos.y + dy + 6),
        )
      )
        continue;
      return (
        '<path class="direction" transform="translate(' +
        x +
        ' ' +
        y +
        ') rotate(' +
        (Math.atan2(z.y - a.y, z.x - a.x) * 180) / Math.PI +
        ')" d="m-3 -3.3 4 3.3 -4 3.3"/>'
      );
    }
  return '';
}
export function forecast(s: Stage, b: Board, a: Action) {
  const r = apply(s, b, a);
  if (r.loss) return r.message.split('. ')[0].replace('Last light: ', '') + '.';
  if (a.kind === 'wait') return 'Hold here · 1 beat · chain resets';
  const edge = nextEdge(s, a.kind === 'toggle' ? r.board : b)!;
  if (a.kind === 'toggle') return stopName(s, edge.to) + ' line · free switch';
  return (
    stopName(s, edge.to) +
    ' · +' +
    (r.board.score - (b.score ?? 0)) +
    ' points · ' +
    (s.traffic[r.board.moves % s.traffic.length] ? 'freight at crossing' : 'crossing clear')
  );
}
type EdgeView = { edge: Edge; group: SVGGElement; length: number; rail: SVGPathElement };
export class RailDiagram {
  private edges: EdgeView[] = [];
  private nodes = new Map<string, SVGGElement>();
  private readonly traveler: SVGGElement;
  private readonly svg: SVGSVGElement;
  private previous = '';
  private lastBoard?: Board;
  private lastPhase = -1;
  private frame = 0;
  constructor(
    readonly mount: HTMLElement,
    readonly service: Stage,
  ) {
    this.svg = document.createElementNS(namespace, 'svg');
    this.svg.setAttribute('class', 'graph');
    this.svg.setAttribute('viewBox', '0 0 400 450');
    this.svg.setAttribute('role', 'img');
    this.svg.innerHTML =
      '<defs>' +
      defs +
      '</defs><g class="tracks"></g><g class="stops-layer"></g><g class="preview-layer"></g><g class="freight-marker">' +
      wagon +
      '</g><g class="passenger">' +
      cab +
      '<path class="cargo-tag" d="M-7 19h14v6h-14Z" fill="#0066cc" stroke="#121212"/></g>';
    this.traveler = this.svg.querySelector('.passenger')!;
    const routes = this.svg.querySelector('.tracks')!;
    for (const e of service.edges) {
      const p = coordinates(service, e),
        d = dPath(p),
        group = document.createElementNS(namespace, 'g');
      group.dataset.edge = e.from + '-' + e.to;
      group.innerHTML =
        '<path class="rail-bed" d="' +
        d +
        '"/><path class="rail-ink" d="' +
        d +
        '"/><path class="projected" d="' +
        d +
        '"/>' +
        arrow(service, p);
      routes.append(group);
      const rail = group.querySelector<SVGPathElement>('.rail-ink')!;
      this.edges.push({ edge: e, group, rail, length: rail.getTotalLength() });
    }
    for (const n of service.nodes) {
      const g = document.createElementNS(namespace, 'g'),
        p = point(n),
        txt = visibleLabel(n);
      g.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')');
      g.dataset.stop = n.id;
      g.innerHTML =
        '<title>' +
        stopName(service, n.id) +
        '</title><circle class="required-ring" r="15"/><circle class="sign-face" r="' +
        (n.kind === 'track' ? 7 : 11) +
        '"/>' +
        (n.kind === 'junction'
          ? '<text class="point-letter" y="4">' +
            n.label +
            '</text><path class="blade" d="M0 -14l5 -6" stroke-width="3"/>'
          : '<use href="#mark-' +
            n.kind +
            '" ' +
            (n.kind === 'track' ? 'transform="scale(.65)"' : '') +
            '/>') +
        '<path class="visit-punch" d="m7 -12 3 3 6 -7"/>' +
        (txt
          ? '<text class="stop-name" x="' +
            labelX(n) +
            '" y="' +
            labelY(n) +
            '"><tspan class="long-name">' +
            txt +
            '</tspan><tspan class="short-name">' +
            (abbreviations[n.id] ?? txt) +
            '</tspan></text>'
          : '') +
        '<text class="detour" y="-17">+30</text>';
      this.svg.querySelector('.stops-layer')!.append(g);
      this.nodes.set(n.id, g);
    }
    const previewLayer = this.svg.querySelector('.preview-layer')!;
    previewLayer.innerHTML =
      '<circle class="preview-ring" r="18"/><g class="preview-hand" transform="translate(14 1)"><path d="M0 15V2q2 -5 5 0v6l3 -2 6 4 -1 10H4l-8 -7q-2 -4 4 2Z"/></g><g class="preview-cab" transform="scale(.77)">' +
      cab +
      '</g><g class="forecast-tag"><rect x="-35" y="-11" width="70" height="16" rx="2"/><text/></g>';
    mount.replaceChildren(this.svg);
    const target = document.createElement('button');
    target.className = 'station-target';
    target.dataset.a = 'dispatch';
    mount.append(target);
  }
  update(b: Board, preview: Action | undefined, first: boolean, paused: boolean, reduced: boolean) {
    const s = this.service,
      e = nextEdge(s, b),
      here = point(s.nodes.find((n) => n.id === b.node)!);
    const projection = preview ? apply(s, b, preview) : undefined;
    const chosen = preview?.kind === 'toggle' ? nextEdge(s, projection!.board) : e;
    const terminal = b.won || !!b.failure;
    const moved = this.lastBoard?.node !== b.node || this.lastBoard?.moves !== b.moves;
    const changed = this.lastBoard !== b;
    this.lastBoard = b;
    if (moved)
      this.svg.setAttribute(
        'aria-label',
        'Directed rail network. Train at ' + stopName(s, b.node) + '.',
      );
    for (const { edge, group } of this.edges) {
      if (!moved && edge.from !== b.node) continue;
      if (changed)
        group.classList.toggle(
          'set',
          edge.lever === undefined || b.levers[edge.lever] === edge.value,
        );
      if (moved)
        group.classList.toggle(
          'taken',
          b.history.some((node, i) => node === edge.to && b.history[i - 1] === edge.from),
        );
      if (changed) group.classList.toggle('outgoing', !terminal && edge === e);
      group.classList.toggle(
        'show-preview',
        !!preview && preview.kind !== 'wait' && edge === chosen,
      );
      group.classList.toggle('danger', edge === chosen && !!projection?.loss);
    }
    if (changed)
      for (const n of s.nodes) {
        if (!moved && n.id !== b.node) continue;
        const g = this.nodes.get(n.id)!;
        if (moved)
          g.setAttribute(
            'class',
            [
              'sign',
              n.kind,
              s.required.includes(n.kind) ? 'required' : '',
              b.history.includes(n.id) ? 'visited' : '',
              s.bonusStops.includes(n.kind) && !b.bonusStops?.includes(n.id) ? 'optional' : '',
              b.node === n.id ? 'occupied' : '',
              n.id === 'bridge' && s.bridgeRequired && (!b.bell || b.moves > b.bellUntil)
                ? 'closed'
                : '',
            ].join(' '),
          );
        if (n.kind === 'bridge')
          g.querySelector('use')!.setAttribute(
            'href',
            g.classList.contains('closed') ? '#mark-raised' : '#mark-bridge',
          );
        if (n.kind === 'junction') {
          const to = nextEdge(s, { ...b, node: n.id })!.to,
            pos = point(s.nodes.find((x) => x.id === to)!);
          g.querySelector('.blade')!.setAttribute(
            'style',
            'transform:rotate(' + (pos.x > point(n).x ? 66 : -110) + 'deg)',
          );
        }
      }
    if (moved) {
      const freight = this.svg.querySelector<SVGGElement>('.freight-marker')!,
        cross = point(s.nodes.find((n) => n.id === 'cross')!);
      const busy = !!s.traffic[b.moves % s.traffic.length];
      freight.setAttribute(
        'transform',
        'translate(' + (cross.x + (cross.x > 200 ? 26 : -26)) + ' ' + (cross.y - 10) + ')',
      );
      freight.classList.toggle('busy', busy);
      freight.setAttribute('visibility', s.traffic.some(Boolean) ? 'visible' : 'hidden');
      if (b.moves !== this.lastPhase) {
        freight.classList.remove('advancing');
        if (!reduced && busy) requestAnimationFrame(() => freight.classList.add('advancing'));
        this.lastPhase = b.moves;
      }
    }
    const marker = this.svg.querySelector('.preview-layer')!;
    const target = this.mount.querySelector<HTMLButtonElement>('.station-target')!;
    if (e && !terminal) {
      const t = point(s.nodes.find((n) => n.id === e.to)!);
      target.hidden = paused;
      if (changed) {
        target.style.left = t.x / 4 + '%';
        target.style.top = t.y / 4.5 + '%';
        target.setAttribute('aria-label', 'Step to ' + stopName(s, e.to));
      }
    } else target.hidden = true;
    const id = preview?.kind === 'wait' ? b.node : chosen?.to;
    const projecting = !!(id && !terminal && (first || preview));
    marker.setAttribute('visibility', projecting || b.failure ? 'visible' : 'hidden');
    const hand = marker.querySelector('.preview-hand')!,
      ghost = marker.querySelector('.preview-cab')!,
      ring = marker.querySelector('.preview-ring')!;
    const cabVisible = projecting && preview?.kind === 'dispatch';
    hand.classList.toggle('ghost-hand', projecting && first);
    hand.setAttribute('display', projecting && first ? 'inline' : 'none');
    ghost.classList.toggle('ghost-train', cabVisible);
    ghost.setAttribute('display', cabVisible ? 'inline' : 'none');
    ring.classList.toggle('target-pulse', projecting);
    ring.setAttribute('display', projecting ? 'inline' : 'none');
    if (projecting || b.failure) {
      const p = projecting ? point(s.nodes.find((n) => n.id === id)!) : here;
      const note = b.failure
        ? '! Service held'
        : first
          ? 'Tap to step'
          : projection?.loss
            ? '! Signal held'
            : preview?.kind === 'wait'
              ? 'Hold · 1'
              : preview?.kind === 'toggle'
                ? 'New exit'
                : '+' + (e?.cost ?? 1) + ' beat' + ((e?.cost ?? 1) > 1 ? 's' : '');
      marker.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')');
      const tag = marker.querySelector('.forecast-tag')!;
      tag.classList.toggle('risk', !!b.failure || !!projection?.loss);
      tag.setAttribute(
        'transform',
        'translate(' + (Math.max(45, Math.min(355, p.x)) - p.x) + ' -25)',
      );
      const text = tag.querySelector('text')!;
      if (text.textContent !== note) text.textContent = note;
    }
    if (moved)
      this.traveler
        .querySelector('.cargo-tag')!
        .setAttribute('visibility', b.cargo ? 'visible' : 'hidden');
    if (this.previous !== b.node || paused || reduced) {
      cancelAnimationFrame(this.frame);
      const route = this.edges.find((v) => v.edge.from === this.previous && v.edge.to === b.node);
      const place = (p: Point) =>
        this.traveler.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')');
      if (route && !reduced && !paused) {
        const start = performance.now();
        const draw = (now: number) => {
          const t = Math.min(1, (now - start) / 120);
          place(t === 1 ? here : route.rail.getPointAtLength(route.length * (1 - (1 - t) ** 2)));
          if (t < 1) this.frame = requestAnimationFrame(draw);
        };
        draw(start);
      } else place(here);
      this.previous = b.node;
    }
  }
  dispose() {
    cancelAnimationFrame(this.frame);
  }
}
