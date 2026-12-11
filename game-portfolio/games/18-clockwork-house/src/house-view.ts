import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Material } from '@babylonjs/core/Materials/material';
import { loadCabinet } from './cabinet';
import { type State } from './rules';
import { Figures, position } from './figures';

const wingColors = [
  '#bacdc8',
  '#e0bc99',
  '#b8c2de',
  '#a2c6c1',
  '#c4b1ce',
  '#b8b8ce',
];

export class HouseView {
  private engine: Engine;
  private figures: Figures;
  private plateDirty = true;
  private frame = 0;
  private scene: Scene;
  private camera: FreeCamera;
  private templates = new Map<string, Mesh>();
  private materials = new Map<string, StandardMaterial>();
  private floor: StandardMaterial;
  private architecture: Mesh[] = [];
  private deckMaterial: StandardMaterial;
  private lastContextLoss: () => void;
  private last?: State;
  private activeRoom = -1;
  private reduced = false;

  private disposed = false;
  private observer: ResizeObserver;

  constructor(
    private canvas: HTMLCanvasElement,
    failed: () => void,
    private presented?: () => void,
  ) {
    this.engine = new Engine(
      canvas,
      true,
      { stencil: false, alpha: true, preserveDrawingBuffer: true },
      false,
    );
    this.figures = new Figures(canvas);
    this.engine.setHardwareScalingLevel(1 / Math.min(2, devicePixelRatio || 1));
    this.scene = new Scene(this.engine);
    this.scene.useRightHandedSystem = true;
    this.scene.clearColor = new Color4(0, 0, 0, 0);
    this.scene.ambientColor = new Color3(0.13, 0.14, 0.18);
    this.scene.skipPointerMovePicking = true;
    this.camera = new FreeCamera(
      'cabinet camera',
      new Vector3(5, 15, 16),
      this.scene,
    );
    this.camera.setTarget(new Vector3(0, 0.58, -0.12));
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    const sky = new HemisphericLight(
      'window light',
      new Vector3(-0.2, 1, -0.15),
      this.scene,
    );
    sky.intensity = 0.9;
    sky.groundColor = Color3.FromHexString('#706781');
    const sun = new DirectionalLight(
      'window reflection',
      new Vector3(0.45, -1, -0.5),
      this.scene,
    );
    sun.intensity = 0.69;
    sun.diffuse = Color3.FromHexString('#ffe5bd');
    this.floor = new StandardMaterial('oiled parquet', this.scene);
    this.floor.diffuseTexture = new Texture(
      './atelier/walnut-finish.webp',
      this.scene,
    );
    this.floor.specularColor = new Color3(0.13, 0.1, 0.065);
    this.floor.specularPower = 44;
    this.deckMaterial = this.mat('#e8ecf1');
    this.lastContextLoss = () => {
      queueMicrotask(() => {
        if (!this.disposed) failed();
      });
    };
    canvas.addEventListener('webglcontextlost', this.lastContextLoss);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    void Promise.all([loadCabinet(), this.figures.ready()])
      .then(([kit]) => {
        if (this.disposed) return;
        for (const [name, data] of kit) {
          const m = new Mesh(name, this.scene);
          data.applyToMesh(m);
          m.material = this.mat('#ffffff');
          m.setEnabled(false);
          this.templates.set(name, m);
        }
        if (this.last) this.update(this.last, this.reduced);
      })
      .catch(() => {
        if (!this.disposed) failed();
      });
    this.scene.onDataLoadedObservable.add(() => {
      this.plateDirty = true;
      this.schedule();
    });
  }
  private schedule() {
    if (this.disposed || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (this.disposed || !this.canvas.clientWidth) return;
      if (this.plateDirty) {
        this.engine.beginFrame();
        this.scene.render();
        this.engine.endFrame();
        this.plateDirty = false;
        if (this.presented && this.canvas.dataset.ready === 'true') {
          const presented = this.presented;
          this.presented = undefined;
          presented();
        }
      }
      const width = this.canvas.width,
        height = this.canvas.height;
      const viewport = this.camera.viewport.toGlobal(width, height);
      const transform = this.scene.getTransformMatrix();
      this.figures.draw(
        (p) => Vector3.Project(p, Matrix.IdentityReadOnly, transform, viewport),
        width / (2 * this.camera.orthoRight!),
      );
      if (this.figures.animating) this.schedule();
    });
  }
  private mat(hex: string) {
    const key = hex;
    let mat = this.materials.get(key);
    if (!mat) {
      mat = new StandardMaterial(key, this.scene);
      mat.diffuseColor = Color3.FromHexString(hex);
      mat.specularColor = new Color3(0.1, 0.09, 0.08);
      mat.ambientColor = new Color3(0.35, 0.34, 0.35);
      mat.backFaceCulling = false;
      this.materials.set(key, mat);
    }
    return mat;
  }
  private model(kind: string, p: Vector3) {
    const m = this.templates.get(kind)!.clone(kind, null, true)!;
    m.position.copyFrom(p);
    m.setEnabled(true);
    return m;
  }
  private box(
    name: string,
    w: number,
    h: number,
    d: number,
    p: Vector3,
    mat: Material,
  ) {
    const m = MeshBuilder.CreateBox(
      name,
      { width: w, height: h, depth: d },
      this.scene,
    );
    m.material = mat;
    m.position.copyFrom(p);
    return m;
  }
  resize() {
    if (!this.canvas.clientWidth) return;
    this.engine.resize();
    this.plateDirty = true;
    const ratio =
      this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    const width = Math.max(5.52, 4.78 * ratio);
    this.camera.orthoLeft = -width;
    this.camera.orthoRight = width;
    this.camera.orthoTop = width / ratio;
    this.camera.orthoBottom = -width / ratio;
    this.figures.resize(this.canvas.width, this.canvas.height);
    this.schedule();
  }
  private build(s: State) {
    this.architecture.forEach((m) => m.dispose());
    this.architecture = [];
    const staticByMaterial = new Map<Material, Mesh[]>();
    const place = (m: Mesh) => {
      const group = staticByMaterial.get(m.material!) ?? [];
      group.push(m);
      staticByMaterial.set(m.material!, group);
      return m;
    };
    const board = (w: number, h: number, d: number, y: number, color: string) =>
      place(
        this.box(
          'turned walnut case',
          w,
          h,
          d,
          new Vector3(0, y, 0),
          this.mat(color),
        ),
      );
    board(7.7, 0.23, 9.73, -0.49, '#31242a');
    board(7.89, 0.1, 9.9, -0.34, '#c49358');
    board(7.74, 0.22, 9.75, -0.19, '#754a37');
    board(7.65, 0.055, 9.65, -0.06, '#d7aa69');
    board(7.5, 0.065, 9.5, -0.01, '#493747');
    this.floor.diffuseColor = Color3.FromHexString(wingColors[s.room.wing]);
    for (let n = 0; n < 63; n++) {
      if (!s.room.open.includes(n)) {
        const block = place(this.model('dado', position(n, 0.02)));
        // A low front rail and an open side leave figures visible from the fixed camera.
        if (n < 7 || n % 7 === 0 || n % 7 === 6 || n >= 56)
          block.scaling.y = 0.67;
      } else {
        const shade = s.room.shadows.includes(n);
        place(
          this.box(
            'floor',
            0.975,
            0.11,
            0.975,
            position(n, 0.035),
            shade ? this.mat('#465965') : this.floor,
          ),
        );
        if (shade)
          place(
            this.box(
              'shadow inlay',
              0.82,
              0.012,
              0.82,
              position(n, 0.097),
              this.mat('#667881'),
            ),
          );
      }
    }
    for (let col = 0; col < 7; col++) {
      place(this.model('rail', new Vector3(col - 3, 0.12, 4.36)));
    }
    for (const x of [-3.34, 3.34])
      place(this.model('sconce', new Vector3(x, 0.2, 4.27)));
    for (let k = 0; k < 4; k++) {
      const n = 7 * (2 + k);
      const casing = place(this.model('rail', position(n, 0.23)));
      casing.rotation.y = Math.PI / 2;
    }
    for (let col = 0; col < 7; col++) {
      const group = ['sapphire', 'amber', 'opal'];
      const glass = group[(col + s.room.wing + Math.floor(s.room.id / 2)) % 3];
      const module =
        (col === 1 || col === 5) && s.room.id > 0
          ? ['pipes', 'organ', 'library'][
              (s.room.wing + col + Math.floor(s.room.id / 3)) % 3
            ]
          : 'window-' + glass;
      place(this.model(module, new Vector3(col - 3, 0.14, -4.43)));
    }
    const clockCol = [0, -1, 1][s.room.id % 3];
    place(this.model('pendulum', new Vector3(clockCol, 0.8, -4.2)));
    // Two short returns form the cutaway instead of masking the front corridor.
    for (let i = 0; i < 2; i++) {
      const win = place(
        this.model(
          'window-' + (i ? 'sapphire' : 'amber'),
          new Vector3(-3.43, 0.15, -3.85 + i),
        ),
      );
      win.rotation.y = Math.PI / 2;
      win.scaling.y = 0.86;
    }
    for (const n of new Set(s.room.open.filter((n) => n >= 63))) {
      const deck = this.model('catwalk', position(n, 0));
      deck.material = this.deckMaterial;
      place(deck);
      if (n % 3 === 0)
        place(
          this.box(
            'bridge pier',
            0.075,
            1.58,
            0.075,
            position(n, -0.77),
            this.mat('#a68257'),
          ),
        );
    }
    if (s.room.lift >= 0) {
      place(this.model('lift', position(s.room.lift)));
      place(this.model('stair', position(s.room.lift + 63)));
    }
    for (const [kind, tile] of [
      ['plate', s.room.plate],
      ['bell', s.room.bell],
    ] as const)
      if (tile >= 0) place(this.model(kind, position(tile)));
    for (const n of s.room.gears) place(this.model('gear', position(n)));
    for (const meshes of staticByMaterial.values()) {
      const batch = Mesh.MergeMeshes(meshes, true, true);
      if (batch) {
        batch.freezeWorldMatrix();
        this.architecture.push(batch);
      }
    }
    this.activeRoom = s.room.id;
    const roomId = s.room.id;
    this.scene.executeWhenReady(() => {
      if (!this.disposed && this.activeRoom === roomId) {
        this.plateDirty = true;
        this.canvas.dataset.ready = 'true';
        this.schedule();
      }
    });
  }
  setOnboardingHint(tile: number) {
    this.figures.setHint(tile);
    this.schedule();
  }
  setPreview(
    tile: number,
    danger = false,
    crate = -1,
    sight: Iterable<number> = [],
  ) {
    this.figures.setPreview(tile, danger, crate, sight);
    this.schedule();
  }
  update(s: State, reduced = false) {
    this.last = s;
    this.reduced = reduced;
    if (!this.templates.size) return;
    if (s.room.id !== this.activeRoom) {
      this.canvas.dataset.ready = 'false';
      this.build(s);
      this.plateDirty = true;
    }
    const deckAlpha = s.at < 63 ? 0.39 : 1;
    if (this.deckMaterial.alpha !== deckAlpha) {
      this.deckMaterial.alpha = deckAlpha;
      this.plateDirty = true;
    }
    this.figures.update(s, reduced);
    this.canvas.dataset.beat = String(s.turn);
    this.canvas.dataset.courier = String(s.at);
    this.canvas.dataset.guards = s.guards
      .map((g) => g.at + '/' + g.facing)
      .join(',');
    this.canvas.dataset.status = s.status;
    this.schedule();
  }
  dispose() {
    this.disposed = true;
    this.canvas.removeEventListener('webglcontextlost', this.lastContextLoss);
    this.observer.disconnect();
    cancelAnimationFrame(this.frame);
    this.scene.dispose();
    this.engine.dispose();
    this.figures.surface.remove();
  }
}
