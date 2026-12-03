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
import { gateOpen, sightlineTiles, type State } from './rules';

const point = (n: number, offset = 0.12) =>
  new Vector3((n % 7) - 3, Math.floor(n / 63) * 2.15 + offset, Math.floor((n % 63) / 7) - 4);

/**
 * Brass Horology & Verdigris Velvet 3D dollhouse renderer.
 * Uses only the 5-color hex LUT (#141d1c, #212f2d, #f2e7d0, #d49a3a, #c94438)
 * and tonal material shading for clear figure-ground separation.
 */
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
  private previewRing: Mesh;
  private hintRing: Mesh;
  private cratePreview: Mesh;
  private room = -1;
  private state?: State;
  private motion = true;
  private pulseTime = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      adaptToDeviceRatio: true,
    });
    this.engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, 2));
    this.scene = new Scene(this.engine);
    // BG: #141d1c (Automaton slate)
    this.scene.clearColor = new Color4(0.078, 0.114, 0.11, 1);
    this.scene.ambientColor = new Color3(0.22, 0.26, 0.25);

    this.camera = new FreeCamera('cutaway', new Vector3(10, 17, 20), this.scene);
    this.camera.setTarget(new Vector3(0, 0.7, 0));
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    this.camera.minZ = 0.1;
    this.camera.maxZ = 80;

    const sky = new HemisphericLight('window', new Vector3(0, 1, 0), this.scene);
    sky.intensity = 0.85;
    sky.groundColor = new Color3(0.078, 0.114, 0.11);

    const sun = new DirectionalLight('brass-light', new Vector3(-0.4, -1, 0.2), this.scene);
    sun.intensity = 0.95;

    // Strict 5-Color Hex LUT mapped to 3D surface materials
    const colors: Record<string, string> = {
      floor: '#212f2d',
      shadow: '#141d1c',
      wall: '#141d1c',
      cap: '#d49a3a',
      brass: '#d49a3a',
      wood: '#d49a3a',
      red: '#c94438',
      coat: '#d49a3a',
      skin: '#f2e7d0',
      dark: '#141d1c',
      white: '#f2e7d0',
      key: '#d49a3a',
      relic: '#f2e7d0',
      lamp: '#f2e7d0',
      bridge: '#212f2d',
    };
    for (const [k, v] of Object.entries(colors)) {
      const m = new StandardMaterial(k, this.scene);
      m.diffuseColor = Color3.FromHexString(v);
      m.specularColor = new Color3(0.06, 0.06, 0.06);
      if (k === 'floor') m.emissiveColor = Color3.FromHexString('#212f2d').scale(0.42);
      if (k === 'cap') m.diffuseColor = Color3.FromHexString('#212f2d');
      if (k === 'cap') m.emissiveColor = Color3.FromHexString('#d49a3a').scale(0.14);
      if (k === 'wood') m.emissiveColor = Color3.FromHexString('#d49a3a').scale(0.1);
      if (['key', 'relic', 'lamp', 'brass'].includes(k)) {
        m.emissiveColor = Color3.FromHexString(v).scale(0.25);
      }
      if (k === 'red') m.emissiveColor = Color3.FromHexString('#c94438').scale(0.28);
      this.mats[k] = m;
    }
    this.mats.bridge.alpha = 0.72;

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
      const mark = this.box('sightline', 0.9, 0.03, 0.9, 'red');
      mark.visibility = 0.52;
      mark.setEnabled(false);
      this.marks.push(mark);
    }

    // Diegetic onboarding target ring (pulsing brass torus)
    this.hintRing = MeshBuilder.CreateTorus(
      'hint-ring',
      { diameter: 0.76, thickness: 0.07, tessellation: 20 },
      this.scene,
    );
    this.hintRing.material = this.mats.brass;
    this.hintRing.setEnabled(false);

    // Live pointerdown preview ring (safe brass or danger ruby)
    this.previewRing = MeshBuilder.CreateTorus(
      'preview-ring',
      { diameter: 0.82, thickness: 0.08, tessellation: 20 },
      this.scene,
    );
    this.previewRing.material = this.mats.white;
    this.previewRing.setEnabled(false);

    this.cratePreview = this.box('crate-preview', 0.72, 0.68, 0.72, 'brass');
    this.cratePreview.visibility = 0.35;
    this.cratePreview.setEnabled(false);

    this.resize();
    this.engine.runRenderLoop(() => {
      this.pulseTime += 0.06;
      if (this.state) {
        const target = point(this.state.at, 0.43);
        this.actor.position = Vector3.Lerp(this.actor.position, target, this.motion ? 0.28 : 1);
        if (this.motion) {
          this.relic.rotation.y += 0.014;
          this.key.rotation.y += 0.009;
          if (this.hintRing.isEnabled()) {
            const s = 0.92 + Math.sin(this.pulseTime * 1.4) * 0.1;
            this.hintRing.scaling.set(s, 1, s);
          }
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

  setOnboardingHint(tile: number) {
    if (tile < 0) {
      this.hintRing.setEnabled(false);
      return;
    }
    this.hintRing.position = point(tile, 0.16);
    this.hintRing.setEnabled(true);
  }

  setPreview(tile: number, dangerous = false, crateTile = -1) {
    if (tile < 0) {
      this.previewRing.setEnabled(false);
      this.cratePreview.setEnabled(false);
      return;
    }
    this.previewRing.material = dangerous ? this.mats.red : this.mats.white;
    this.previewRing.position = point(tile, 0.18);
    this.previewRing.setEnabled(true);
    if (crateTile >= 0) {
      this.cratePreview.position = point(crateTile, 0.43);
      this.cratePreview.setEnabled(true);
    } else {
      this.cratePreview.setEnabled(false);
    }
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
    this.mats.lamp.emissiveColor = Color3.FromHexString(s.lamp ? '#f2e7d0' : '#212f2d').scale(
      s.lamp ? 0.75 : 0.12,
    );
    for (const m of this.marks) m.setEnabled(false);
    let at = 0;
    const sight = sightlineTiles(s);
    for (const tile of sight) {
      if (at >= this.marks.length) break;
      this.marks[at].position = point(tile, 0.14);
      this.marks[at++].setEnabled(true);
    }
    s.guards.forEach((g, i) => {
      this.guards[i].position = point(g.at, 0.43);
      this.guards[i].rotation.y = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][g.facing];
    });
  }

  dispose() {
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
  }
}
