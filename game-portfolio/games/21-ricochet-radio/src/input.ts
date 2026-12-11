import type { Table } from './rules';

export type Aim = { dx: number; dy: number };
type Controls = {
  flip: (left: boolean) => void;
  launch: () => void;
  preview: (aim: Aim | null) => void;
  touch: () => void;
  active: () => boolean;
};

export function attachControls(root: HTMLElement, table: Table, controls: Controls) {
  const canvas = root.querySelector<HTMLCanvasElement>('#table')!;
  let aim: { id: number; x: number; y: number; previous: { x: number; y: number } } | undefined;
  function cancel() {
    if (!aim) return;
    table.aimLaunch(aim.previous.x * 10, aim.previous.y * 12);
    aim = undefined;
    controls.preview(null);
  }
  function position(e: PointerEvent) {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) * 360) / box.width,
      y: ((e.clientY - box.top) * 570) / box.height,
    };
  }
  canvas.onpointerdown = (e) => {
    if (!controls.active() || e.button !== 0) return;
    e.preventDefault();
    controls.touch();
    const { x, y } = position(e);
    if (x < 110 || x > 250) {
      controls.flip(x < 110);
      return;
    }
    if (aim) return;
    canvas.setPointerCapture(e.pointerId);
    aim = { id: e.pointerId, x, y, previous: table.snapshot().launch };
    table.aimLaunch(0, -120);
    controls.preview({ dx: 0, dy: -120 });
  };
  canvas.onpointermove = (e) => {
    if (!aim || e.pointerId !== aim.id || !controls.active()) return;
    const p = position(e),
      dx = p.x - aim.x,
      dy = p.y - aim.y;
    table.aimLaunch(dx, dy);
    controls.preview({ dx, dy });
  };
  canvas.onpointerup = (e) => {
    if (!aim || e.pointerId !== aim.id || !controls.active()) return;
    const p = position(e);
    table.aimLaunch(p.x - aim.x, p.y - aim.y);
    aim = undefined;
    controls.preview(null);
    controls.launch();
  };
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (e.pointerId === aim?.id) cancel();
  };
  for (const side of ['left', 'right']) {
    const b = root.querySelector<HTMLButtonElement>('[data-action="flip-' + side + '"]')!;
    const press = () => {
      if (controls.active()) {
        controls.touch();
        controls.flip(side === 'left');
      }
    };
    b.onpointerdown = (e) => {
      if (e.button !== 0 || !controls.active()) return;
      e.preventDefault();
      b.focus({ preventScroll: true });
      b.setPointerCapture(e.pointerId);
      press();
    };
    b.onclick = (e) => {
      if (e.detail === 0) press();
    };
  }
  return cancel;
}
