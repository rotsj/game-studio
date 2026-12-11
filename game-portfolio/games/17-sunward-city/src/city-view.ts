import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SCENARIOS, type City, type Kind } from './city';
import { art, bindParcels, dressing, network, neighbors, pigments, terrains } from './maquette';

const loader = new GLTFLoader();
const kits = new Map<string, Promise<T.BufferGeometry>>();
const loaded = new Map<string, T.BufferGeometry>();
const landmarks = new Set(['wind', 'hotel', 'tower', 'port', 'water']);
const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
const ghostMaterial = material.clone();
ghostMaterial.transparent = true;
ghostMaterial.opacity = 0.64;
ghostMaterial.depthWrite = false;
const unit = new T.BoxGeometry(1, 1, 1);
const cap = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const decal = new T.RingGeometry(0.425, 0.465, 4)
  .rotateZ(Math.PI / 4)
  .scale(1.43, 1.43, 1)
  .rotateX(-Math.PI / 2);
const textures = new Map<number, T.MeshBasicMaterial>();
const solids = new Map<string, T.MeshBasicMaterial>();
function paint(color: string) {
  if (!solids.has(color)) solids.set(color, new T.MeshBasicMaterial({ color }));
  return solids.get(color)!;
}
function kit(name: string) {
  if (!kits.has(name))
    kits.set(
      name,
      loader
        .loadAsync(art('models/' + name + '.glb'))
        .then((gltf) => {
          const mesh = gltf.scene.getObjectByName(name.replace('-lod', '')) as T.Mesh;
          loaded.set(name, mesh.geometry);
          return mesh.geometry;
        })
        .catch((e: unknown) => {
          kits.delete(name);
          throw e;
        }),
    );
  return kits.get(name)!;
}
type Batch = {
  geometry: T.BufferGeometry;
  material: T.Material;
  poses: T.Matrix4[];
  colors: T.Color[];
};
export class CityView {
  private renderer: T.WebGLRenderer;
  private camera = new T.OrthographicCamera(-4.9, 4.9, 4.9, -4.9, 0.1, 70);
  private scene = new T.Scene();
  private world = new T.Group();
  private preview = new T.Group();
  private markers = new T.Group();
  private ray = new T.Raycaster();
  private picks: T.Mesh[] = [];
  private parcels: T.Group[] = [];
  private rotation = 0;
  private revision = 0;
  private frame = 0;
  private hover = -1;
  private city?: City;
  private active: Kind = 'road';
  private erase = false;
  private valid = new Set<number>();
  private lived = false;
  private anim?: { index: number; start: number };
  private cleanup: () => void;
  private drawnWidth = 0;
  private drawnHeight = 0;
  private prevFingerprint = '';
  private batches = new Map<string, Batch>();
  private pendingModels = 0;
  private detailMesh?: T.Mesh;
  constructor(
    private canvas: HTMLCanvasElement,
    onPick: (index: number) => void,
    private onPreview: (i: number) => void,
    private reduced: () => boolean,
  ) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setClearColor(0, 0);
    canvas.dataset.renderer = 'webgl';
    this.scene.add(this.world, this.markers, this.preview);
    this.camera.position.set(7.8, 10.5, 9.5);
    this.camera.lookAt(0, -0.35, 0);
    for (let i = 0; i < 36; i++) {
      const target = new T.Mesh(unit);
      target.scale.set(0.98, 0.08, 0.98);
      target.position.set((i % 6) - 2.5, -0.04, Math.floor(i / 6) - 2.5);
      target.updateMatrixWorld();
      target.userData.index = i;
      this.picks.push(target);
    }
    this.cleanup = bindParcels(
      canvas,
      (e) => this.hit(e),
      (i) => this.showPreview(i),
      onPick,
    );
    this.resize();
  }
  private draw = () => {
    if (!this.lived && this.canvas.isConnected) this.renderer.render(this.scene, this.camera);
  };
  private batch(
    id: string,
    geometry: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color?: string,
  ) {
    if (!this.batches.has(id)) this.batches.set(id, { geometry, material: mat, poses: [], colors: [] });
    const matrix = new T.Matrix4().makeScale(w, h, d);
    matrix.setPosition(x, y, z);
    const batch = this.batches.get(id)!;
    batch.poses.push(matrix);
    if (color) batch.colors.push(new T.Color(color));
  }
  private block(x: number, y: number, z: number, w: number, h: number, d: number, c: string) {
    this.batch('masonry', unit, paint('#ffffff'), x, y, z, w, h, d, c);
  }
  private object(name: string, parent: T.Group, x: number, z: number, scale: number, ghost = false) {
    const revision = this.revision;
    const asset = ghost && landmarks.has(name) ? name + '-lod' : name;
    const mount = (geometry: T.BufferGeometry) => {
      if (this.lived || revision !== this.revision || !parent.parent) return;
      const model = new T.Mesh(geometry, ghost ? ghostMaterial : material);
      model.position.set(x, 0.012, z);
      model.scale.setScalar(scale);
      parent.add(model);
    };
    const ready = loaded.get(asset);
    if (ready) {
      mount(ready);
      return;
    }
    if (!ghost) this.pendingModels++;
    void kit(asset)
      .then((g) => {
        mount(g);
      })
      .catch(() => {})
      .finally(() => {
        if (revision !== this.revision) return;
        if (!ghost) this.pendingModels--;
        this.schedule();
      });
  }
  private joinOccupiedParcels() {
    if (this.detailMesh || this.pendingModels || this.anim) return;
    this.world.updateMatrixWorld(true);
    const sources: T.Mesh[] = [];
    for (const parcel of this.parcels) {
      parcel.traverse((child) => {
        if (child instanceof T.Mesh) sources.push(child);
      });
    }
    if (!sources.length) return;
    // The diorama stays static until a lot changes. Render its colored faces in one draw.
    const pieces = sources.map((mesh) => mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
    const combined = mergeGeometries(pieces);
    pieces.forEach((g) => g.dispose());
    if (!combined) return;
    sources.forEach((mesh) => (mesh.visible = false));
    this.detailMesh = new T.Mesh(combined, material);
    this.world.add(this.detailMesh);
  }
  private schedule = () => {
    if (this.frame || this.lived) return;
    this.frame = requestAnimationFrame((t) => {
      this.frame = 0;
      if (this.anim) {
        const p = Math.min(1, (t - this.anim.start) / 300);
        this.parcels[this.anim.index].scale.y = 0.04 + 0.96 * (1 - (1 - p) ** 3);
        if (p < 1) this.schedule();
        else this.anim = undefined;
      }
      this.joinOccupiedParcels();
      this.draw();
    });
  };
  update(c: City, selected = -1, active: Kind = 'road', erase = false) {
    const old = this.city;
    this.city = c;
    this.active = active;
    this.erase = erase;
    const net = network(c, active, erase);
    this.valid = net.legal;
    this.markers.clear();
    for (let i = 0; i < 36; i++) {
      if (i !== selected && !net.legal.has(i) && i !== net.entrance) continue;
      const color =
        i === selected ? '#a64727' : erase ? '#b84d36' : i === net.entrance ? '#ffe5a0' : '#efe2ad';
      const mark = new T.Mesh(decal, paint(color));
      mark.position.set((i % 6) - 2.5, 0.067, Math.floor(i / 6) - 2.5);
      this.markers.add(mark);
    }
    const fingerprint = JSON.stringify([c.scenario, c.cells]);
    if (fingerprint === this.prevFingerprint) {
      this.schedule();
      return;
    }
    this.prevFingerprint = fingerprint;
    this.revision++;
    this.pendingModels = 0;
    this.detailMesh?.geometry.dispose();
    this.detailMesh = undefined;
    this.world.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    this.world.clear();
    this.batches.clear();
    this.parcels = [];
    this.anim = undefined;
    // Submerged courses, wave ledges and dock piles ground the island in the bay.
    this.block(0, -0.43, 0, 6.27, 0.12, 6.27, '#729f90');
    this.block(0, -0.365, 0, 6.18, 0.024, 6.18, '#b3c5a5');
    this.block(0, -0.27, 0, 6.12, 0.28, 6.12, '#b49573');
    const entry = (SCENARIOS[c.scenario].entrance % 6) - 2.5;
    for (let n = 0; n < 6; n++)
      this.block(entry, -0.11, 3.06 + n * 0.067, 0.43, 0.09, 0.062, n % 2 ? '#b59868' : '#c6ad7c');
    for (const dx of [-0.235, 0.235])
      for (const dz of [3.05, 3.39]) this.block(entry + dx, -0.175, dz, 0.054, 0.43, 0.054, '#8e744e');
    this.block(entry - 0.235, 0.105, 3.38, 0.064, 0.13, 0.06, '#cf6c40');
    this.block(0, -0.12, 0, 6.1, 0.09, 6.1, '#e3ce9f');
    this.block(0, -0.059, 0, 6.04, 0.049, 6.04, '#92866b');
    for (let q = 0; q < 18; q++) {
      const a = q / 3 - 2.83;
      for (const side of [-1, 1]) {
        this.block(a, -0.267, side * 3.068, 0.274, 0.115, 0.021, q % 3 ? '#c5ad89' : '#d6bd94');
        this.block(side * 3.068, -0.267, a, 0.021, 0.115, 0.274, q % 3 ? '#ac9377' : '#bdab8b');
      }
    }
    c.cells.forEach((cell, i) => {
      const x = (i % 6) - 2.5,
        z = Math.floor(i / 6) - 2.5,
        t = cell.terrain ?? 'land',
        page = terrains.indexOf(t);
      if (!textures.has(page)) {
        const tex = new T.TextureLoader().load(art('terrain-' + page + '.webp'), this.schedule);
        tex.colorSpace = T.SRGBColorSpace;
        textures.set(page, new T.MeshBasicMaterial({ map: tex, color: 0xffffff }));
      }
      this.batch('base', cap, paint('#ffffff'), x, -0.013, z, 0.973, 1, 0.973, pigments[page]);
      this.batch('terrain' + page, cap, textures.get(page)!, x, 0, z, 0.962, 1, 0.962);
      const parcel = new T.Group();
      parcel.position.set(x, 0, z);
      this.parcels.push(parcel);
      this.world.add(parcel);
      if (cell.kind) {
        if (cell.kind !== 'road') this.block(x + 0.055, 0.009, z + 0.06, 0.84, 0.009, 0.78, '#9b9e7b');
        this.object(cell.kind, parcel, 0, 0, 1);
        if (old && !old.cells[i].kind && !this.reduced()) {
          this.anim = { index: i, start: performance.now() };
          parcel.scale.y = 0.04;
        }
        if (cell.kind === 'road') {
          const line = net.roads.has(i) ? '#edcf83' : '#b9654c';
          this.block(x, 0.058, z, 0.115, 0.012, 0.115, line);
          for (const j of neighbors(i)) {
            if (!c.cells[j].kind) continue;
            const dx = (j % 6) - (i % 6),
              dz = Math.floor(j / 6) - Math.floor(i / 6);
            this.block(
              x + dx * 0.27,
              0.045,
              z + dz * 0.27,
              dx ? 0.55 : 0.35,
              0.055,
              dz ? 0.55 : 0.35,
              '#898777',
            );
            this.block(
              x + dx * 0.27,
              0.078,
              z + dz * 0.27,
              dx ? 0.53 : 0.043,
              0.006,
              dz ? 0.53 : 0.043,
              line,
            );
          }
        }
      } else {
        const prop = dressing(t, i, SCENARIOS[c.scenario].family);
        if (prop) {
          const dx = ((i % 3) - 1) * 0.18,
            dz = (((i * 3) % 5) - 2) * 0.1;
          this.object(prop, parcel, dx, dz, t === 'land' ? 1.02 : 1.04);
          if (t === 'land' && i % 4 === 0) this.object('shrub', parcel, dx + 0.14, dz + 0.13, 0.8);
        }
      }
    });
    this.batches.forEach(({ geometry, material, poses, colors }) => {
      const batch = new T.InstancedMesh(geometry, material, poses.length);
      poses.forEach((m, i) => batch.setMatrixAt(i, m));
      colors.forEach((color, i) => batch.setColorAt(i, color));
      this.world.add(batch);
    });
    this.schedule();
  }
  private hit(e: PointerEvent) {
    const b = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(
      new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2),
      this.camera,
    );
    const hit = this.ray.intersectObjects(this.picks)[0];
    return hit ? Number(hit.object.userData.index) : -1;
  }
  private showPreview(i: number) {
    if (this.hover === i) return;
    this.hover = i;
    this.preview.clear();
    this.onPreview(i);
    if (i >= 0) {
      const x = (i % 6) - 2.5,
        z = Math.floor(i / 6) - 2.5,
        valid = this.valid.has(i);
      const border = new T.Mesh(decal, paint(valid ? '#fff5b3' : '#d14e32'));
      border.position.set(x, 0.085, z);
      this.preview.add(border);
      if (!this.erase && !this.city?.cells[i].kind) {
        const group = new T.Group();
        this.preview.add(group);
        this.object(this.active, group, x, z, 1, true);
      }
    }
    this.schedule();
  }
  rotate() {
    this.rotation = (this.rotation + 1) % 4;
    this.camera.position.set(7.8, 10.5, 9.5);
    this.camera.position.applyAxisAngle(new T.Vector3(0, 1, 0), (-this.rotation * Math.PI) / 2);
    this.camera.lookAt(0, -0.35, 0);
    this.draw();
  }
  project(index: number, r = this.canvas.getBoundingClientRect()) {
    const v = new T.Vector3((index % 6) - 2.5, 0.05, Math.floor(index / 6) - 2.5).project(this.camera);
    return { x: r.x + ((v.x + 1) * r.width) / 2, y: r.y + ((1 - v.y) * r.height) / 2 };
  }
  resize() {
    const w = this.canvas.clientWidth || 390,
      h = this.canvas.clientHeight || 390;
    if (w === this.drawnWidth && h === this.drawnHeight) return;
    this.drawnWidth = w;
    this.drawnHeight = h;
    this.renderer.setSize(w, h, false);
    const aspect = w / h,
      span = 4.82;
    this.camera.left = -span * Math.max(aspect, 1);
    this.camera.right = -this.camera.left;
    this.camera.top = span / Math.min(aspect, 1);
    this.camera.bottom = -this.camera.top;
    this.camera.updateProjectionMatrix();
    this.draw();
  }
  dispose() {
    this.lived = true;
    this.cleanup();
    cancelAnimationFrame(this.frame);
    this.detailMesh?.geometry.dispose();
    this.world.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    this.picks.forEach((m) => (m.material as T.Material).dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.scene.clear();
  }
}
