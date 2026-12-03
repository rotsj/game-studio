import * as T from 'three';
import { SCENARIOS, validParcels, type City, type Kind, type Terrain } from './city';

const COLORS: Record<Terrain, number> = {
  land: 0x8cc084,
  water: 0x5ea9c9,
  ridge: 0x9aa9b2,
  marsh: 0x76b09f,
  clay: 0xd98a6c,
  coast: 0xeed9a6,
};

export class CityView {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.OrthographicCamera(-4.8, 4.8, 4.8, -4.8, 0.1, 70);
  private ray = new T.Raycaster();
  private ground = new T.Group();
  private buildings = new T.Group();
  private overlays = new T.Group();
  private preview = new T.Group();
  private beacons: T.Mesh[] = [];
  private picks: T.Mesh[] = [];
  private materials = new Map<number, T.MeshStandardMaterial>();
  private geometries: T.BufferGeometry[] = [];
  private last = '';
  private rotation = 0;
  private hoverIndex = -1;
  private city?: City;
  private activeKind: Kind = 'road';
  private eraseMode = false;
  private validSet = new Set<number>();
  private raf = 0;
  private disposed = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private onPick: (index: number) => void,
  ) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setClearColor(0xdff2f8);
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.scene.add(
      this.ground,
      this.buildings,
      this.overlays,
      this.preview,
      new T.HemisphereLight(0xfbf9f3, 0x5ea9c9, 2.7),
    );
    const sun = new T.DirectionalLight(0xfff6e0, 2.2);
    sun.position.set(-4, 11, 6);
    this.scene.add(sun);
    this.camera.position.set(7.8, 10.5, 9.5);
    this.camera.lookAt(0, -0.35, 0);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.pick);
    canvas.addEventListener('pointerleave', this.clearPreview);
    this.resize();
    this.tick();
  }

  private mat(color: number, opacity = 1) {
    const key = color * 100 + Math.round(opacity * 99);
    if (!this.materials.has(key)) {
      this.materials.set(
        key,
        new T.MeshStandardMaterial({
          color,
          roughness: 0.82,
          transparent: opacity < 1,
          opacity,
        }),
      );
    }
    return this.materials.get(key)!;
  }

  private mesh(
    g: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    parent: T.Group,
    opacity = 1,
  ) {
    this.geometries.push(g);
    const m = new T.Mesh(g, this.mat(color, opacity));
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
    opacity = 1,
  ) {
    return this.mesh(new T.BoxGeometry(w, h, d), color, x, y, z, p, opacity);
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
    opacity = 1,
  ) {
    return this.mesh(new T.CylinderGeometry(rt, r, h, n), color, x, y, z, p, opacity);
  }

  private building(k: Kind, x: number, z: number, target: T.Group = this.buildings, opacity = 1) {
    const box = (w: number, h: number, d: number, c: number, dx = 0, y = h / 2, dz = 0) =>
      this.box(w, h, d, c, x + dx, y, z + dz, target, opacity);
    const cyl = (r: number, h: number, c: number, dx = 0, y = h / 2, dz = 0, rt = r, n = 10) =>
      this.cylinder(r, h, c, x + dx, y, z + dz, target, rt, n, opacity);
    const tree = (dx: number, dz: number) => {
      box(0.07, 0.22, 0.07, 0x8b6245, dx, 0.16, dz);
      cyl(0.2, 0.32, 0x459467, dx, 0.4, dz, 0.04, 7);
    };
    const windows = (h: number, c = 0x16324f) => {
      for (let y = 0.18; y < h - 0.1; y += 0.22)
        for (const dx of [-0.17, 0.17]) box(0.11, 0.1, 0.014, c, dx, y, 0.286);
    };
    const house = (c: number, h = 0.42, roofColor = 0xd9534f) => {
      box(0.57, h, 0.57, c);
      const roof = this.mesh(
        new T.ConeGeometry(0.49, 0.24, 4),
        roofColor,
        x,
        h + 0.1,
        z,
        target,
        opacity,
      );
      roof.rotation.y = Math.PI / 4;
      windows(h);
    };
    if (k === 'road') {
      box(0.95, 0.04, 0.95, 0x16324f, 0, 0.035);
      box(0.09, 0.012, 0.36, 0xf4b926, 0, 0.06);
      return;
    }
    if (k === 'home') {
      house(0xfbf9f3, 0.42, 0xd9534f);
      return;
    }
    if (k === 'tower') {
      box(0.6, 1.25, 0.6, 0xfbf9f3);
      box(0.68, 0.09, 0.68, 0xd9534f, 0, 1.28);
      windows(1.22);
      return;
    }
    if (k === 'farm') {
      box(0.8, 0.06, 0.8, 0xc79258, 0, 0.05);
      for (const dx of [-0.27, 0, 0.27])
        for (const dz of [-0.27, 0, 0.27]) cyl(0.065, 0.16, 0xf4b926, dx, 0.17, dz, 0.03, 5);
      return;
    }
    if (k === 'park') {
      tree(-0.2, -0.13);
      tree(0.19, 0.2);
      box(0.25, 0.07, 0.11, 0xf4b926, -0.2, 0.12, 0.25);
      return;
    }
    if (k === 'solar') {
      for (const dx of [-0.22, 0.22]) {
        box(0.04, 0.17, 0.05, 0xfbf9f3, dx, 0.12);
        const panel = box(0.33, 0.06, 0.62, 0x16324f, dx, 0.22);
        panel.rotation.x = -0.22;
        for (const dz of [-0.2, 0, 0.2]) box(0.3, 0.008, 0.012, 0xf4b926, dx, 0.26, dz);
      }
      return;
    }
    if (k === 'wind') {
      cyl(0.07, 0.95, 0xfbf9f3, 0, 0.5);
      cyl(0.12, 0.1, 0xf4b926, 0, 0.99, 0.02);
      for (let i = 0; i < 3; i++) {
        const blade = box(0.08, 0.48, 0.04, 0xfbf9f3, 0, 0.98, 0.08);
        blade.rotation.z = (i * Math.PI * 2) / 3;
        blade.geometry.translate(0, 0.19, 0);
      }
      return;
    }
    if (k === 'water') {
      cyl(0.27, 0.42, 0x5ea9c9, 0, 0.45);
      for (const dx of [-0.2, 0.2]) box(0.06, 0.28, 0.06, 0x16324f, dx, 0.14);
      cyl(0.3, 0.09, 0xfbf9f3, 0, 0.7);
      return;
    }
    if (k === 'factory' || k === 'mine') {
      box(0.65, 0.36, 0.57, k === 'mine' ? 0x9b795c : 0xd9534f);
      cyl(0.09, 0.65, 0x16324f, 0.18, 0.55, -0.15);
      box(0.4, 0.12, 0.32, 0xf4b926, -0.12, 0.4, 0.1);
      if (k === 'mine')
        for (const dx of [-0.24, 0.2]) cyl(0.19, 0.18, 0x556470, dx, 0.14, 0.32, 0.04, 6);
      return;
    }
    if (k === 'port' || k === 'dam') {
      box(0.86, 0.12, 0.76, 0xfbf9f3, 0, 0.1);
      if (k === 'dam') {
        box(0.84, 0.44, 0.2, 0xfbf9f3, 0, 0.3);
        for (const dx of [-0.26, 0, 0.26]) box(0.1, 0.28, 0.03, 0x16324f, dx, 0.22, 0.13);
      } else {
        box(0.06, 0.8, 0.06, 0xf4b926, -0.25, 0.5);
        box(0.66, 0.07, 0.06, 0xf4b926, 0, 0.9);
        box(0.03, 0.4, 0.03, 0x16324f, 0.28, 0.7);
        box(0.45, 0.18, 0.22, 0xd9534f, 0.1, 0.27, 0.15);
      }
      return;
    }
    if (k === 'shop' || k === 'market') {
      house(k === 'shop' ? 0xfbf9f3 : 0xf4b926, 0.35, 0xd9534f);
      for (let i = 0; i < 4; i++)
        box(0.16, 0.05, 0.25, i % 2 ? 0xfbf9f3 : 0xd9534f, -0.24 + i * 0.16, 0.32, 0.35);
      return;
    }
    if (k === 'hotel' || k === 'library') {
      box(0.67, k === 'hotel' ? 0.78 : 0.43, 0.57, k === 'hotel' ? 0xfbf9f3 : 0xdff2f8);
      windows(k === 'hotel' ? 0.75 : 0.4);
      box(0.76, 0.1, 0.68, k === 'hotel' ? 0xd9534f : 0xf4b926, 0, k === 'hotel' ? 0.83 : 0.48);
      return;
    }
    if (k === 'stadium') {
      cyl(0.43, 0.25, 0xfbf9f3, 0, 0.17, 0, 0.43, 12);
      cyl(0.3, 0.03, 0x459467, 0, 0.31, 0, 0.3, 12);
      box(0.25, 0.015, 0.03, 0xf4b926, 0, 0.34);
      return;
    }
    if (k === 'lab') {
      box(0.6, 0.45, 0.65, 0xfbf9f3);
      cyl(0.23, 0.25, 0x5ea9c9, 0, 0.55, 0, 0.07, 12);
      windows(0.43);
      return;
    }
    if (k === 'recycle') {
      box(0.7, 0.38, 0.6, 0x459467);
      for (const dx of [-0.22, 0, 0.22]) cyl(0.08, 0.3, 0xfbf9f3, dx, 0.5, -0.15);
      box(0.25, 0.2, 0.02, 0xf4b926, 0, 0.2, 0.31);
      return;
    }
    if (k === 'school') {
      house(0xf4b926, 0.5, 0xd9534f);
      box(0.05, 0.45, 0.05, 0xfbf9f3, 0.3, 0.68);
      box(0.2, 0.12, 0.03, 0xd9534f, 0.4, 0.85);
      return;
    }
    if (k === 'shelter') {
      box(0.73, 0.28, 0.66, 0xfbf9f3);
      const dome = this.mesh(
        new T.SphereGeometry(0.35, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        0x16324f,
        x,
        0.28,
        z,
        target,
        opacity,
      );
      dome.scale.z = 0.85;
      return;
    }
    house(k === 'clinic' ? 0xfbf9f3 : k === 'fire' ? 0xd9534f : 0x5ea9c9, 0.48, 0x16324f);
    if (k === 'clinic') {
      box(0.24, 0.07, 0.02, 0xd9534f, 0, 0.31, 0.305);
      box(0.07, 0.24, 0.02, 0xd9534f, 0, 0.31, 0.307);
    }
    if (k === 'fire') {
      box(0.4, 0.23, 0.02, 0x16324f, 0, 0.17, 0.305);
      cyl(0.08, 0.16, 0xf4b926, 0.19, 0.69);
    }
    if (k === 'police') cyl(0.12, 0.04, 0xf4b926, 0, 0.38, 0.32, 0.12, 6);
  }

  update(c: City, selected = -1, activeKind: Kind = 'road', erase = false) {
    this.city = c;
    this.activeKind = activeKind;
    this.eraseMode = erase;
    this.validSet = erase
      ? new Set(c.cells.flatMap((cell, i) => (cell.kind ? [i] : [])))
      : new Set(validParcels(c, activeKind));
    const fingerprint = JSON.stringify([c.scenario, c.cells, selected, activeKind, erase]);
    if (fingerprint !== this.last) {
      this.last = fingerprint;
      this.ground.clear();
      this.buildings.clear();
      this.overlays.clear();
      this.beacons = [];
      this.geometries.forEach((g) => g.dispose());
      this.geometries = [];
      this.picks = [];
      // Architectural maquette plinth
      this.box(6.5, 0.28, 6.5, 0x16324f, 0, -0.26, 0, this.ground);
      this.box(6.25, 0.08, 6.25, 0xfbf9f3, 0, -0.1, 0, this.ground);
      const entrance = SCENARIOS[c.scenario].entrance;
      for (let i = 0; i < 36; i++) {
        const x = (i % 6) - 2.5,
          z = Math.floor(i / 6) - 2.5,
          t = c.cells[i].terrain ?? 'land';
        const tile = this.box(0.96, 0.08, 0.96, COLORS[t], x, -0.04, z, this.ground);
        tile.userData.index = i;
        this.picks.push(tile);
        if (t === 'ridge' && !c.cells[i].kind)
          this.cylinder(0.27, 0.38, 0x7e8f99, x, 0.12, z, this.ground, 0.05, 5);
        if (t === 'water' && !c.cells[i].kind)
          this.box(0.43, 0.012, 0.04, 0xdff2f8, x, 0.02, z, this.ground);
        if (c.cells[i].kind) this.building(c.cells[i].kind!, x, z);

        const isValid = this.validSet.has(i);
        if (i === selected || i === entrance || isValid) {
          const color =
            i === selected
              ? 0xd9534f
              : isValid
                ? erase
                  ? 0xd9534f
                  : 0xf4b926
                : 0xfbf9f3;
          const ring = new T.Mesh(
            new T.RingGeometry(0.32, 0.42, 4),
            this.mat(color, isValid && i !== selected ? 0.85 : 1),
          );
          ring.rotation.x = -Math.PI / 2;
          ring.rotation.z = Math.PI / 4;
          ring.position.set(x, 0.065, z);
          this.geometries.push(ring.geometry);
          this.overlays.add(ring);
          if (isValid) this.beacons.push(ring);
        }
      }
    }
    this.updatePreview();
    this.render();
  }

  private updatePreview() {
    this.preview.clear();
    if (this.hoverIndex < 0 || !this.city || this.eraseMode) return;
    if (this.city.cells[this.hoverIndex]?.kind) return;
    const x = (this.hoverIndex % 6) - 2.5;
    const z = Math.floor(this.hoverIndex / 6) - 2.5;
    const valid = this.validSet.has(this.hoverIndex);
    const ring = new T.Mesh(
      new T.RingGeometry(0.35, 0.47, 4),
      this.mat(valid ? 0xf4b926 : 0xd9534f, 0.9),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.rotation.z = Math.PI / 4;
    ring.position.set(x, 0.08, z);
    this.preview.add(ring);
    if (valid) {
      this.building(this.activeKind, x, z, this.preview, 0.55);
    }
  }

  private hitTest(e: PointerEvent) {
    const b = this.canvas.getBoundingClientRect(),
      point = new T.Vector2(
        ((e.clientX - b.left) / b.width) * 2 - 1,
        (-(e.clientY - b.top) / b.height) * 2 + 1,
      );
    this.ray.setFromCamera(point, this.camera);
    const hit = this.ray.intersectObjects(this.picks)[0];
    return hit ? (hit.object.userData.index as number) : -1;
  }

  private onPointerDown = (e: PointerEvent) => {
    const idx = this.hitTest(e);
    if (idx !== this.hoverIndex) {
      this.hoverIndex = idx;
      this.updatePreview();
      this.render();
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const idx = this.hitTest(e);
    if (idx !== this.hoverIndex) {
      this.hoverIndex = idx;
      this.updatePreview();
      this.render();
    }
  };

  private clearPreview = () => {
    if (this.hoverIndex !== -1) {
      this.hoverIndex = -1;
      this.updatePreview();
      this.render();
    }
  };

  private pick = (e: PointerEvent) => {
    const idx = this.hitTest(e);
    this.hoverIndex = -1;
    this.updatePreview();
    if (idx >= 0) this.onPick(idx);
  };

  rotate() {
    this.rotation = (this.rotation + 1) % 4;
    const angle = Math.PI / 4 + (this.rotation * Math.PI) / 2;
    this.camera.position.set(Math.cos(angle) * 11.5, 10.5, Math.sin(angle) * 11.5);
    this.camera.lookAt(0, -0.35, 0);
    this.render();
  }

  project(index: number) {
    const p = new T.Vector3((index % 6) - 2.5, 0.05, Math.floor(index / 6) - 2.5).project(
        this.camera,
      ),
      b = this.canvas.getBoundingClientRect();
    return { x: b.x + ((p.x + 1) / 2) * b.width, y: b.y + ((1 - p.y) / 2) * b.height };
  }

  resize() {
    const w = this.canvas.clientWidth || 400,
      h = this.canvas.clientHeight || 700;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    if (aspect < 1) {
      this.camera.left = -4.9;
      this.camera.right = 4.9;
      this.camera.top = 4.9 / aspect;
      this.camera.bottom = -4.9 / aspect;
    } else {
      this.camera.left = -4.9 * aspect;
      this.camera.right = 4.9 * aspect;
      this.camera.top = 4.9;
      this.camera.bottom = -4.9;
    }
    this.camera.updateProjectionMatrix();
    this.render();
  }

  private tick = () => {
    if (this.disposed) return;
    if (this.beacons.length) {
      const s = 0.94 + Math.sin(performance.now() * 0.005) * 0.08;
      for (const b of this.beacons) b.scale.set(s, s, 1);
      this.render();
    }
    this.raf = requestAnimationFrame(this.tick);
  };

  private render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.pick);
    this.canvas.removeEventListener('pointerleave', this.clearPreview);
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.scene.clear();
    this.renderer.dispose();
  }
}
