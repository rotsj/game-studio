import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Culling/ray';
import type { Garden } from './game';
import { glaze, marks } from './terraces';
import { makeKit } from './ceramics';

type Pose = {
  base: TransformNode;
  pointer: TransformNode;
  rim: AbstractMesh;
  badge: AbstractMesh | null;
  courses: AbstractMesh[];
  crown?: AbstractMesh;
  mark?: AbstractMesh;
  activeMark?: AbstractMesh;
};
type Motion = {
  node: TransformNode;
  prop: 'angle' | 'height';
  begin: number;
  duration: number;
  from: number;
  to: number;
};
export class GardenView {
  private engine: Engine;
  private scene: Scene;
  private camera: ArcRotateCamera;
  private observer: ResizeObserver;
  private kit = new Map<string, Mesh>();
  private poses: Pose[] = [];
  private motions: Motion[] = [];
  private frame = 0;
  private frozenAt: number | null = null;
  private selected = -1;
  private hint: number | null = null;
  private route: number[] = [];
  private seedPosition: Vector3 | null = null;
  private reduced: boolean;
  private accent: StandardMaterial;
  private hintMat: StandardMaterial;
  private ready = false;
  private previous: Garden | null = null;
  private down: { id: number; x: number; y: number } | null = null;
  private blocked = false;
  private labels = new Map<string, StandardMaterial>();
  constructor(
    readonly canvas: HTMLCanvasElement,
    private garden: Garden,
    private angle: number,
    private onSelect: (i: number) => void,
    low: boolean,
    reduced: boolean,
    onFailure: () => void,
  ) {
    this.reduced = reduced;
    this.engine = new Engine(
      canvas,
      true,
      { alpha: true, preserveDrawingBuffer: true, stencil: false, powerPreference: 'low-power' },
      false,
    );
    this.engine.setHardwareScalingLevel(low ? 1 : 1 / Math.min(devicePixelRatio, 1.65));
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0, 0, 0, 0);
    this.scene.skipPointerMovePicking = true;
    this.scene.skipPointerDownPicking = true;
    this.scene.skipPointerUpPicking = true;
    this.scene.imageProcessingConfiguration.toneMappingEnabled = false;
    this.camera = new ArcRotateCamera('gallery', 0, 0.82, 14, new Vector3(0, 0.64, 0), this.scene);
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    const fill = new HemisphericLight('north window', new Vector3(0, 1, 0), this.scene);
    fill.intensity = 0.78;
    fill.groundColor = Color3.FromHexString('#c4aaa0');
    const sun = new DirectionalLight('gallery window', new Vector3(0.65, -1, 0.48), this.scene);
    sun.intensity = 1.42;
    const clay = low
      ? new StandardMaterial('matte ceramic', this.scene)
      : new PBRMaterial('fired slip', this.scene);
    clay.backFaceCulling = false;
    if (clay instanceof PBRMaterial) {
      clay.metallic = 0;
      clay.roughness = 0.87;
      clay.twoSidedLighting = false;
      clay.albedoTexture = new Texture('./studio/slip.png', this.scene);
      clay.metallicTexture = new Texture('./studio/rough.png', this.scene);
      clay.useRoughnessFromMetallicTextureGreen = true;
      clay.useMetallnessFromMetallicTextureBlue = true;
      clay.bumpTexture = new Texture('./studio/normal.png', this.scene);
      clay.bumpTexture.level = 0.2;
    } else {
      clay.specularColor = Color3.Black();
      clay.diffuseTexture = new Texture('./studio/slip.png', this.scene);
    }
    this.accent = this.ink('selected rim', '#c65d2e');
    this.hintMat = this.ink('hint rim', '#276f63');
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    canvas.onpointerdown = (e) => {
      if (!e.isPrimary || this.down) {
        this.blocked = true;
        this.down = null;
        return;
      }
      this.blocked = false;
      this.down = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    canvas.onpointerleave = canvas.onpointercancel = () => {
      this.down = null;
    };
    canvas.onpointerup = (e) => {
      const down = this.down;
      this.down = null;
      if (
        this.blocked ||
        !down ||
        down.id !== e.pointerId ||
        Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12
      )
        return;
      const rect = canvas.getBoundingClientRect();
      const mesh = this.scene.pick(e.clientX - rect.left, e.clientY - rect.top)?.pickedMesh;
      if (typeof mesh?.metadata?.tile === 'number') this.onSelect(mesh.metadata.tile);
    };
    this.resize();
    void makeKit(this.scene, clay, low)
      .then((kit) => {
        if (this.scene.isDisposed) return;
        this.kit = kit;
        this.construct();
        this.ready = true;
        this.update(this.garden, this.selected, this.angle, this.route, this.hint);
      })
      .catch(() => {
        if (!this.scene.isDisposed) onFailure();
      });
  }
  private ink(name: string, hex: string) {
    const m = new StandardMaterial(name, this.scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.FromHexString(hex);
    m.backFaceCulling = false;
    return m;
  }
  private copy(name: string, i: number, parent: TransformNode, x = 0, y = 0, z = 0, scale = 1) {
    const mesh = this.kit.get(name)!.createInstance(name + '-' + i);
    mesh.parent = parent;
    mesh.position.set(x, y, z);
    mesh.scaling.setAll(scale);
    mesh.metadata = { tile: i };
    mesh.isPickable = true;
    return mesh;
  }
  private badge(text: string, i: number, node: TransformNode) {
    let material = this.labels.get(text);
    if (!material) {
      const texture = new DynamicTexture(
        'porcelain tag',
        { width: 128, height: 72 },
        this.scene,
        false,
      );
      const c = texture.getContext() as CanvasRenderingContext2D;
      c.fillStyle = '#275449';
      c.fillRect(0, 0, 128, 72);
      c.fillStyle = '#fff5d9';
      c.font = 'bold ' + (text.length > 3 ? 37 : 49) + 'px sans-serif';
      c.textAlign = 'center';
      c.fillText(text, 64, 54);
      texture.update();
      material = this.ink('stamp ' + text, '#ffffff');
      material.emissiveTexture = texture;
      material.emissiveColor = Color3.Black();
      this.labels.set(text, material);
    }
    const tag = MeshBuilder.CreatePlane(
      'porcelain tag',
      { width: text.length > 3 ? 0.78 : 0.58, height: 0.31 },
      this.scene,
    );
    tag.parent = node;
    tag.position.set(-0.27, 0.6, 0.27);
    // Symbols remain readable through an arch from its reverse camera aspect.
    tag.renderingGroupId = 1;
    tag.billboardMode = 7;
    tag.material = material;
    tag.metadata = { tile: i };
    return tag;
  }
  private construct() {
    const g = this.garden;
    const root = new TransformNode('presentation', this.scene);
    const shadowTex = new DynamicTexture('contact shadow', 128, this.scene, false);
    const c = shadowTex.getContext();
    const grad = c.createRadialGradient(64, 64, 5, 64, 64, 62);
    grad.addColorStop(0, 'rgba(39,53,42,.49)');
    grad.addColorStop(0.64, 'rgba(50,67,48,.25)');
    grad.addColorStop(1, 'rgba(50,67,48,0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
    shadowTex.update();
    shadowTex.hasAlpha = true;
    const shadow = new StandardMaterial('ambient occlusion', this.scene);
    shadow.disableLighting = true;
    shadow.emissiveColor = Color3.White();
    shadow.diffuseTexture = shadowTex;
    shadow.useAlphaFromDiffuseTexture = true;
    shadow.disableDepthWrite = true;
    const stamp = this.ink('graphite', '#384e44'),
      green = this.ink('celadon route', '#247260');
    for (let i = 0; i < g.directions.length; i++) {
      const column = new TransformNode('terrace ' + (i + 1), this.scene);
      column.parent = root;
      const x = ((i % g.size) - (g.size - 1) / 2) * 1.26,
        z = (Math.floor(i / g.size) - (g.size - 1) / 2) * 1.26;
      column.position.set(x, 0, z);
      const shade = MeshBuilder.CreateGround(
        'footprint',
        { width: 2.06, height: 2.06 },
        this.scene,
      );
      shade.position.set(x + 0.1, -0.01, z + 0.08);
      shade.material = shadow;
      shade.isPickable = false;
      this.copy('foot', i, column);
      const courses = Array.from({ length: 4 }, (_, j) =>
        this.copy('course', i, column, 0, 0.12 + j * 0.2),
      );
      const base = new TransformNode('lid', this.scene);
      base.parent = column;
      this.copy(glaze(g, i), i, base);
      const type = marks(g, i),
        key = type.find((m) => m.id === 'rune'),
        gate = type.find((m) => m.id === 'gate'),
        link = type.find((m) => m.id === 'hinge');
      if (g.portals.some((p) => p.includes(i)))
        this.copy('water-arch', i, base, -0.19, 0.13, 0.17, 1.02);
      if (gate) this.copy('lock-arch', i, base, -0.19, 0.13, 0.2, 0.88);
      if (key) this.copy('talisman', i, base, -0.33, 0.13, 0.12, 0.87);
      if (i === g.end) this.copy('bowl', i, base, 0, 0.13, 0, 1.23);
      if (i === g.start) this.copy('pip', i, base, -0.21, 0.13, -0.2, 1.12);
      let crown: AbstractMesh | undefined;
      const season = [0, 1, 2, 3, 0, 1][Math.floor(g.level / 8)];
      const v = season * 2 + (i % 2);
      if (g.trees.includes(i)) crown = this.copy('plant-0' + v, i, base, 0.24, 0.13, 0.21, 1);
      const decor = 8 + ((i * 3 + Math.floor(g.level / 8) * 5) % 16);
      this.copy('plant-' + String(decor).padStart(2, '0'), i, base, 0.32, 0.13, -0.33, 0.72);
      const pointer = new TransformNode('bearing', this.scene);
      pointer.parent = base;
      pointer.position.y = 0.139;
      let mark: AbstractMesh | undefined, activeMark: AbstractMesh | undefined;
      if (!g.locked[i]) {
        // Shared graphite/celadon templates use the exact same mesh and transform.
        for (const [suffix, mat] of [
          ['graphite', stamp],
          ['route', green],
        ] as const) {
          const id = 'pointer-' + suffix;
          if (!this.kit.has(id)) {
            const template = this.kit.get('pointer')!.clone(id);
            template.material = mat;
            template.isVisible = false;
            this.kit.set(id, template);
          }
          const mesh = this.copy(id, i, pointer);
          if (suffix === 'route') activeMark = mesh;
          else mark = mesh;
        }
      }
      const rim = MeshBuilder.CreateTorus(
        'selection rim',
        { diameter: 1.13, thickness: 0.039, tessellation: 4 },
        this.scene,
      );
      rim.parent = base;
      rim.rotation.y = Math.PI / 4;
      rim.scaling.x = rim.scaling.z = 1.31;
      rim.position.y = 0.15;
      rim.metadata = { tile: i };
      const token = [
        gate?.short,
        key?.short,
        link?.short,
        g.portals.find((p) => p.includes(i))
          ? g.portals.some(([a]) => a === i)
            ? 'IN'
            : 'OUT'
          : '',
      ]
        .filter(Boolean)
        .join('·');
      this.poses.push({
        base,
        pointer,
        rim,
        courses,
        crown,
        mark,
        activeMark,
        badge: token ? this.badge(token, i, base) : null,
      });
    }
  }
  update(g: Garden, selected: number, angle: number, route: number[], hint: number | null) {
    const old = this.previous,
      oldSelected = this.selected;
    this.garden = g;
    this.selected = selected;
    this.angle = angle;
    this.route = route;
    this.hint = hint;
    if (!this.ready) return;
    const now = performance.now();
    const tween = (
      node: TransformNode,
      prop: Motion['prop'],
      from: number,
      to: number,
      delay = 0,
      duration = 180,
    ) => {
      this.motions = this.motions.filter((m) => m.node !== node || m.prop !== prop);
      if (!this.reduced && Math.abs(from - to) > 0.0001)
        this.motions.push({ node, prop, from, to, begin: now + delay, duration });
      else if (prop === 'height') node.position.y = to;
      else node.rotation.y = to;
    };
    for (let i = 0; i < this.poses.length; i++) {
      const p = this.poses[i],
        on = route.includes(i),
        height = 0.12 + (1 + g.heights[i]) * 0.2;
      if (!old || g.heights[i] !== old.heights[i])
        tween(p.base, 'height', old ? p.base.position.y : height, height);
      p.courses.forEach((c, j) => c.setEnabled(j <= g.heights[i]));
      if (!old || g.directions[i] !== old.directions[i]) {
        let to = (-g.directions[i] * Math.PI) / 2;
        if (old) {
          while (to > p.pointer.rotation.y + 0.001) to -= Math.PI * 2;
        }
        tween(
          p.pointer,
          'angle',
          old ? p.pointer.rotation.y : to,
          to,
          selected !== i && g.links.some((group) => group.includes(i) && group.includes(selected))
            ? 60
            : 0,
        );
      }
      p.rim.setEnabled(i === selected || i === hint);
      p.rim.material = i === selected ? this.accent : this.hintMat;
      if (selected === i && oldSelected !== selected) tween(p.rim, 'height', 0.135, 0.19, 0, 120);
      p.mark?.setEnabled(!on);
      p.activeMark?.setEnabled(on);
      if (p.crown) p.crown.scaling.setAll(on ? 1.04 : 0.95);
    }
    this.previous = g;
    this.camera.alpha = -Math.PI * 0.65 + (angle * Math.PI) / 2;
    this.request();
  }
  trace(from: number | null, to: number | null = null, fraction = 0) {
    const root = this.canvas.parentElement;
    if (!root) return;
    const seed = root.querySelector<HTMLElement>('.model-seed');
    if (!seed) return;
    seed.hidden = from === null;
    if (from === null) {
      this.seedPosition = null;
      return;
    }
    const position = (i: number) =>
      new Vector3(
        ((i % this.garden.size) - (this.garden.size - 1) / 2) * 1.26,
        0.43 + (1 + this.garden.heights[i]) * 0.2,
        (Math.floor(i / this.garden.size) - (this.garden.size - 1) / 2) * 1.26,
      );
    this.seedPosition = Vector3.Lerp(
      position(from),
      position(to ?? from),
      this.reduced ? 0 : fraction,
    );
    // Only the seed sprite moves. Reuse the still orthographic field between edits.
    this.place(seed, this.seedPosition);
    const fx = root.querySelector<HTMLElement>('.model-fx');
    if (fx && !fx.hidden) this.place(fx, position(from));
  }
  private place(el: HTMLElement, point: Vector3) {
    const viewport = this.camera.viewport.toGlobal(
      this.canvas.clientWidth,
      this.canvas.clientHeight,
    );
    const screen = Vector3.Project(
      point,
      Matrix.IdentityReadOnly,
      this.scene.getTransformMatrix(),
      viewport,
    );
    el.style.left = this.canvas.offsetLeft + screen.x + 'px';
    el.style.top = this.canvas.offsetTop + screen.y + 'px';
  }

  resize() {
    this.engine.resize();
    const aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    const width = this.garden.size * 1.26 * 0.72 + 0.24;
    const h = Math.max(width / aspect, width * 0.79 + 0.16);
    this.camera.orthoLeft = -h * aspect;
    this.camera.orthoRight = h * aspect;
    this.camera.orthoTop = h;
    this.camera.orthoBottom = -h;
    this.request();
  }
  freeze(paused: boolean) {
    this.down = null;
    if (paused && this.frozenAt === null) {
      this.frozenAt = performance.now();
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    } else if (!paused && this.frozenAt !== null) {
      const elapsed = performance.now() - this.frozenAt;
      this.frozenAt = null;
      this.motions.forEach((m) => (m.begin += elapsed));
      this.request();
    }
  }
  private drawLabels() {
    const scene = this.canvas.parentElement;
    if (!scene || this.selected < 0) return;
    const tag = scene.querySelector<HTMLElement>('.model-tag');
    const pose = this.poses[this.selected];
    if (tag && pose) this.place(tag, pose.base.getAbsolutePosition().add(new Vector3(0, 0.6, 0)));
    const seed = scene.querySelector<HTMLElement>('.model-seed');
    if (seed && this.seedPosition) this.place(seed, this.seedPosition);
  }
  private request() {
    if (this.frame || !this.ready || this.scene.isDisposed || this.frozenAt !== null) return;
    this.frame = requestAnimationFrame((now) => {
      this.frame = 0;
      this.motions = this.motions.filter((m) => {
        const t = Math.max(0, Math.min(1, (now - m.begin) / m.duration)),
          v = m.from + (m.to - m.from) * (1 - (1 - t) ** 3);
        if (m.prop === 'angle') m.node.rotation.y = v;
        else m.node.position.y = v;
        return t < 1;
      });
      this.scene.render();
      this.drawLabels();
      if (this.canvas.dataset.ready !== 'true' && this.scene.isReady()) {
        this.canvas.dataset.ready = 'true';
        this.finishLoadingPlan();
      }
      if (this.motions.length || this.canvas.dataset.ready !== 'true') this.request();
    });
  }
  finishLoadingPlan() {
    const preview = this.canvas.parentElement?.querySelector<HTMLElement>('.loading-plan');
    if (this.canvas.dataset.ready !== 'true' || !preview || preview.dataset.pressed) return;
    const focused = preview.contains(document.activeElement)
      ? (document.activeElement as HTMLElement).dataset.terrace
      : undefined;
    preview.remove();
    if (focused)
      document
        .querySelector<HTMLElement>(`.dock [data-terrace="${focused}"]`)
        ?.focus({ preventScroll: true });
  }
  dispose() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.canvas.onpointerup =
      this.canvas.onpointerdown =
      this.canvas.onpointercancel =
      this.canvas.onpointerleave =
        null;
    this.scene.dispose();
    this.engine.dispose();
  }
}
