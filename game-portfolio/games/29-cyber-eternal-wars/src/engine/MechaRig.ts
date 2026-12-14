import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { HeroId } from '../game/types';
import { buildRig } from './RigParts';

const { smoothstep: key, lerp } = T.MathUtils;
const half = Math.PI / 2;
const stanceWidth: Partial<Record<HeroId, number>> = {
  rex: 1.105,
  scrapjaw: 1.047,
  quarry: 1.13,
  vesper: 0.873,
};

function release(object: T.Object3D) {
  const textures = new Set<T.Texture>();
  object.traverse((node) => {
    if (node instanceof T.SkinnedMesh) node.skeleton.dispose();
    if (!(node instanceof T.Mesh)) return;
    node.geometry.dispose();
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      for (const value of Object.values(material))
        if (value instanceof T.Texture) textures.add(value);
      material.dispose();
    }
  });
  for (const texture of textures) texture.dispose();
}

/** Standard +Z facing, roughly 2.4 units tall. Head and muzzle are world-space VFX anchors. */
export class MechaRig {
  readonly root = new T.Group();
  readonly head = new T.Object3D();
  readonly muzzle = new T.Object3D();
  private readonly rig: ReturnType<typeof buildRig>;
  private disposed = false;
  private model?: {
    mixer: T.AnimationMixer;
    clips: T.AnimationAction[];
    head?: T.Object3D;
    muzzle?: T.Object3D;
  };

  constructor(
    readonly id: HeroId,
    modelUrl?: string,
  ) {
    this.rig = buildRig(id);
    this.root.name = 'MechaRoot';
    this.root.add(this.rig.root, ...this.rig.meshes);
    this.rig.head.add(this.head);
    this.rig.arms[0].mount.add(this.muzzle);
    this.pose(0, 0);
    if (modelUrl) void this.loadModel(modelUrl);
  }

  /**
   * Optional +Z GLB. The four named clips use an absolute time cursor, so hit
   * stops, pauses and reverse transforms work on the same clock as the arena.
   */
  private async loadModel(url: string) {
    try {
      const { scene, animations } = await new GLTFLoader().loadAsync(url);
      if (this.disposed) {
        release(scene);
        return;
      }
      const size = new T.Box3().setFromObject(scene);
      const scale = 2.4 / Math.max(0.001, size.max.y - size.min.y);
      const center = size.getCenter(new T.Vector3());
      const pivot = new T.Group();
      pivot.scale.setScalar(scale);
      pivot.position.set(-center.x, -size.min.y, -center.z).multiplyScalar(scale);
      pivot.add(scene);
      const mixer = new T.AnimationMixer(scene);
      const clips = animations.map((clip) => {
        const action = mixer.clipAction(clip);
        action.paused = true;
        return action.play();
      });
      this.model = {
        mixer,
        clips,
        head: scene.getObjectByName('Head'),
        muzzle: scene.getObjectByName('Muzzle'),
      };
      this.root.add(pivot);
      for (const mesh of this.rig.meshes) mesh.visible = false;
    } catch (error) {
      // Keep the fully articulated pilot visible when an optional skin is offline.
      if (!this.disposed) console.warn('Unable to load mecha model', error);
    }
  }

  /** Timings are fractions of a transform or attack. A strike connects at .65. */
  pose(seconds: number, morph: number, attack = 0, hit = 0) {
    const { head, torso, pelvis, pack, core, chassis, cowl, arms, light, air } = this.rig;
    const fold = key(morph, 0.16, 0.79),
      deploy = key(morph, 0.35, 0.91);
    const crouch = key(morph, 0, 0.2) - key(morph, 0.2, 0.56);
    const lock = key(morph, 0.74, 0.88) - key(morph, 0.88, 1);
    const flare = key(morph, 0, 0.3) - key(morph, 0.84, 1);
    const tuck = key(morph, 0.1, 0.4),
      spread = key(morph, 0.55, 0.95);
    const windup = key(attack, 0, 0.35) - key(attack, 0.35, 0.6);
    const punch = key(attack, 0.34, 0.65) - key(attack, 0.68, 1);
    const breathe = Math.sin(seconds * 2.7);
    const racer = this.id === 'vesper',
      crawler = this.id === 'quarry',
      glider = this.id === 'aurora';
    const compact = glider ? 0.367 : air ? 0.46 : racer ? 0.467 : crawler ? 0.61 : 0.76;
    const hover = air ? 0.78 + 0.04 * breathe : 0;
    const lean = windup * 0.16 + punch * 0.2 - hit * 0.24;
    const size = this.id === 'rex' ? 1.035 : air ? 0.975 : 1;
    const width = stanceWidth[this.id] ?? (air ? 0.925 : 1);
    // Keep the glider's long wingtips clear of the squad's adjacent slots.
    const span = glider ? lerp(width, 0.79, spread) : width;
    const clearance =
      (racer ? 0.068 : crawler ? 0.048 : 0) * (key(morph, 0.2, 0.3) - key(morph, 0.36, 0.48));
    this.rig.root.scale.set(span, size, size);
    light.color.setScalar(2.5 + 0.34 * breathe + 3.1 * flare + 1.6 * windup);
    pelvis.position.set(
      0,
      lerp(1.055, air ? hover : racer ? 0.348 : 0.565, fold) -
        0.123 * crouch -
        0.045 * lock -
        0.05 * windup +
        clearance,
      0,
    );
    pelvis.rotation.set(-hit * 0.13, 0, 0);
    torso.position.set(0, 0.097 + 0.013 * breathe, 0);
    torso.rotation.set(
      lerp(0.044 + lean + 0.32 * crouch, half, fold),
      (0.07 - 0.52 * windup + 0.43 * punch) * (1 - fold),
      hit * 0.11,
    );
    torso.scale.setScalar(lerp(1, compact, fold));
    head.position.set(0, 0.916 - 0.46 * tuck, 0.025 - 0.12 * tuck);
    head.rotation.set(0.036 - lean * 0.55, -0.12 + 0.4 * windup - 0.25 * punch, 0.028 * breathe);
    head.scale.setScalar(1 - 0.8 * tuck);
    core.position.set(0, 0.503, 0.296);
    core.rotation.z = seconds * 0.55;
    pack.position.set(0, 0.47, -0.302);
    pack.rotation.x = -0.28 * fold;
    pack.scale.setScalar(1 - 0.52 * fold);

    for (const {
      s,
      shoulder,
      arm,
      fore,
      mount,
      hip,
      thigh,
      shin,
      foot,
      wing,
      pod,
      wheelSet,
    } of arms) {
      const right = s < 0;
      const draw = right ? windup : 0;
      const drive = right ? punch : 0;
      shoulder.position.set(s * (0.55 - 0.04 * fold), 0.577 + 0.023 * s * breathe, 0.004);
      shoulder.rotation.set(
        0.21 * draw - 0.31 * drive,
        s * 0.06,
        s * (0.092 + 0.18 * flare - 0.16 * fold),
      );
      arm.rotation.set(
        lerp(-0.05 + 0.43 * draw - 1.08 * drive, 0, fold),
        0,
        s * (0.088 + 0.013 * breathe + 0.16 * draw) * (1 - fold),
      );
      fore.position.set(0, -0.416, 0);
      fore.rotation.set(
        lerp(-0.411 - 0.027 * breathe - 0.52 * draw - 0.2 * drive, -Math.PI, 0.97 * fold),
        s * -0.135,
        0,
      );
      mount.position.set(0, -0.416, 0);
      mount.rotation.set(-0.05 - 0.49 * draw + 1.75 * drive, 0.055 * s - 0.29 * drive, s * 0.09);
      mount.scale.setScalar(1 - 0.961 * tuck);
      hip.position.set(s * (0.201 + 0.054 * fold), 0, 0);
      hip.rotation.set(0, s * 0.081 * (1 - fold), 0);
      thigh.rotation.set(
        lerp(-0.235 - 0.119 * s - 0.415 * crouch - 0.15 * windup, half, fold),
        0,
        s * (0.214 - 0.196 * fold),
      );
      shin.position.set(0, -0.458, 0);
      shin.rotation.set(lerp(0.401 + 0.788 * crouch + 0.271 * windup, 0.08, fold), 0, 0);
      foot.position.set(0, -0.486, 0);
      foot.rotation.set(
        lerp(-0.166 + 0.119 * s - 0.373 * crouch - 0.121 * windup, -half, fold),
        0,
        -s * 0.214 * (1 - fold),
      );
      hip.scale.setScalar(lerp(1, compact, fold));
      wing.position.set(s * (air ? 0.184 : 0.344), 0.216, -0.06);
      const glide = glider ? breathe * 0.068 - 0.15 * windup + 0.172 * punch : 0;
      wing.rotation.set(
        -0.17 * windup,
        0.13 * s,
        s * (-0.057 - 0.24 * flare + 1.15 * fold + glide),
      );
      wing.scale.setScalar(1 - 0.84 * tuck);
      pod.rotation.set(
        0,
        this.id === 'volt' ? -s * 0.173 * spread : 0,
        s * ((1 - spread) * 1.17 + glide * spread),
      );
      wheelSet.rotation.set(0, 0, s * (1 - key(morph, 0.65, 0.95)) * half);
    }

    // Nosecone pivots forward from the spine. Outriggers open after the
    // elbow joints clear the center line. Make a firm suspension dip on lock.
    chassis.position.set(
      0,
      lerp(1.64, hover, deploy) - 0.027 * lock + 0.035 * windup,
      -0.33 * (1 - deploy),
    );
    chassis.scale.setScalar(0.001 + 0.999 * deploy);
    chassis.rotation.set(lean * (air ? 0.22 : 0.104), 0, air ? windup * 0.39 - punch * 0.21 : 0);
    // The long front splitter needs to clear the floor before the wheels lock.
    cowl.rotation.x = ((racer ? key(morph, 0.35, 0.79) : deploy) - 1) * Math.PI;

    const alt = deploy > 0.55;
    const headParent = this.model?.head ?? (alt ? chassis : head);
    const muzzleParent = this.model?.muzzle ?? (alt ? chassis : arms[0].mount);
    if (this.head.parent !== headParent) headParent.add(this.head);
    if (this.muzzle.parent !== muzzleParent) muzzleParent.add(this.muzzle);
    this.head.position.set(0, alt && !this.model?.head ? (air ? 0.21 : 0.917) : 0, 0);
    if (this.model?.muzzle) this.muzzle.position.set(0, 0, 0);
    else if (alt)
      this.muzzle.position.set(
        0,
        air ? 0.11 : this.id === 'rex' ? 0.974 : racer || crawler ? 0.4 : 0.639,
        air || this.id === 'rex' || crawler ? 1.406 : 1.021,
      );
    else
      this.muzzle.position.set(
        0,
        this.id === 'aegis' || crawler ? 0 : glider || racer ? 0.08 : 0.205,
        this.id === 'aegis' ? 1 : this.id === 'rex' ? 0.68 : glider || crawler ? 0.326 : 0.526,
      );

    if (this.model) {
      const { mixer, clips } = this.model;
      for (const action of clips) {
        const { duration, name } = action.getClip();
        if (duration <= 0) continue;
        const kind = name.toLowerCase();
        if (kind === 'idle') {
          action.time = seconds % duration;
          action.weight = (1 - morph) * (1 - hit) * (attack > 0 ? 0 : 1);
        } else {
          const fraction =
            kind === 'transform' ? morph : kind === 'attack' ? attack : kind === 'hit' ? hit : 0;
          action.time = Math.min(0.99999, fraction) * duration;
          action.weight = Number(fraction > 0);
        }
      }
      mixer.update(0);
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.model?.mixer.stopAllAction();
    release(this.root);
    this.root.removeFromParent();
  }
}
