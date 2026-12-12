export type Pull = { x: number; y: number; endX: number; endY: number };
type Point = { x: number; y: number };
/** Pointer capture is tied to the original finger, including beyond the course. */
export function bindPull(
  canvas: HTMLCanvasElement,
  origin: () => Point | undefined,
  change: (pull?: Pull) => void,
  start: () => void,
  shoot: (angle: number, power: number) => void,
) {
  let held: { id: number; start: Point } | undefined;
  const point = (event: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - r.left) * 320) / r.width,
      y: ((event.clientY - r.top) * 430) / r.height,
    };
  };
  canvas.onpointerdown = (e) => {
    const ball = origin(),
      p = point(e);
    if (held || !ball || Math.hypot(ball.x - p.x, ball.y - p.y) > 40) return;
    e.preventDefault();
    held = { id: e.pointerId, start: p };
    canvas.setPointerCapture(e.pointerId);
    start();
    change({ ...p, endX: p.x, endY: p.y });
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== held?.id) return;
    const p = point(e);
    change({ ...held.start, endX: p.x, endY: p.y });
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (e.pointerId === held?.id) {
      held = undefined;
      change();
    }
  };
  canvas.onpointerup = (e) => {
    if (e.pointerId !== held?.id) return;
    const p = point(e),
      dx = held.start.x - p.x,
      dy = p.y - held.start.y;
    held = undefined;
    change();
    const distance = Math.hypot(dx, dy);
    if (distance >= 8) shoot(Math.atan2(dx, dy), Math.min(1, distance / 130));
  };
}
