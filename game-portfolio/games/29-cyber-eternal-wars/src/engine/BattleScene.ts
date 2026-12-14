import {
  ACESFilmicToneMapping,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  PCFShadowMap,
  PMREMGenerator,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { Battle, Cue, HeroId } from '../game/types';
import { roster } from '../game/roster';
import { Arena } from './Arena';
import { CameraRig, durationMS, ease, timeline, type Clip, type View } from './CameraRig';
import { MechaRig } from './MechaRig';
import { VfxManager } from './VfxManager';

export { durationMS, impactMS } from './CameraRig';

type Projection = (index: number, x: number, headY: number, footY: number) => void;

export const formation = [
  new Vector3(0, 0, 2.67),
  new Vector3(-2.23, 0, 3.32),
  new Vector3(2.23, 0, 3.54),
  new Vector3(0, 0, -2.57),
  new Vector3(-2.85, 0, -3.08),
  new Vector3(2.85, 0, -3.32),
];
const turntable = [new Vector3()];

function setup(canvas: HTMLCanvasElement, world: Scene, camera: CameraRig) {
  const options = { alpha: true, antialias: false, powerPreference: 'high-performance' } as const;
  const context = canvas.getContext('webgl2', options) as WebGL2RenderingContext | null;
  // Some embedded browsers expose WebGL2 without renderable HDR textures.
  if (
    !context ||
    !(
      context.getExtension('EXT_color_buffer_float') ||
      context.getExtension('EXT_color_buffer_half_float')
    )
  )
    return null;
  const renderer = new WebGLRenderer({ canvas, context, ...options });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const generator = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = generator.fromScene(room, 0.035);
  room.dispose();
  generator.dispose();
  world.environment = env.texture;
  world.environmentIntensity = 0.52;

  const key = new DirectionalLight(0xfff6e5, 2.2);
  key.position.set(-5, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 2.4;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.027;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 30 });
  key.shadow.camera.updateProjectionMatrix();
  const blue = new DirectionalLight(0x33dfff, 1.65);
  blue.position.set(-7, 3, -6);
  const pink = new DirectionalLight(0xff46aa, 1.42);
  pink.position.set(6, 2, -3);
  const arena = new Arena(formation);
  const vfx = new VfxManager();
  world.add(arena, key, blue, pink, new HemisphereLight(0xe4efff, 0x7d91d7, 0.84), vfx);

  const composer = new EffectComposer(renderer);
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.65, 0.35, 0.82);
  composer.addPass(new RenderPass(world, camera.camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return {
    renderer,
    composer,
    bloom,
    arena,
    vfx,
    dispose() {
      arena.dispose();
      vfx.dispose();
      env.dispose();
      key.shadow.dispose();
      composer.passes.forEach((p) => p.dispose());
      composer.dispose();
      renderer.dispose();
    },
  };
}

/** React supplies resolved battle snapshots only. Motion, camera and the
 * world-to-screen bridge stay on the display refresh clock. */
export class BattleScene {
  private readonly world = new Scene();
  private readonly lens = new CameraRig();
  private readonly stage: ReturnType<typeof setup>;
  private readonly observer: ResizeObserver;
  private readonly canvas: HTMLCanvasElement;
  private readonly project: Projection;
  private readonly point = new Vector3();
  private readonly muzzle = new Vector3();
  private readonly rigs: { id: HeroId; rig: MechaRig }[] = [];
  private view: View = 'battle';
  private state?: Battle;
  private showcase?: HeroId;
  private alt = false;
  private yaw = -0.43;
  private pointer: { id: number; x: number } | null = null;
  private cue: Cue | null = null;
  private started = 0;
  private clock = 0;
  private previous = 0;
  private paused = false;
  private frameId = 0;
  private width = 1;
  private height = 1;
  // Begin with one sample per CSS pixel, then scale up once the GPU has
  // compiled the scene and demonstrated spare frame time.
  private dpr = Math.min(window.devicePixelRatio || 1, 1);
  private boostAfter = 0;
  private idleUntil = 0;
  private samples = 0;
  private interval = 0;

  constructor(canvas: HTMLCanvasElement, onProject: Projection = () => {}) {
    this.canvas = canvas;
    this.project = onProject;
    this.stage = setup(canvas, this.world, this.lens);
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(canvas);
    this.resize();
    canvas.addEventListener('pointerdown', this.grab);
    canvas.addEventListener('pointermove', this.rotate);
    canvas.addEventListener('lostpointercapture', this.drop);
    this.frameId = requestAnimationFrame(this.tick);
  }

  get supported() {
    return this.stage !== null;
  }

  private grab = (event: PointerEvent) => {
    if (this.view !== 'hangar' || this.pointer) return;
    this.canvas.setPointerCapture(event.pointerId);
    this.pointer = { id: event.pointerId, x: event.clientX };
  };
  private rotate = (event: PointerEvent) => {
    if (this.pointer?.id !== event.pointerId) return;
    this.yaw += ((event.clientX - this.pointer.x) * 2 * Math.PI) / this.width;
    this.pointer.x = event.clientX;
  };
  private drop = () => {
    this.pointer = null;
  };

  private resize = () => {
    this.idleUntil = 0;
    this.width = Math.max(1, this.canvas.clientWidth);
    this.height = Math.max(1, this.canvas.clientHeight);
    if (!this.stage) return;
    const { renderer, composer, bloom } = this.stage;
    const w = Math.max(64, Math.round(this.width * this.dpr));
    const h = Math.max(64, Math.round(this.height * this.dpr));
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    // Blur needs less resolution than the optics and armor that drive it.
    bloom.setSize(Math.round(w * 0.6), Math.round(h * 0.6));
  };

  private quality(dt: number) {
    if (dt <= 0 || document.hidden) return;
    this.interval += dt;
    ++this.samples;
    // Average ordinary frames to prevent oscillation. React sooner if an
    // overloaded GPU is dropping several refreshes per frame.
    const mean = this.interval / this.samples;
    const windowSize = mean > 120 ? 2 : mean > 45 ? 8 : 30;
    if (this.samples < windowSize) return;
    this.interval = this.samples = 0;
    const cap = Math.min(window.devicePixelRatio || 1, 2.5);
    let step = 0;
    if (mean > 19) {
      step = mean > 120 ? -1 : mean > 45 ? -0.5 : -0.25;
      // Do not immediately switch back up after a missed budget.
      this.boostAfter = this.clock + 2500;
    } else if (mean < 17.6 && this.clock >= this.boostAfter) {
      step = mean < 10 ? 0.5 : 0.25;
    }
    const dpr = MathUtils.clamp(this.dpr + step, Math.min(0.75, cap), cap);
    if (this.dpr !== dpr) {
      this.dpr = dpr;
      this.resize();
    }
  }

  private populate(ids: HeroId[]) {
    if (!this.stage) return;
    if (ids.length === this.rigs.length && ids.every((id, i) => this.rigs[i].id === id)) return;
    for (const { rig } of this.rigs) {
      this.world.remove(rig.root);
      rig.dispose();
    }
    this.rigs.length = 0;
    for (const id of ids) {
      const rig = new MechaRig(id, roster[id].modelUrl);
      this.world.add(rig.root);
      this.rigs.push({ id, rig });
    }
  }

  battle(battle: Battle, animate = true) {
    this.view = 'battle';
    this.state = battle;
    this.populate(battle.units.map((unit) => unit.id));
    this.cue = animate ? battle.last : null;
    this.started = this.clock;
    this.idleUntil = 0;
    if (this.stage) this.stage.arena.visible = true;
  }

  hangar(id: HeroId, alt: boolean) {
    const changed = this.view === 'hangar' && id === this.showcase && this.alt !== alt;
    if (this.showcase !== id) this.yaw = -0.43;
    this.view = 'hangar';
    this.showcase = id;
    this.alt = alt;
    this.populate([id]);
    this.cue = changed
      ? { actor: 0, targets: [0], kind: 'transform', impacts: [], ultimate: false }
      : null;
    this.started = this.clock;
    this.idleUntil = 0;
    if (this.stage) this.stage.arena.visible = true;
  }

  /** Render the actual hangar rig into a transparent card portrait. */
  portrait(id: HeroId) {
    if (!this.stage) return '';
    this.view = 'portrait';
    this.cue = null;
    this.alt = false;
    this.yaw = -0.34;
    this.populate([id]);
    this.stage.arena.visible = false;
    this.stage.vfx.visible = false;
    this.lens.frame('portrait', 0, this.width / this.height, null, turntable);
    this.pose(0, this.rigs[0].rig, null);
    this.stage.renderer.setClearColor(0, 0);
    this.stage.renderer.render(this.world, this.lens.camera);
    return this.canvas.toDataURL('image/png');
  }

  pause(paused: boolean) {
    if (paused === this.paused) return;
    this.paused = paused;
    if (paused) cancelAnimationFrame(this.frameId);
    else {
      this.previous = 0;
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private pose(index: number, rig: MechaRig, clip: Clip | null) {
    const unit = this.view === 'battle' ? this.state?.units[index] : undefined;
    const root = rig.root;
    const pos = unit ? formation[index] : turntable[0];
    const actor = clip?.cue.actor === index;
    const damaged = clip && clip.cue.impacts.some((i) => i.target === index && i.amount > 0);
    root.visible = !unit || unit.hp > 0 || (!!damaged && clip.recovery < 0.85);
    if (!root.visible) return;
    root.position.copy(pos);
    const size = unit?.side === 'enemy' ? (unit.boss ? 1.21 : 1.1) : 1;
    root.scale.setScalar(size);
    const facing = index < 3 ? Math.PI : 0;
    const rest = unit ? facing + (index < 3 ? 1 : -1) * (pos.x * 0.21 + 0.13) : this.yaw;
    root.rotation.set(0, rest, 0);
    let morph = Number(unit?.alt ?? this.alt);
    let motion = 0;
    let hit = 0;
    if (clip) {
      const { cue, wind, after, recovery, release, travel } = clip;
      if (actor && cue.kind === 'transform') {
        morph = morph ? wind : 1 - wind;
      } else if (actor && cue.kind !== 'skip' && cue.kind !== 'burn') {
        motion = clip.motion;
        const target = formation[cue.targets[0]];
        if (target && (cue.kind === 'beam' || cue.kind === 'melee')) {
          const aim = Math.atan2(target.x - pos.x, target.z - pos.z);
          const delta = Math.atan2(Math.sin(aim - rest), Math.cos(aim - rest));
          root.rotation.y += delta * ease(wind, 0, 0.3) * (1 - release);
          if (cue.kind === 'melee') {
            root.position.lerp(
              target,
              (1 - 1.42 / pos.distanceTo(target)) * travel * (1 - release),
            );
            root.position.y = Math.sin(travel * Math.PI) * (morph ? 0.08 : 0.49);
          }
        }
      }
      if (damaged && clip.struck) {
        hit = 1 - ease(after, 0, 260);
        root.position.z += Math.sign(pos.z) * hit * 0.34;
        if (unit?.hp === 0) root.scale.setScalar(size * (1 - ease(recovery, 0.12, 0.86)));
      }
    }
    rig.pose(this.clock / 1000 + index * 0.72, morph, motion, hit);
    if (actor) {
      if (clip?.cue.kind === 'transform') this.muzzle.copy(root.position).setY(0.9);
      else rig.muzzle.getWorldPosition(this.muzzle);
    }
  }

  private labels() {
    const { point, width, height } = this;
    const { camera } = this.lens;
    for (let i = 0; i < formation.length; i++) {
      const rig = this.rigs[i]?.rig;
      const pos = rig?.root.position ?? formation[i];
      if (rig) rig.head.getWorldPosition(point);
      else point.copy(pos).setY(this.state?.units[i].alt ? 1.2 : 2.5);
      // Allow for the nose or wings projecting behind an alt-mode roof.
      const clearance = this.state?.units[i].alt ? 1.98 : 1.2;
      point.y = Math.max(point.y + 0.27, pos.y + clearance);
      point.project(camera);
      const headY = ((1 - point.y) * height) / 2;
      point.copy(pos).project(camera);
      // Snap quiet labels to CSS pixels so breathing doesn't constantly
      // invalidate text layout or move a hit target under a finger.
      const x = ((point.x + 1) * width) / 2;
      const footY = ((1 - point.y) * height) / 2;
      if (this.cue) this.project(i, x, headY, footY);
      else this.project(i, Math.round(x), Math.round(headY), Math.round(footY));
    }
  }

  private tick = (now: number) => {
    if (this.paused) return;
    this.frameId = requestAnimationFrame(this.tick);
    const dt = this.previous ? now - this.previous : 0;
    this.previous = now;
    this.clock += dt;
    if (this.view === 'portrait' || (this.view === 'battle' && !this.state)) return;
    // Give input and the HUD a turn when an overloaded renderer takes
    // over 90 ms for a frame. User actions bypass this idle-only backoff.
    if (!this.cue && !this.pointer && now < this.idleUntil) return;
    if (this.stage) this.quality(dt);
    this.idleUntil = dt > 90 ? now + Math.min(800, dt * 2) : 0;
    const elapsed = this.clock - this.started;
    if (this.cue && elapsed >= durationMS(this.cue)) this.cue = null;
    const clip = this.cue ? timeline(this.cue, elapsed) : null;
    const battle = this.view === 'battle';
    const slots = battle ? formation : turntable;
    this.lens.frame(
      this.view,
      this.clock / 1000,
      this.width / this.height,
      battle ? clip : null,
      slots,
    );
    for (let i = 0; i < this.rigs.length; i++) this.pose(i, this.rigs[i].rig, clip);
    if (battle) this.labels();
    if (this.stage) {
      const id = clip && this.rigs[clip.cue.actor]?.id;
      this.stage.arena.frame(this.lens.camera.position.y, this.rigs);
      this.stage.vfx.frame(clip, id, this.muzzle, slots);
      this.stage.composer.render(dt / 1000);
    }
  };

  dispose() {
    this.pause(true);
    this.observer.disconnect();
    this.canvas.removeEventListener('pointerdown', this.grab);
    this.canvas.removeEventListener('pointermove', this.rotate);
    this.canvas.removeEventListener('lostpointercapture', this.drop);
    this.populate([]);
    this.stage?.dispose();
  }
}
