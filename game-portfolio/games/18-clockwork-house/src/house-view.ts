import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { gateOpen, type State } from './rules';
const point = (n: number, offset = 0.12) =>
  new Vector3((n % 7) - 3, Math.floor(n / 63) * 2.15 + offset, Math.floor((n % 63) / 7) - 4);
export class HouseView {
  private engine: Engine;
  private scene: Scene;
  private camera: FreeCamera;
  private mats: Record<string, StandardMaterial> = {};
  private staticNodes: TransformNode[] = [];
  private actor: TransformNode;
  private crate: Mesh;
  private gate: Mesh;
  private key: TransformNode;
  private relic: Mesh;
  private lever: Mesh;
  private guards: TransformNode[] = [];
  private marks: Mesh[] = [];
  private room = -1;
  private state?: State;
  private motion = true;
  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      adaptToDeviceRatio: true,
    });
    this.engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, 2));
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.035, 0.14, 0.16, 1);
    this.scene.ambientColor = new Color3(0.28, 0.32, 0.25);
    this.camera = new FreeCamera('cutaway', new Vector3(10, 17, 20), this.scene);
    this.camera.setTarget(new Vector3(0, 0.7, 0));
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    this.camera.minZ = 0.1;
    this.camera.maxZ = 80;
    const sky = new HemisphericLight('window', new Vector3(0, 1, 0), this.scene);
    sky.intensity = 0.85;
    sky.groundColor = new Color3(0.08, 0.18, 0.19);
    const sun = new DirectionalLight('brass-light', new Vector3(-0.4, -1, 0.2), this.scene);
    sun.intensity = 0.9;
    const colors: Record<string, string> = {
      floor: '#426967',
      shadow: '#244d50',
      wall: '#143e45',
      cap: '#347079',
      brass: '#c29745',
      wood: '#8d573a',
      red: '#bf483a',
      coat: '#e2bd45',
      skin: '#d2b490',
      dark: '#102b32',
      white: '#dfd4ac',
      key: '#f3d35f',
      relic: '#ed7959',
      lamp: '#ffce52',
      bridge: '#7b9e91',
    };
    for (const [k, v] of Object.entries(colors)) {
      const m = new StandardMaterial(k, this.scene);
      m.diffuseColor = Color3.FromHexString(v);
      m.specularColor = new Color3(0.08, 0.08, 0.08);
      if (['key', 'relic', 'lamp'].includes(k))
        m.emissiveColor = Color3.FromHexString(v).scale(0.2);
      this.mats[k] = m;
    }
    this.mats.bridge.alpha = 0.67;
    this.actor = this.person('wanderer', 'coat');
    this.crate = this.box('crate', 0.76, 0.72, 0.76, 'wood');
    this.gate = this.box('gate', 0.86, 1.4, 0.18, 'red');
    this.key = new TransformNode('brass-key', this.scene);
    const ring = MeshBuilder.CreateTorus(
      'key-ring',
      { diameter: 0.35, thickness: 0.08, tessellation: 12 },
      this.scene,
    );
    ring.parent = this.key;
    ring.material = this.mats.key;
    ring.rotation.x = Math.PI / 2;
    const shaft = this.box('key-shaft', 0.08, 0.48, 0.08, 'key');
    shaft.parent = this.key;
    shaft.position.y = -0.2;
    const tooth = this.box('key-tooth', 0.2, 0.08, 0.08, 'key');
    tooth.parent = this.key;
    tooth.position.set(0.06, -0.38, 0);
    this.relic = MeshBuilder.CreatePolyhedron('memory', { type: 1, size: 0.25 }, this.scene);
    this.relic.material = this.mats.relic;
    this.lever = this.box('switch', 0.14, 0.55, 0.14, 'brass');
    for (let i = 0; i < 9; i++) {
      const mark = this.box('sightline', 0.9, 0.02, 0.9, 'red');
      mark.visibility = 0.45;
      mark.setEnabled(false);
      this.marks.push(mark);
    }
    this.resize();
    this.engine.runRenderLoop(() => {
      if (this.state) {
        const target = point(this.state.at, 0.43);
        this.actor.position = Vector3.Lerp(this.actor.position, target, this.motion ? 0.28 : 1);
        if (this.motion) {
          this.relic.rotation.y += 0.014;
          this.key.rotation.y += 0.009;
        }
      }
      this.scene.render();
    });
  }
  private box(name: string, w: number, h: number, d: number, mat: string) {
    const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, this.scene);
    m.material = this.mats[mat];
    return m;
  }
  private person(name: string, mat: string) {
    const g = new TransformNode(name, this.scene);
    const body = MeshBuilder.CreateCylinder(
      name + '-cloak',
      { height: 0.67, diameterTop: 0.3, diameterBottom: 0.65, tessellation: 5 },
      this.scene,
    );
    body.parent = g;
    body.material = this.mats[mat];
    const head = MeshBuilder.CreateSphere(
      name + '-head',
      { diameter: 0.32, segments: 4 },
      this.scene,
    );
    head.parent = g;
    head.position.y = 0.47;
    head.material = this.mats.skin;
    const hood = this.box(name + '-hood', 0.4, 0.14, 0.38, mat);
    hood.parent = g;
    hood.position.y = 0.6;
    const lamp = this.box(
      name + '-lantern',
      0.17,
      0.23,
      0.17,
      name === 'wanderer' ? 'lamp' : 'brass',
    );
    lamp.parent = g;
    lamp.position.set(0.35, -0.02, 0);
    return g;
  }
  resize() {
    this.engine.resize();
    const aspect = this.engine.getRenderWidth() / Math.max(1, this.engine.getRenderHeight());
    this.camera.orthoLeft = -5.45;
    this.camera.orthoRight = 5.45;
    this.camera.orthoTop = 5.45 / aspect;
    this.camera.orthoBottom = -5.45 / aspect;
  }
  update(s: State, reduced = false) {
    this.state = s;
    this.motion = !reduced;
    if (s.room.id !== this.room) {
      this.room = s.room.id;
      for (const n of this.staticNodes) n.dispose(false, false);
      this.staticNodes = [];
      for (const g of this.guards) g.dispose(false, false);
      this.guards = [];
      for (let n = 0; n < 63; n++) {
        const open = s.room.open.includes(n);
        const tile = this.box(
          'stone',
          0.98,
          open ? 0.12 : 0.78,
          0.98,
          open ? (s.room.shadows.includes(n) ? 'shadow' : 'floor') : 'wall',
        );
        tile.position = point(n, open ? 0 : 0.3);
        this.staticNodes.push(tile);
        if (!open) {
          const trim = this.box('stone-edge', 0.96, 0.07, 0.96, 'cap');
          trim.position = point(n, 0.73);
          this.staticNodes.push(trim);
        }
      }
      for (const n of s.room.open.filter((n) => n >= 63)) {
        const plank = this.box('upper-walkway', 0.94, 0.12, 0.94, 'bridge');
        plank.position = point(n, 0);
        this.staticNodes.push(plank);
        if (n % 3 === 0) {
          const post = this.box('support', 0.1, 2.12, 0.1, 'brass');
          post.position = point(n, -1.1);
          this.staticNodes.push(post);
        }
      }
      const props: [number, string][] = [
        [s.room.plate, 'brass'],
        [s.room.lever, 'brass'],
        [s.room.bell, 'red'],
        [s.room.lift, 'brass'],
      ];
      for (const [n, mat] of props)
        if (n >= 0) {
          const p = this.box('mechanism', 0.72, n === s.room.bell ? 0.65 : 0.09, 0.72, mat);
          p.position = point(n, n === s.room.bell ? 0.35 : 0.12);
          this.staticNodes.push(p);
        }
      const door = this.box('exit-door', 0.9, 1.6, 0.12, 'dark');
      door.position = point(s.room.exit, 0.82);
      this.staticNodes.push(door);
      for (const x of [-0.5, 0.5]) {
        const frame = this.box('doorframe', 0.1, 1.75, 0.2, 'brass');
        frame.position = point(s.room.exit, 0.87);
        frame.position.x += x;
        this.staticNodes.push(frame);
      }
      const lintel = this.box('doorframe-top', 1.1, 0.13, 0.2, 'brass');
      lintel.position = point(s.room.exit, 1.7);
      this.staticNodes.push(lintel);
      for (const n of s.room.gears) {
        const gear = MeshBuilder.CreateTorus(
          'gear',
          { diameter: 0.7, thickness: 0.12, tessellation: 8 },
          this.scene,
        );
        gear.material = this.mats.red;
        gear.position = point(n, 0.15);
        this.staticNodes.push(gear);
      }
      for (const spec of s.room.guards) {
        const guard = this.person(
          spec.kind,
          spec.kind === 'lantern' ? 'brass' : spec.kind === 'hunter' ? 'red' : 'dark',
        );
        this.guards.push(guard);
      }
      this.actor.position = point(s.at, 0.43);
    }
    this.crate.setEnabled(s.crate >= 0);
    this.crate.position = point(Math.max(0, s.crate), 0.43);
    this.gate.setEnabled(s.room.gate >= 0 && !gateOpen(s));
    this.gate.position = point(s.room.gate, 0.76);
    this.key.setEnabled(!s.key);
    this.key.position = point(s.room.key, 0.65);
    this.relic.setEnabled(!s.relic && s.room.relic >= 0);
    this.relic.position = point(Math.max(0, s.room.relic), 0.53);
    this.lever.setEnabled(s.room.lever >= 0);
    this.lever.position = point(Math.max(0, s.room.lever), 0.43);
    this.lever.rotation.z = s.lever ? 0.65 : -0.65;
    this.mats.lamp.emissiveColor = Color3.FromHexString(s.lamp ? '#ffce52' : '#173c40').scale(
      s.lamp ? 0.7 : 0.1,
    );
    for (const m of this.marks) m.setEnabled(false);
    let at = 0;
    s.guards.forEach((g, i) => {
      this.guards[i].position = point(g.at, 0.43);
      this.guards[i].rotation.y = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][g.facing];
      if (s.room.guards[i].kind === 'listener') return;
      for (let d = 1; d <= 3 && at < 9; d++) {
        const x = (g.at % 7) + [0, 1, 0, -1][g.facing] * d,
          y = Math.floor((g.at % 63) / 7) + [-1, 0, 1, 0][g.facing] * d,
          n = Math.floor(g.at / 63) * 63 + y * 7 + x;
        if (x < 0 || x >= 7 || !s.room.open.includes(n) || (n === s.room.gate && !gateOpen(s)))
          break;
        this.marks[at].position = point(n, 0.14);
        this.marks[at++].setEnabled(true);
      }
    });
  }
  dispose() {
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
  }
}
