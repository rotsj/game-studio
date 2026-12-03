import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Culling/ray';
import '@babylonjs/core/Shaders/default.vertex';
import '@babylonjs/core/Shaders/default.fragment';
import { chapters, type Garden } from './game';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
export class GardenView {
  private engine: Engine;
  private scene: Scene;
  constructor(
    canvas: HTMLCanvasElement,
    g: Garden,
    selected: number,
    angle: number,
    onSelect: (i: number) => void,
    lowQuality: boolean,
    visited: number[] = [],
    hintTile: number | null = null,
  ) {
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, false);
    this.engine.setHardwareScalingLevel(lowQuality ? 1 : 1 / Math.min(devicePixelRatio, 2));
    this.scene = new Scene(this.engine);
    const palette = chapters[Math.floor(g.level / 8)],
      sky = Color3.FromHexString('#f6f1e7');
    this.scene.clearColor = new Color4(sky.r, sky.g, sky.b, 1);
    const camera = new ArcRotateCamera(
      'view',
      -Math.PI / 4 + (angle * Math.PI) / 2,
      Math.PI / 3.2,
      12,
      new Vector3(0, 1, 0),
      this.scene,
    );
    camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const extent = g.size === 5 ? 5.25 : 4.3;
    camera.orthoTop = extent;
    camera.orthoBottom = -extent;
    camera.orthoLeft = -extent * aspect;
    camera.orthoRight = extent * aspect;
    const light = new HemisphericLight('sky', new Vector3(-0.5, 1, 0.3), this.scene);
    light.intensity = 1.15;
    const material = (name: string, color: string) => {
      const m = new StandardMaterial(name, this.scene);
      m.diffuseColor = Color3.FromHexString(color);
      m.specularColor = Color3.Black();
      return m;
    };
    const stone = material('washi terrace', '#ebe2d0'),
      side = material('paper fold shadow', '#d5cbb8'),
      bridge = material('sumi bridge', '#232621'),
      activeBridge = material('matcha route', '#5b8c5a'),
      bark = material('sumi bark', '#232621'),
      leaf = material('sleeping paper leaf', '#d5cbb8'),
      awake = material('matcha awake leaf', '#5b8c5a'),
      selection = material('selected matcha', '#5b8c5a'),
      hintMat = material('persimmon hint', '#d65a47'),
      seed = material('persimmon seed', '#d65a47');
    const sea = MeshBuilder.CreateGround('sea', { width: 200, height: 200 }, this.scene);
    sea.position.y = -0.35;
    sea.material = material('washi sky below', '#f6f1e7');
    const portalMaterial = material('matcha portal', '#5b8c5a'),
      gateMaterial = material('persimmon gate', '#d65a47');
    const marker = (text: string, x: number, y: number, z: number, i: number) => {
      const label = MeshBuilder.CreatePlane(
        'marker-' + i,
        { width: 0.5, height: 0.36 },
        this.scene,
      );
      label.position = new Vector3(x, y, z);
      label.billboardMode = 7;
      label.metadata = { tile: i };
      const tex = new DynamicTexture('label-' + i, { width: 128, height: 96 }, this.scene, false);
      tex.drawText(text, null, 66, 'bold 58px Georgia, serif', '#232621', '#f6f1e7', true);
      const mat = new StandardMaterial('labelmat-' + i, this.scene);
      mat.diffuseTexture = tex;
      mat.emissiveColor = Color3.White();
      mat.disableLighting = true;
      label.material = mat;
    };
    for (let i = 0; i < g.size * g.size; i++) {
      const x = ((i % g.size) - (g.size - 1) / 2) * 1.38,
        z = (Math.floor(i / g.size) - (g.size - 1) / 2) * 1.38,
        y = 0.3 + g.heights[i] * 0.38;
      const p = MeshBuilder.CreateBox(
        `terrace-${i}`,
        { width: 1.17, depth: 1.17, height: y + 0.3 },
        this.scene,
      );
      p.position = new Vector3(x, (y - 0.3) / 2, z);
      p.material = i === selected ? selection : i === hintTile ? hintMat : side;
      p.metadata = { tile: i };
      const top = MeshBuilder.CreateBox(
        `top-${i}`,
        { width: 1.2, depth: 1.2, height: 0.1 },
        this.scene,
      );
      top.position = new Vector3(x, y, z);
      top.material = stone;
      top.metadata = { tile: i };
      if (i === hintTile) {
        const ring = MeshBuilder.CreateTorus(
          `hint-ring-${i}`,
          { diameter: 1.15, thickness: 0.06, tessellation: 4 },
          this.scene,
        );
        ring.position = new Vector3(x, y + 0.08, z);
        ring.rotation.y = Math.PI / 4;
        ring.material = hintMat;
        ring.metadata = { tile: i };
      }
      if (visited.includes(i) && i !== g.start) {
        const pip = MeshBuilder.CreateSphere(
          `path-pip-${i}`,
          { diameter: 0.14, segments: 8 },
          this.scene,
        );
        pip.position = new Vector3(x, y + 0.13, z);
        pip.material = seed;
        pip.metadata = { tile: i };
      }
      if (i !== g.end && !g.portals.some(([a]) => a === i)) {
        const axis = new TransformNode(`hinge-${i}`, this.scene);
        axis.position = new Vector3(x, y + 0.07, z);
        axis.rotation.y = (g.directions[i] * Math.PI) / 2;
        const arm = MeshBuilder.CreateBox(
          `arm-${i}`,
          { width: 0.22, depth: 0.8, height: 0.06 },
          this.scene,
        );
        arm.position.z = -0.28;
        arm.parent = axis;
        arm.material = visited.includes(i) ? activeBridge : bridge;
        arm.metadata = { tile: i };
        const arrow = MeshBuilder.CreateCylinder(
          `tip-${i}`,
          { diameter: 0.3, height: 0.055, tessellation: 3 },
          this.scene,
        );
        arrow.position.z = -0.66;
        arrow.rotation.y = Math.PI;
        arrow.parent = axis;
        arrow.material = visited.includes(i) ? activeBridge : bridge;
        arrow.metadata = { tile: i };
      }
      if (g.locked[i] && i !== g.end) {
        const pin = MeshBuilder.CreateSphere(
          `pin-${i}`,
          { diameter: 0.13, segments: 8 },
          this.scene,
        );
        pin.position = new Vector3(x + 0.4, y + 0.12, z + 0.4);
        pin.material = bark;
      }
      if (g.trees.includes(i)) {
        const trunk = MeshBuilder.CreateCylinder(
          `tree-${i}`,
          { height: 0.45, diameter: 0.08, tessellation: 6 },
          this.scene,
        );
        trunk.position = new Vector3(x + 0.25, y + 0.28, z + 0.12);
        trunk.material = bark;
        const crown = MeshBuilder.CreateIcoSphere(
          `leaves-${i}`,
          { radius: 0.32, subdivisions: 1 },
          this.scene,
        );
        crown.position = new Vector3(x + 0.25, y + 0.62, z + 0.12);
        crown.scaling.y = 1.3;
        crown.material = visited.includes(i) ? awake : leaf;
      }
      const portalIndex = g.portals.findIndex((p) => p.includes(i)),
        gate = g.gates.find(([j]) => j === i),
        key = g.keys.find(([j]) => j === i),
        link = g.links.findIndex((p) => p.includes(i));
      if (portalIndex >= 0 || gate) {
        const ring = MeshBuilder.CreateTorus(
          'arch-' + i,
          { diameter: 0.68, thickness: 0.13, tessellation: 24 },
          this.scene,
        );
        ring.rotation.x = Math.PI / 2;
        ring.position = new Vector3(x - 0.15, y + 0.43, z + 0.1);
        ring.material = gate ? gateMaterial : portalMaterial;
        ring.metadata = { tile: i };
        marker(
          gate ? 'G' + gate[1] : g.portals[portalIndex][0] === i ? 'IN' : 'OUT',
          x - 0.15,
          y + 1,
          z,
          i,
        );
      }
      if (key) {
        const rune = MeshBuilder.CreatePolyhedron('rune-' + i, { type: 1, size: 0.15 }, this.scene);
        rune.position = new Vector3(x - 0.3, y + 0.25, z - 0.25);
        rune.material = gateMaterial;
        marker('K' + key[1], x - 0.3, y + 0.68, z - 0.25, i);
      }
      if (link >= 0) marker(String.fromCharCode(65 + link), x + 0.35, y + 0.3, z + 0.35, i);
      if (g.lifts.includes(i)) {
        const base = MeshBuilder.CreateBox(
          'lift-' + i,
          { width: 1.27, depth: 1.27, height: 0.12 },
          this.scene,
        );
        base.position = new Vector3(x, 0.01, z);
        base.material = portalMaterial;
        base.metadata = { tile: i };
        marker('↥', x - 0.4, y + 0.3, z + 0.4, i);
      }
      if (i === g.start) {
        const orb = MeshBuilder.CreateSphere('seed', { diameter: 0.23, segments: 10 }, this.scene);
        orb.position = new Vector3(x - 0.2, y + 0.22, z + 0.25);
        orb.material = seed;
      }
      if (i === g.end) {
        const gate = MeshBuilder.CreateTorus(
          'home',
          { diameter: 0.55, thickness: 0.08, tessellation: 20 },
          this.scene,
        );
        gate.position = new Vector3(x, y + 0.1, z);
        gate.material = awake;
      }
    }
    this.scene.onPointerObservable.add(() => {
      const pick = this.scene.pick(this.scene.pointerX, this.scene.pointerY);
      if (pick?.hit && typeof pick.pickedMesh?.metadata?.tile === 'number')
        onSelect(pick.pickedMesh.metadata.tile);
    }, 1);
    this.engine.resize();
    let frames = 0;
    this.engine.runRenderLoop(() => {
      if (this.scene.isDisposed) return;
      this.scene.render();
      if (this.scene.isReady() && ++frames >= 2) {
        canvas.dataset.ready = 'true';
        this.engine.stopRenderLoop();
      }
    });
  }
  resize() {
    this.engine.resize();
    if (this.scene.isReady()) this.scene.render();
  }
  dispose() {
    this.scene.dispose();
    this.engine.dispose();
  }
}
