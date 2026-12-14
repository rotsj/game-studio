import {
  BackSide,
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  InstancedMesh,
  Matrix4,
  Object3D,
  MeshStandardMaterial,
  CircleGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';

function surface(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return { context, texture };
}

/** A continuous panoramic matte around the platform. Each layer has its own
 * silhouette, window spacing and optical haze. No per-window draw calls. */
function skyline() {
  const w = 4096,
    h = 1024;
  const { context: c, texture } = surface(w, h);
  const sky = c.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of [
    [0, '#050923'],
    [0.26, '#132667'],
    [0.41, '#285497'],
    [0.54, '#7dbfee'],
    [0.7, '#132450'],
    [1, '#04051a'],
  ] as const)
    sky.addColorStop(at, color);
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  // Fixed visual noise independent of the simulation's seeded draws.
  const noise = (i: number) => {
    const n = Math.sin(i * 323.366) * 1310.727;
    return n - Math.floor(n);
  };
  for (let i = 0; i < 1700; i++) {
    c.fillStyle = i % 4 ? '#99f3ff70' : '#f5ffff';
    c.fillRect(noise(i) * w, noise(i + 1) * 460, 1 + noise(i + 2), 1.3);
  }
  const halo = (x: number, y: number, r: number, color: string) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (let i = 0; i < 8; i++) {
    halo((w * (i + 0.26)) / 8, 460, 300, i % 2 ? '#f34fabaa' : '#24bfffea');
  }
  for (let layer = 0; layer < 3; layer++) {
    const pitch = [17, 34, 64][layer];
    for (let x = -20; x < w; x += pitch) {
      const n = x + layer * 9;
      const width = Math.floor(pitch * (0.28 + noise(n + 11) * 0.77));
      const y = Math.floor(570 + layer * 30 - 220 * noise(n) ** 2);
      const color = ['#3162a5', '#193d7c', '#0a1c43'][layer];
      c.fillStyle = color;
      c.fillRect(x, y, width, h - y);
      c.fillRect(x + width * 0.12, y - 10, width * 0.6, 12);
      c.fillRect(x + width * 0.22, y - 49, 1, 50);
      c.fillStyle = '#050a283f';
      c.fillRect(x + width * 0.7, y, width * 0.3, h - y);
      const accent = n % 3 ? '#58eaff' : '#ff5189';
      c.fillStyle = accent;
      if (n % 4) c.fillRect(x + 2, y + 1, 2, 70);
      c.fillRect(x + width * 0.22 - 1, y - 50, 3, 3);
      halo(x + width * 0.22, y - 49, 10, accent + '99');
      for (let row = y + 4; row < 720; row += 7) {
        c.fillStyle = row % 3 ? '#8bbfff57' : accent + 'ca';
        if (noise(n + row) > 0.55) c.fillRect(x + 5, row, width * 0.47, 2);
      }
    }
  }
  return texture;
}

function deck(slots: Vector3[]) {
  const { context: c, texture } = surface(1536, 1536);
  c.translate(768, 768);
  c.scale(96, 96);
  const line = (x: number, y: number, u: number, v: number) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  };
  const arc = (x: number, y: number, r: number, a: number, b: number) => {
    c.beginPath();
    c.arc(x, y, r, a, b);
    c.stroke();
  };
  const tau = Math.PI * 2;
  const grad = c.createLinearGradient(0, -7, 0, 7);
  for (const [at, color] of [
    [0, '#321e43'],
    [0.2, '#4d4266'],
    [0.48, '#20325b'],
    [0.8, '#224776'],
    [1, '#102344'],
  ] as const)
    grad.addColorStop(at, color);
  c.fillStyle = grad;
  c.fillRect(-8, -8, 16, 16);
  // Clipped corners, engraved expansion joints, specular lips and fasteners.
  for (let x = -8; x < 8; x++) {
    for (let z = -8; z < 8; z++) {
      c.beginPath();
      c.roundRect(x + 0.025, z + 0.025, 0.95, 0.95, 0.075);
      c.fillStyle = (x + z) % 2 ? '#6088ba17' : '#02113112';
      c.fill();
      c.strokeStyle = '#081739';
      c.lineWidth = 0.048;
      c.stroke();
      c.strokeStyle = '#61cafa90';
      c.lineWidth = 0.021;
      line(x + 0.11, z + 0.05, x + 0.86, z + 0.05);
      line(x + 0.05, z + 0.11, x + 0.05, z + 0.74);
      if ((x + z) % 3 === 0) {
        for (let k = 0; k < 4; k++) {
          const u = x + 0.56 + k * 0.062;
          c.strokeStyle = '#5d759aba';
          line(u, z + 0.91, u + 0.1, z + 0.78);
        }
      }
      c.fillStyle = '#76dfffaa';
      c.fillRect(x - 0.025, z - 0.025, 0.05, 0.05);
    }
  }
  for (const [radius, width, color] of [
    [7.68, 0.62, '#0f1c38'],
    [7.95, 0.06, '#68c4ff'],
    [7.57, 0.19, '#ae63ee'],
    [5.53, 0.5, '#0f1c38'],
    [5.68, 0.03, '#8aaddd'],
    [5.2, 0.016, '#68c4ff'],
    [1.73, 0.034, '#4388bb'],
    [1.64, 0.015, '#65d5ff'],
    [0.68, 0.04, '#78daff'],
  ] as const) {
    c.strokeStyle = color;
    c.lineWidth = width;
    arc(0, 0, radius, 0, tau);
  }
  for (let i = 0; i < 100; i++) {
    c.rotate(tau / 100);
    c.strokeStyle = '#518fca';
    c.lineWidth = 0.025;
    line(1.48, 0, i % 5 ? 1.56 : 1.62, 0);
    c.lineWidth = 0.078;
    c.strokeStyle = i < 50 ? '#81fbff' : '#ff4880';
    if (i % 5) line(5.4, 0, 5.57, 0);
  }
  for (const s of slots) {
    const color = s.z > 0 ? '#3beaff' : '#ff568a';
    c.lineWidth = 0.1;
    c.strokeStyle = '#0a1934';
    arc(s.x, s.z, 1.035, 0, tau);
    c.strokeStyle = color;
    c.lineWidth = 0.035;
    c.shadowBlur = 12;
    c.shadowColor = color;
    for (let k = 0; k < 6; k++) arc(s.x, s.z, 1.035, (k * tau) / 6, ((k + 0.91) * tau) / 6);
    c.shadowBlur = 0;
    c.lineWidth = 0.015;
    arc(s.x, s.z, 0.94, 0, tau);
  }
  texture.anisotropy = 4;
  return texture;
}

// The broad key shadows are joined by soft contact under the feet. A single
// radial texture and instance set covers both the elevated jets and the bots.
function contactShadows() {
  const { context: c, texture } = surface(64, 64);
  const falloff = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, '#010317ee');
  falloff.addColorStop(0.56, '#01031799');
  falloff.addColorStop(1, '#01031700');
  c.fillStyle = falloff;
  c.fillRect(0, 0, 64, 64);
  const shadows = new InstancedMesh(
    new PlaneGeometry(2.42, 1.8).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
    6,
  );
  shadows.frustumCulled = false;
  return shadows;
}

export class Arena extends Group {
  private readonly contacts = contactShadows();
  private readonly transform = new Matrix4();
  private readonly horizon: Mesh;
  constructor(slots: Vector3[]) {
    super();
    const horizon = new Mesh(
      new CylinderGeometry(30, 30, 47, 72, 1, true),
      new MeshBasicMaterial({ map: skyline(), side: BackSide, fog: false, color: 0x858eb9 }),
    );
    const platform = new Mesh(
      new CircleGeometry(8, 96),
      new MeshStandardMaterial({
        map: deck(slots),
        color: 0x91a7d2,
        metalness: 0.72,
        roughness: 0.76,
        envMapIntensity: 0.25,
      }),
    );
    platform.receiveShadow = true;
    platform.rotation.x = -Math.PI / 2;
    this.horizon = horizon;
    this.add(horizon, platform, this.contacts);
  }

  frame(cameraY: number, rigs: { rig: { root: Object3D } }[]) {
    const { contacts, transform } = this;
    contacts.count = 0;
    for (const {
      rig: { root },
    } of rigs) {
      if (!root.visible) continue;
      transform.makeScale(root.scale.x, 1, root.scale.z);
      transform.setPosition(root.position.x, 0.009, root.position.z);
      contacts.setMatrixAt(contacts.count++, transform);
    }
    contacts.instanceMatrix.needsUpdate = true;
    this.horizon.position.y = -0.82 * cameraY;
  }

  dispose() {
    this.contacts.dispose();
    this.traverse((m) => {
      if (!(m instanceof Mesh)) return;
      m.geometry.dispose();
      m.material.map?.dispose();
      m.material.dispose();
    });
  }
}
