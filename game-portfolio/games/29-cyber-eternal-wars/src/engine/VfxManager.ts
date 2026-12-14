import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
  Vector3,
} from 'three';
import type { Clip } from './CameraRig';
import type { HeroId } from '../game/types';
import { roster } from '../game/roster';
import { ease } from './CameraRig';

const up = new Vector3(0, 1, 0);
const plasma = () =>
  new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
  });

/** Pooled geometry shared by the six combatants. All color, scale and position
 * samples are analytical so a stalled frame can't strand particles on screen. */
export class VfxManager extends Group {
  private streaks = new InstancedMesh(new CylinderGeometry(0.55, 1, 1, 6), plasma(), 256);
  private dust = new InstancedMesh(
    new IcosahedronGeometry(1, 0),
    new MeshBasicMaterial({ color: 0x95b6c8, depthWrite: false, transparent: true }),
    18,
  );
  private pulse = new Mesh(new IcosahedronGeometry(1, 2), plasma());
  private waves = Array.from(
    { length: 6 },
    () => new Mesh(new RingGeometry(0.956, 1, 64), plasma()),
  );
  private slash = new Mesh(new RingGeometry(0.87, 1, 48, 1, -0.5, 3.8), plasma());
  private part = new Object3D();
  private v = new Vector3();
  private to = new Vector3();
  private from = new Vector3();
  private end = new Vector3();
  private link = new Vector3();
  private tint = new Color();
  private white = new Color(5, 4, 3);

  constructor() {
    super();
    this.streaks.instanceMatrix.setUsage(DynamicDrawUsage);
    this.streaks.frustumCulled = false;
    this.dust.frustumCulled = false;
    this.add(this.streaks, this.dust, this.pulse, this.slash, ...this.waves);
    this.visible = false;
  }

  private streak(a: Vector3, b: Vector3, radius: number, color: Color) {
    const { streaks, part, v } = this;
    const index = streaks.count++;
    v.subVectors(b, a);
    part.scale.set(radius, v.length(), radius);
    part.position.lerpVectors(a, b, 0.5);
    part.quaternion.setFromUnitVectors(up, v.normalize());
    part.updateMatrix();
    streaks.setMatrixAt(index, part.matrix);
    streaks.setColorAt(index, color);
  }

  private debris(position: Vector3, recovery: number) {
    const { dust, part } = this;
    dust.material.opacity = 0.26 * (1 - recovery);
    for (let i = 0; i < dust.count; i++) {
      const angle = 2.4 * i;
      const radius = 0.65 + (0.74 + (i % 3) * 0.31) * Math.sqrt(recovery);
      part.position.set(
        position.x + Math.cos(angle) * radius,
        0.08 + recovery * 0.2,
        position.z + Math.sin(angle) * radius,
      );
      part.rotation.set(0, angle, 0);
      part.scale.set(0.33, 0.12 + recovery * 0.17, 0.37);
      part.updateMatrix();
      dust.setMatrixAt(i, part.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;
  }

  frame(clip: Clip | null, hero: HeroId | null, origin: Vector3, slots: Vector3[]) {
    this.visible = !!clip && clip.cue.kind !== 'skip';
    if (!clip || !this.visible) return;
    const { cue, wind, after, recovery, travel, struck } = clip;
    const { streaks, pulse, slash, from, to, end, tint } = this;
    const power = cue.ultimate ? 1.65 : 1;
    const transform = cue.kind === 'transform';
    const close = cue.kind === 'melee';
    const healing = cue.kind === 'heal' || cue.kind === 'charge' || cue.kind === 'shield';
    const color = hero ? roster[hero].color : '#ff793e';
    this.dust.visible = transform && struck;
    if (this.dust.visible) this.debris(origin, recovery);
    tint.set(healing ? '#49ffb2' : cue.kind === 'burn' ? '#ff5b21' : color).multiplyScalar(3.2);
    streaks.count = 0;
    slash.visible = false;
    this.waves.forEach((wave) => {
      wave.visible = false;
    });
    pulse.visible = cue.kind !== 'burn';
    pulse.position.copy(origin);
    pulse.material.color.copy(tint);
    pulse.scale.setScalar((0.07 + wind * 0.2) * (1 - recovery) * power);

    const targets = cue.targets.length ? cue.targets : [cue.actor];
    targets.forEach((index, i) => {
      if (!slots[index]) return;
      to.copy(slots[index]);
      to.y = transform ? 0.14 : 1.24;
      const wave = this.waves[i];
      if (travel > 0 && !transform && cue.kind !== 'burn' && recovery < 0.58) {
        // Follow the flash from its animated muzzle through each target.
        from.copy(origin);
        if (close && i > 0) from.copy(slots[targets[0]]).setY(1.25);
        end.lerpVectors(from, to, travel);
        const width = (1 - ease(recovery, 0.12, 0.58)) * power;
        if (hero === 'volt' && close) {
          this.link.copy(from);
          for (let k = 1; k <= 9; k++) {
            end.lerpVectors(from, to, (travel * k) / 9);
            if (k < 9) end.y += Math.sin(k * 73 + travel * 91 + after * 0.034) * 0.22;
            this.streak(this.link, end, width * 0.061, tint);
            this.streak(this.link, end, width * 0.029, this.white);
            this.link.copy(end);
          }
        } else {
          this.streak(from, end, 0.105 * width, tint);
          this.streak(from, end, 0.042 * width, this.white);
        }
        if (close && !i) {
          slash.visible = true;
          slash.position.copy(end);
          slash.rotation.set(-1.04, travel - 0.5, travel * 3.4);
          slash.scale.setScalar((0.7 + travel * 0.75) * power);
          slash.material.color.copy(tint);
          slash.material.opacity = width;
        }
      }
      if (!struck) return;
      const radius = (0.25 + 2.45 * (1 - (1 - recovery) ** 3)) * power;
      wave.visible = true;
      wave.material.color.copy(tint);
      wave.material.opacity = 1 - recovery;
      wave.rotation.x = -Math.PI / 2;
      wave.position.copy(to).setY(healing ? recovery * 2.75 : 0.08);
      wave.scale.setScalar(healing ? 1.13 : radius);

      const seconds = 0.022 + after / 1000;
      for (let k = 0; k < 34; k++) {
        const angle = k * 2.39996 + i;
        const speed = (2 + ((k * 17) % 9)) * power;
        const r = healing ? 1.05 : speed * seconds;
        const height = to.y + seconds * (((k * 5) % 11) - (transform ? 0 : 3) - 13 * seconds);
        from.set(to.x + Math.cos(angle) * r, Math.max(height, 0.03), to.z + Math.sin(angle) * r);
        if (healing) end.copy(from).setY(height + 0.33);
        else end.lerpVectors(to, from, 0.76);
        this.streak(from, end, 0.029 * (1 - recovery), k % 5 ? tint : this.white);
      }
    });
    if (streaks.count) {
      streaks.instanceMatrix.needsUpdate = true;
      if (streaks.instanceColor) streaks.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    this.streaks.dispose();
    this.dust.dispose();
    for (const mesh of [this.streaks, this.dust, this.pulse, this.slash, ...this.waves]) {
      mesh.material.dispose();
      mesh.geometry.dispose();
    }
  }
}
