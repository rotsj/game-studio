import type { CairnPhysics } from './rules';

export type VisualPopup = {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
};

export type VisualParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
};

export type VisualState = {
  touched: boolean;
  pressing: boolean;
  time: number;
  popups: VisualPopup[];
  particles: VisualParticle[];
};

const LUT = {
  bg: '#f4f5f6',
  surface: '#e4e7ea',
  ink: '#1b2128',
  accent: '#2d6a4f',
  alert: '#e05226',
} as const;

export function landscape(
  c: HTMLCanvasElement,
  sim: CairnPhysics,
  aim: number,
  rotation: number,
  reduced: boolean,
  vis: VisualState = { touched: true, pressing: false, time: 0, popups: [], particles: [] },
) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const cw = c.clientWidth || 420;
  const ch = c.clientHeight || 520;
  const w = Math.round(cw * dpr);
  const h = Math.round(ch * dpr);
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }

  const x = c.getContext('2d')!;
  const scale = c.width / 420;
  const logicalH = c.height / scale;
  const yOff = Math.max(0, (logicalH - 520) * 0.58);
  x.setTransform(scale, 0, 0, scale, 0, 0);

  // 1. Quarry Chalk Background & Full-Height Swiss Technical Grid
  x.fillStyle = LUT.bg;
  x.fillRect(0, 0, 420, logicalH);

  x.strokeStyle = LUT.surface;
  x.lineWidth = 1;
  for (let n = 0; n < logicalH; n += 26) {
    x.beginPath();
    x.moveTo(0, n);
    x.lineTo(420, n);
    x.stroke();
  }
  for (let n = 0; n < 420; n += 26) {
    x.beginPath();
    x.moveTo(n, 0);
    x.lineTo(n, logicalH);
    x.stroke();
  }

  // Translate into the 420x520 physics stage
  x.save();
  x.translate(0, yOff);

  // Right-edge elevation ruler ticks
  x.strokeStyle = 'rgba(27, 33, 40, 0.3)';
  x.fillStyle = 'rgba(27, 33, 40, 0.55)';
  x.font = '600 8px ui-monospace, monospace';
  x.textAlign = 'right';
  for (let yTick = 432, m = 0; yTick >= 90; yTick -= 52, m++) {
    x.beginPath();
    x.moveTo(408, yTick);
    x.lineTo(420, yTick);
    x.stroke();
    if (m > 0) x.fillText(`${m}M`, 405, yTick + 3);
  }
  x.textAlign = 'left';

  // 2. Ground Datum Band (extends to bottom of canvas)
  x.fillStyle = LUT.surface;
  x.fillRect(0, 448, 420, logicalH - yOff - 448);
  x.strokeStyle = LUT.ink;
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(0, 448);
  x.lineTo(420, 448);
  x.stroke();

  x.fillStyle = LUT.ink;
  x.font = '700 9px ui-monospace, monospace';
  x.fillText(`SETTLE 2.0S · PLINTH ${sim.state.plinth}MM`, 14, 472);

  // 3. Wind Vector Chevrons (when gust !== 0)
  if (sim.state.gust !== 0) {
    const dir = sim.state.gust > 0 ? 1 : -1;
    const speed = Math.abs(sim.state.gust);
    const drift = reduced ? 0 : ((vis.time * 0.04 * speed * dir) % 84 + 84) % 84;
    x.save();
    x.strokeStyle = 'rgba(224, 82, 38, 0.45)';
    x.lineWidth = 1.5;
    for (let row = 0; row < 2; row++) {
      const cy = 128 + row * 72;
      for (let col = -1; col < 6; col++) {
        const cx = col * 84 + drift;
        x.beginPath();
        x.moveTo(cx - 5 * dir, cy - 4);
        x.lineTo(cx + 3 * dir, cy);
        x.lineTo(cx - 5 * dir, cy + 4);
        x.stroke();
      }
    }
    x.restore();
  }

  // 4. Diegetic Objective Zones (Strict 5-Color LUT)
  const pulse = reduced ? 0.8 : 0.45 + 0.35 * Math.sin(vis.time * 0.005);
  x.save();
  x.setLineDash([6, 5]);
  x.lineWidth = 1.5;
  if (sim.state.objective === 'span') {
    x.strokeStyle = LUT.accent;
    x.strokeRect(174, 375, 72, 73);
    x.fillStyle = 'rgba(45, 106, 79, 0.12)';
    x.fillRect(174, 375, 72, 73);
  } else if (sim.state.objective === 'shelter') {
    x.strokeStyle = LUT.accent;
    x.strokeRect(192, 395, 36, 37);
    x.fillStyle = 'rgba(45, 106, 79, 0.16)';
    x.fillRect(192, 395, 36, 37);
  } else if (sim.state.objective === 'offset') {
    const at = sim.state.trial % 2 ? 190 : 230;
    x.strokeStyle = LUT.alert;
    x.beginPath();
    x.moveTo(at, 110);
    x.lineTo(at, 440);
    x.stroke();
    x.fillStyle = 'rgba(224, 82, 38, 0.1)';
    x.fillRect(sim.state.trial % 2 ? 0 : at, 110, sim.state.trial % 2 ? at : 420 - at, 330);
  } else if (!vis.touched) {
    // Frame-1 pulsing target bracket on plinth center
    x.setLineDash([]);
    x.strokeStyle = `rgba(45, 106, 79, ${pulse.toFixed(2)})`;
    x.lineWidth = 2;
    x.strokeRect(150, 412, 120, 20);
    x.fillStyle = 'rgba(45, 106, 79, 0.08)';
    x.fillRect(150, 412, 120, 20);
  }
  x.restore();

  // 5. Physics Bodies (Plinth + Stones)
  for (const b of sim.engine.world.bodies) {
    x.beginPath();
    b.vertices.forEach((v, i) => (i ? x.lineTo(v.x, v.y) : x.moveTo(v.x, v.y)));
    x.closePath();

    if (b.isStatic) {
      x.fillStyle = LUT.ink;
      x.fill();
      x.strokeStyle = LUT.ink;
      x.lineWidth = 1;
      x.stroke();
    } else {
      const shape = b.plugin.dims.shape;
      x.fillStyle =
        shape === 'wedge'
          ? LUT.alert
          : shape === 'pillar'
            ? LUT.ink
            : shape === 'keystone'
              ? LUT.accent
              : LUT.surface;
      x.fill();
      x.strokeStyle = LUT.ink;
      x.lineWidth = 1.5;
      x.stroke();

      // Internal architectural axis mark
      x.save();
      x.translate(b.position.x, b.position.y);
      x.rotate(b.angle);
      const d = b.plugin.dims;
      x.strokeStyle = shape === 'slab' ? 'rgba(27, 33, 40, 0.35)' : 'rgba(244, 245, 246, 0.55)';
      x.lineWidth = 1.5;
      x.beginPath();
      if (shape === 'pillar') {
        x.moveTo(0, -d.h * 0.28);
        x.lineTo(0, d.h * 0.28);
      } else {
        x.moveTo(-d.w * 0.28, 0);
        x.lineTo(d.w * 0.28, 0);
      }
      x.stroke();
      x.restore();

      // Settle progress indicator (0..120 frames = 2.0s)
      const rest = sim.rests.get(b.id) ?? 0;
      if (rest > 0 && rest < 120) {
        const pct = rest / 120;
        const bw = 28;
        const bx = b.position.x - bw / 2;
        const by = b.bounds.min.y - 8;
        x.fillStyle = LUT.bg;
        x.fillRect(bx, by, bw, 4);
        x.strokeStyle = LUT.ink;
        x.lineWidth = 1;
        x.strokeRect(bx, by, bw, 4);
        x.fillStyle = LUT.accent;
        x.fillRect(bx + 1, by + 1, Math.max(1, (bw - 2) * pct), 2);
      } else if (rest >= 120) {
        // Settled corner lock tick
        x.fillStyle = LUT.accent;
        x.fillRect(b.position.x - 3, b.position.y - 3, 6, 6);
      }
    }
  }

  // 6. Particles (dust ticks on impact/settle)
  for (const p of vis.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    x.fillStyle = p.color;
    x.globalAlpha = alpha;
    x.fillRect(p.x - 2, p.y - 2, 4, 4);
    x.globalAlpha = 1;
  }

  // 7. Live Landing Silhouette & Active Held Stone
  if (!sim.state.ended && sim.state.stones > 0) {
    const landY = sim.landingY(aim, rotation);
    const landGhost = sim.preview(aim, landY, rotation);

    // Plumb-line from held stone to landing silhouette
    x.save();
    x.strokeStyle = LUT.accent;
    x.lineWidth = 1.5;
    x.setLineDash([4, 4]);
    x.beginPath();
    x.moveTo(aim, 96);
    x.lineTo(aim, landY);
    x.stroke();

    // Landing silhouette preview
    x.beginPath();
    landGhost.vertices.forEach((v, i) => (i ? x.lineTo(v.x, v.y) : x.moveTo(v.x, v.y)));
    x.closePath();
    x.fillStyle = 'rgba(45, 106, 79, 0.14)';
    x.fill();
    x.strokeStyle = LUT.accent;
    x.lineWidth = 1.5;
    x.stroke();
    x.restore();

    // Held stone at top (scales 1.06x on pointerdown)
    const ghost = sim.preview(aim, 66, rotation);
    x.save();
    if (vis.pressing) {
      x.translate(aim, 66);
      x.scale(1.06, 1.06);
      x.translate(-aim, -66);
    }
    x.beginPath();
    ghost.vertices.forEach((v, i) => (i ? x.lineTo(v.x, v.y) : x.moveTo(v.x, v.y)));
    x.closePath();
    x.fillStyle = LUT.alert;
    x.fill();
    x.strokeStyle = LUT.ink;
    x.lineWidth = vis.pressing ? 2 : 1.5;
    x.stroke();
    x.restore();

    // Telemetry label above held stone
    x.fillStyle = LUT.ink;
    x.font = '700 10px ui-monospace, monospace';
    x.textAlign = 'center';
    x.fillText(
      `${ghost.plugin.dims.shape.toUpperCase()} / ${Math.round((rotation * 180) / Math.PI)}°`,
      Math.max(54, Math.min(366, aim)),
      26,
    );
    x.textAlign = 'left';

    // 8. Zero-Text Frame-1 Ghost-Hand Onboarding Cue
    if (!vis.touched && sim.stones.length === 0 && !reduced) {
      const phase = (vis.time * 0.0022) % (Math.PI * 2);
      const gx = 210 + Math.sin(phase) * 34;
      const gy = 148 + Math.cos(phase * 2) * 4;
      const tapRing = 10 + ((vis.time * 0.025) % 14);
      const ringAlpha = Math.max(0, 1 - (tapRing - 10) / 14);

      x.save();
      // Pulsing touch ring
      x.strokeStyle = `rgba(45, 106, 79, ${ringAlpha.toFixed(2)})`;
      x.lineWidth = 1.5;
      x.beginPath();
      x.arc(gx, gy, tapRing, 0, Math.PI * 2);
      x.stroke();

      // Architectural crosshair + pointer triangle (no emoji!)
      x.fillStyle = LUT.ink;
      x.strokeStyle = LUT.bg;
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(gx, gy);
      x.lineTo(gx + 14, gy + 16);
      x.lineTo(gx + 5, gy + 16);
      x.lineTo(gx + 5, gy + 24);
      x.lineTo(gx - 2, gy + 24);
      x.lineTo(gx - 2, gy + 16);
      x.lineTo(gx - 9, gy + 16);
      x.closePath();
      x.fill();
      x.stroke();

      // Left-right drag arrows
      x.strokeStyle = LUT.accent;
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(gx - 24, gy + 4);
      x.lineTo(gx - 32, gy + 4);
      x.moveTo(gx - 28, gy);
      x.lineTo(gx - 32, gy + 4);
      x.lineTo(gx - 28, gy + 8);
      x.moveTo(gx + 24, gy + 4);
      x.lineTo(gx + 32, gy + 4);
      x.moveTo(gx + 28, gy);
      x.lineTo(gx + 32, gy + 4);
      x.lineTo(gx + 28, gy + 8);
      x.stroke();
      x.restore();
    }
  }

  // 9. Floating Score / Combo Popups
  for (const pop of vis.popups) {
    const alpha = Math.max(0, pop.life / pop.maxLife);
    x.save();
    x.globalAlpha = alpha;
    x.fillStyle = pop.color;
    x.font = '800 12px ui-monospace, monospace';
    x.textAlign = 'center';
    x.fillText(pop.text, pop.x, pop.y);
    x.restore();
  }
  x.restore();
}
