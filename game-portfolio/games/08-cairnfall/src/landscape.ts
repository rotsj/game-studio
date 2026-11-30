import type { CairnPhysics } from './rules';
export function landscape(
  c: HTMLCanvasElement,
  sim: CairnPhysics,
  aim: number,
  rotation: number,
  _reduced: boolean,
) {
  const dpr = Math.min(devicePixelRatio, 2),
    w = Math.round(c.clientWidth * dpr),
    h = Math.round(((c.clientWidth * 520) / 420) * dpr);
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const x = c.getContext('2d')!;
  x.setTransform(c.width / 420, 0, 0, c.height / 520, 0, 0);
  x.fillStyle = '#edf3f6';
  x.fillRect(0, 0, 420, 520);
  x.strokeStyle = '#d5dfe6';
  x.lineWidth = 1;
  for (let n = 0; n < 520; n += 26) {
    x.beginPath();
    x.moveTo(0, n);
    x.lineTo(420, n);
    x.stroke();
  }
  for (let n = 0; n < 420; n += 26) {
    x.beginPath();
    x.moveTo(n, 0);
    x.lineTo(n, 520);
    x.stroke();
  }
  x.fillStyle = '#d1dce3';
  x.fillRect(0, 449, 420, 71);
  x.fillStyle = '#253747';
  x.font = 'bold 10px monospace';
  x.fillText('SETTLE TIME  2.0 s', 18, 495);
  x.fillText('GRAVITY  ACTIVE', 280, 495);
  x.save();
  x.setLineDash([7, 6]);
  x.strokeStyle = '#10acd3';
  x.lineWidth = 2;
  if (sim.state.objective === 'span') {
    x.strokeRect(174, 375, 72, 73);
    x.fillStyle = '#15b9df22';
    x.fillRect(174, 375, 72, 73);
  }
  if (sim.state.objective === 'shelter') {
    x.strokeRect(192, 395, 36, 37);
    x.fillStyle = '#15b9df33';
    x.fillRect(192, 395, 36, 37);
  }
  if (sim.state.objective === 'offset') {
    const at = sim.state.trial % 2 ? 190 : 230;
    x.strokeStyle = '#f77522';
    x.beginPath();
    x.moveTo(at, 130);
    x.lineTo(at, 440);
    x.stroke();
    x.fillStyle = '#f7752222';
    x.fillRect(sim.state.trial % 2 ? 0 : at, 130, sim.state.trial % 2 ? at : 420 - at, 310);
  }
  x.restore();
  for (const b of sim.engine.world.bodies) {
    x.beginPath();
    b.vertices.forEach((v, i) => (i ? x.lineTo(v.x, v.y) : x.moveTo(v.x, v.y)));
    x.closePath();
    x.fillStyle = b.isStatic
      ? '#263946'
      : b.plugin.dims.shape === 'wedge'
        ? '#f27b2b'
        : b.plugin.dims.shape === 'pillar'
          ? '#647d91'
          : b.plugin.dims.shape === 'keystone'
            ? '#25b6d5'
            : '#a9bac8';
    x.fill();
    x.strokeStyle = '#213341';
    x.lineWidth = 2;
    x.stroke();
    if (!b.isStatic) {
      x.save();
      x.translate(b.position.x, b.position.y);
      x.rotate(b.angle);
      const d = b.plugin.dims;
      x.strokeStyle = '#ffffff99';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(-d.w * 0.3, 0);
      x.lineTo(d.w * 0.3, 0);
      x.stroke();
      x.restore();
    }
  }
  if (!sim.state.ended && sim.state.stones > 0) {
    const ghost = sim.preview(aim, 72, rotation);
    x.beginPath();
    ghost.vertices.forEach((v, i) => (i ? x.lineTo(v.x, v.y) : x.moveTo(v.x, v.y)));
    x.closePath();
    x.fillStyle = '#f67b24';
    x.fill();
    x.strokeStyle = '#253747';
    x.lineWidth = 2;
    x.stroke();
    x.strokeStyle = '#0da7d0';
    x.setLineDash([5, 6]);
    x.beginPath();
    x.moveTo(aim, 112);
    x.lineTo(aim, 420);
    x.stroke();
    x.setLineDash([]);
    x.fillStyle = '#253747';
    x.font = 'bold 10px monospace';
    x.textAlign = 'center';
    x.fillText(
      ghost.plugin.dims.shape.toUpperCase() +
        '  /  ' +
        Math.round((rotation * 180) / Math.PI) +
        '°',
      aim,
      24,
    );
    x.textAlign = 'left';
  }
}
