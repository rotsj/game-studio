import * as T from 'three';
import { SCENARIOS, type City, type Kind, type Terrain } from './city';
const COLORS: Record<Terrain, number> = {
  land: 0x8bd66f,
  water: 0x31b7d1,
  ridge: 0xa6b7a8,
  marsh: 0x74b7a0,
  clay: 0xd8a36d,
  coast: 0xf1dc9b,
};
export class CityView {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.OrthographicCamera(-4.8, 4.8, 4.8, -4.8, 0.1, 70);
  private ray = new T.Raycaster();
  private ground = new T.Group();
  private buildings = new T.Group();
  private picks: T.Mesh[] = [];
  private materials = new Map<number, T.MeshStandardMaterial>();
  private geometries: T.BufferGeometry[] = [];
  private last = '';
  private rotation = 0;
  constructor(
    private canvas: HTMLCanvasElement,
    private onPick: (index: number) => void,
  ) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setClearColor(0x198bb6);
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.scene.add(this.ground, this.buildings, new T.HemisphereLight(0xfff6d8, 0x438aab, 2.8));
    const sun = new T.DirectionalLight(0xffffff, 2.3);
    sun.position.set(-3, 10, 6);
    this.scene.add(sun);
    this.camera.position.set(7, 10, 9);
    this.camera.lookAt(0, 0, 0);
    canvas.addEventListener('pointerup', this.pick);
    this.resize();
  }
  private mat(color: number) {
    if (!this.materials.has(color))
      this.materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.85 }));
    return this.materials.get(color)!;
  }
  private mesh(
    g: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    parent: T.Group,
  ) {
    this.geometries.push(g);
    const m = new T.Mesh(g, this.mat(color));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  private box(
    w: number,
    h: number,
    d: number,
    color: number,
    x: number,
    y: number,
    z: number,
    p: T.Group,
  ) {
    return this.mesh(new T.BoxGeometry(w, h, d), color, x, y, z, p);
  }
  private cylinder(
    r: number,
    h: number,
    color: number,
    x: number,
    y: number,
    z: number,
    p: T.Group,
    rt = r,
    n = 10,
  ) {
    return this.mesh(new T.CylinderGeometry(rt, r, h, n), color, x, y, z, p);
  }
  private building(k: Kind, x: number, z: number) {
    const p = this.buildings,
      box = (w: number, h: number, d: number, c: number, dx = 0, y = h / 2, dz = 0) =>
        this.box(w, h, d, c, x + dx, y, z + dz, p),
      cyl = (r: number, h: number, c: number, dx = 0, y = h / 2, dz = 0, rt = r, n = 10) =>
        this.cylinder(r, h, c, x + dx, y, z + dz, p, rt, n);
    const tree = (dx: number, dz: number) => {
      box(0.07, 0.22, 0.07, 0x916442, dx, 0.16, dz);
      cyl(0.2, 0.32, 0x2f9b59, dx, 0.4, dz, 0.04, 7);
    };
    const windows = (h: number, c = 0x77d6df) => {
      for (let y = 0.18; y < h - 0.1; y += 0.22)
        for (const dx of [-0.17, 0.17]) box(0.11, 0.1, 0.014, c, dx, y, 0.286);
    };
    const house = (c: number, h = 0.42) => {
      box(0.57, h, 0.57, c);
      const roof = this.mesh(new T.ConeGeometry(0.49, 0.24, 4), 0xd76b3f, x, h + 0.1, z, p);
      roof.rotation.y = Math.PI / 4;
      windows(h);
    };
    if (k === 'road') {
      box(0.95, 0.03, 0.95, 0x456d7b, 0, 0.035);
      box(0.09, 0.012, 0.34, 0xffedaa, 0, 0.057);
      return;
    }
    if (k === 'home') {
      house(0xffd363);
      return;
    }
    if (k === 'tower') {
      box(0.6, 1.25, 0.6, 0xe2ecdd);
      box(0.68, 0.08, 0.68, 0x4b98bd, 0, 1.28);
      windows(1.22);
      return;
    }
    if (k === 'farm') {
      box(0.8, 0.06, 0.8, 0xb68046, 0, 0.05);
      for (const dx of [-0.27, 0, 0.27])
        for (const dz of [-0.27, 0, 0.27]) cyl(0.065, 0.16, 0xf5cc41, dx, 0.17, dz, 0.03, 5);
      return;
    }
    if (k === 'park') {
      tree(-0.2, -0.13);
      tree(0.19, 0.2);
      box(0.25, 0.07, 0.11, 0xf6d579, -0.2, 0.12, 0.25);
      return;
    }
    if (k === 'solar') {
      for (const dx of [-0.22, 0.22]) {
        box(0.04, 0.17, 0.05, 0xaed3dc, dx, 0.12);
        const panel = box(0.33, 0.06, 0.62, 0x245478, dx, 0.22);
        panel.rotation.x = -0.22;
        for (const dz of [-0.2, 0, 0.2]) box(0.3, 0.008, 0.012, 0x84d4e2, dx, 0.26, dz);
      }
      return;
    }
    if (k === 'wind') {
      cyl(0.07, 0.95, 0xf5f3dc, 0, 0.5);
      cyl(0.12, 0.1, 0xf5d16a, 0, 0.99, 0.02);
      for (let i = 0; i < 3; i++) {
        const blade = box(0.08, 0.48, 0.04, 0xf7f7e5, 0, 0.98, 0.08);
        blade.rotation.z = (i * Math.PI * 2) / 3;
        blade.geometry.translate(0, 0.19, 0);
      }
      return;
    }
    if (k === 'water') {
      cyl(0.27, 0.42, 0x7cd6e1, 0, 0.45);
      for (const dx of [-0.2, 0.2]) box(0.06, 0.28, 0.06, 0x657f91, dx, 0.14);
      cyl(0.3, 0.09, 0xf2f2d6, 0, 0.7);
      return;
    }
    if (k === 'factory' || k === 'mine') {
      box(0.65, 0.36, 0.57, k === 'mine' ? 0xa48060 : 0xb66f50);
      cyl(0.09, 0.65, 0x736d69, 0.18, 0.55, -0.15);
      box(0.4, 0.12, 0.32, 0xe2b24c, -0.12, 0.4, 0.1);
      if (k === 'mine')
        for (const dx of [-0.24, 0.2]) cyl(0.19, 0.18, 0x5d6269, dx, 0.14, 0.32, 0.04, 6);
      return;
    }
    if (k === 'port' || k === 'dam') {
      box(0.86, 0.12, 0.76, 0xb9b7a0, 0, 0.1);
      if (k === 'dam') {
        box(0.84, 0.44, 0.2, 0xe0dfc4, 0, 0.3);
        for (const dx of [-0.26, 0, 0.26]) box(0.1, 0.28, 0.03, 0x258eb6, dx, 0.22, 0.13);
      } else {
        box(0.06, 0.8, 0.06, 0xf9bb42, -0.25, 0.5);
        box(0.66, 0.07, 0.06, 0xf9bb42, 0, 0.9);
        box(0.03, 0.4, 0.03, 0x545b61, 0.28, 0.7);
        box(0.45, 0.18, 0.22, 0xe76c4d, 0.1, 0.27, 0.15);
      }
      return;
    }
    if (k === 'shop' || k === 'market') {
      house(k === 'shop' ? 0xf5a472 : 0xe9ddae, 0.35);
      for (let i = 0; i < 4; i++)
        box(0.16, 0.05, 0.25, i % 2 ? 0xfaf3d3 : 0xe96856, -0.24 + i * 0.16, 0.32, 0.35);
      return;
    }
    if (k === 'hotel' || k === 'library') {
      box(0.67, k === 'hotel' ? 0.78 : 0.43, 0.57, k === 'hotel' ? 0xf4b0a2 : 0xc8e4de);
      windows(k === 'hotel' ? 0.75 : 0.4);
      box(0.76, 0.1, 0.68, 0xf6d36a, 0, k === 'hotel' ? 0.83 : 0.48);
      return;
    }
    if (k === 'stadium') {
      cyl(0.43, 0.25, 0xf4ead0, 0, 0.17, 0, 0.43, 12);
      cyl(0.3, 0.03, 0x3ba666, 0, 0.31, 0, 0.3, 12);
      box(0.25, 0.015, 0.03, 0xffffff, 0, 0.34);
      return;
    }
    if (k === 'lab') {
      box(0.6, 0.45, 0.65, 0xf1f3df);
      cyl(0.23, 0.25, 0x64c4db, 0, 0.55, 0, 0.07, 12);
      windows(0.43);
      return;
    }
    if (k === 'recycle') {
      box(0.7, 0.38, 0.6, 0x66b68c);
      for (const dx of [-0.22, 0, 0.22]) cyl(0.08, 0.3, 0xb8e1a6, dx, 0.5, -0.15);
      box(0.25, 0.2, 0.02, 0xf3e7ba, 0, 0.2, 0.31);
      return;
    }
    if (k === 'school') {
      house(0xf5bf58, 0.5);
      box(0.05, 0.45, 0.05, 0xf5f5de, 0.3, 0.68);
      box(0.2, 0.12, 0.03, 0xea7759, 0.4, 0.85);
      return;
    }
    if (k === 'shelter') {
      box(0.73, 0.28, 0.66, 0xe5d5b4);
      const dome = this.mesh(
        new T.SphereGeometry(0.35, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        0x77b2a0,
        x,
        0.28,
        z,
        p,
      );
      dome.scale.z = 0.85;
      return;
    }
    // The civic services have distinct signage and roof equipment.
    house(k === 'clinic' ? 0xf8eee0 : k === 'fire' ? 0xec7c51 : 0x78b4ca, 0.48);
    if (k === 'clinic') {
      box(0.24, 0.07, 0.02, 0xe95455, 0, 0.31, 0.305);
      box(0.07, 0.24, 0.02, 0xe95455, 0, 0.31, 0.307);
    }
    if (k === 'fire') {
      box(0.4, 0.23, 0.02, 0x5a6571, 0, 0.17, 0.305);
      cyl(0.08, 0.16, 0xffd15b, 0.19, 0.69);
    }
    if (k === 'police') cyl(0.12, 0.04, 0xf8d35e, 0, 0.38, 0.32, 0.12, 6);
  }
  update(c: City, selected = -1) {
    const fingerprint = JSON.stringify([c.scenario, c.cells, selected]);
    if (fingerprint !== this.last) {
      this.last = fingerprint;
      this.ground.clear();
      this.buildings.clear();
      this.geometries.forEach((g) => g.dispose());
      this.geometries = [];
      this.picks = [];
      this.box(6.5, 0.24, 6.5, 0xd6c995, 0, -0.22, 0, this.ground);
      for (let i = 0; i < 36; i++) {
        const x = (i % 6) - 2.5,
          z = Math.floor(i / 6) - 2.5,
          t = c.cells[i].terrain ?? 'land';
        const tile = this.box(0.96, 0.08, 0.96, COLORS[t], x, -0.04, z, this.ground);
        tile.userData.index = i;
        this.picks.push(tile);
        if (t === 'ridge' && !c.cells[i].kind)
          this.cylinder(0.27, 0.38, 0x879c90, x, 0.12, z, this.ground, 0.05, 5);
        if (t === 'water' && !c.cells[i].kind)
          this.box(0.43, 0.012, 0.04, 0x92e5e6, x, 0.02, z, this.ground);
        if (c.cells[i].kind) this.building(c.cells[i].kind!, x, z);
        if (i === selected || i === SCENARIOS[c.scenario].entrance) {
          const ring = new T.Mesh(
            new T.RingGeometry(0.36, 0.44, 4),
            this.mat(i === selected ? 0xff7048 : 0xffec8a),
          );
          ring.rotation.x = -Math.PI / 2;
          ring.rotation.z = Math.PI / 4;
          ring.position.set(x, 0.06, z);
          this.geometries.push(ring.geometry);
          this.ground.add(ring);
        }
      }
    }
    this.render();
  }
  private pick = (e: PointerEvent) => {
    const b = this.canvas.getBoundingClientRect(),
      point = new T.Vector2(
        ((e.clientX - b.left) / b.width) * 2 - 1,
        (-(e.clientY - b.top) / b.height) * 2 + 1,
      );
    this.ray.setFromCamera(point, this.camera);
    const hit = this.ray.intersectObjects(this.picks)[0];
    if (hit) this.onPick(hit.object.userData.index);
  };
  rotate() {
    this.rotation = (this.rotation + 1) % 4;
    const angle = Math.PI / 4 + (this.rotation * Math.PI) / 2;
    this.camera.position.set(Math.cos(angle) * 11, 10, Math.sin(angle) * 11);
    this.camera.lookAt(0, 0, 0);
    this.render();
  }
  project(index: number) {
    const p = new T.Vector3((index % 6) - 2.5, 0.01, Math.floor(index / 6) - 2.5).project(
        this.camera,
      ),
      b = this.canvas.getBoundingClientRect();
    return { x: b.x + ((p.x + 1) / 2) * b.width, y: b.y + ((1 - p.y) / 2) * b.height };
  }
  resize() {
    const w = this.canvas.clientWidth || 400,
      h = this.canvas.clientHeight || 360;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.left = -4.6 * aspect;
    this.camera.right = 4.6 * aspect;
    this.camera.top = 4.6;
    this.camera.bottom = -4.6;
    this.camera.updateProjectionMatrix();
    this.render();
  }
  private render() {
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.canvas.removeEventListener('pointerup', this.pick);
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.scene.clear();
    this.renderer.dispose();
  }
}
