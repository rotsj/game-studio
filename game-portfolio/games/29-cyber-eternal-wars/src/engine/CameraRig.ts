import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import type { Cue } from '../game/types';

export type View = 'battle' | 'hangar' | 'portrait';

export const ease = (n: number, a: number, b: number) => MathUtils.smoothstep(n, a, b);

export function impactMS(cue: Cue) {
  if (cue.kind === 'transform') return 685;
  if (cue.kind === 'burn' || cue.kind === 'skip') return 75;
  if (cue.ultimate) return 770;
  return cue.kind === 'melee' ? 510 : 425;
}

export function durationMS(cue: Cue) {
  if (cue.kind === 'transform') return 895;
  if (cue.kind === 'burn' || cue.kind === 'skip') return 400;
  return impactMS(cue) + (cue.ultimate ? 580 : 435);
}

/** Shared timeline for the camera, poses and effects. The UI can keep wall-clock
 * time during hit-stop; the simulation has already resolved this action. */
export function timeline(cue: Cue, elapsed: number) {
  const impact = impactMS(cue);
  const hold = cue.ultimate ? 85 : cue.kind === 'melee' ? 60 : 0;
  const wind = Math.min(1, elapsed / impact);
  const after = Math.max(0, elapsed - impact - hold);
  const recovery = Math.min(1, after / (durationMS(cue) - impact - hold));
  return {
    cue,
    wind,
    after,
    recovery,
    struck: elapsed >= impact,
    travel: ease(wind, 0.49, 1),
    release: ease(recovery, 0.15, 1),
    // Rig keyframes are anticipation = .35, contact = .65, rest = 1.
    motion: 0.35 * ease(wind, 0, 0.48) + 0.3 * ease(wind, 0.48, 1) + 0.35 * recovery,
  };
}
export type Clip = ReturnType<typeof timeline>;

/** A single optical path is used for both WebGL and the projected HUD. */
export class CameraRig {
  readonly camera = new PerspectiveCamera(34, 1, 0.1, 100);
  private aim = new Vector3();
  private close = new Vector3();
  private focus = new Vector3();
  private reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  frame(view: View, clock: number, aspect: number, clip: Clip | null, slots: Vector3[]) {
    const { camera, aim, focus, close } = this;
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    const sway = this.reduced ? 0 : Math.sin(clock * 0.62);
    let roll = 0;
    if (view === 'portrait') {
      camera.position.set(-0.06, 2.09, 2.25);
      aim.set(-0.06, 1.91, 0);
    } else if (view === 'hangar') {
      aim.set(0, 1.36, 0);
      camera.position.set(sway * 0.23, 1.91 + sway * 0.13, Math.max(5.8, 4.65 / aspect));
    } else {
      // Preserve horizontal space for three fighters on narrow phones, and
      // vertical space for the projected intents on shorter displays.
      const distance =
        Math.max(9.7, 8.75 / aspect) / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
      const elevation = MathUtils.degToRad(41);
      aim.set(0, 2.12, 0);
      camera.position.set(
        sway * 0.19,
        aim.y + Math.sin(elevation) * distance + sway * 0.09,
        Math.cos(elevation) * distance,
      );
      if (clip && !this.reduced) {
        const { cue, wind, travel, release, after, struck } = clip;
        const actor = slots[cue.actor];
        const target = slots[cue.targets[0]] ?? actor;
        const attack = cue.kind === 'beam' || cue.kind === 'melee';
        if (actor && cue.kind !== 'skip' && cue.kind !== 'burn') {
          const cinematic = attack || cue.kind === 'transform';
          const zoom = (cinematic ? 1 : 0.43) * ease(wind, 0, 0.46) * (1 - release);
          const side = (target.x || actor.x) > 0 ? 1 : -1;
          const forward = actor.z > 0 ? -1 : 1;
          focus.copy(actor).lerp(target, attack ? 0.86 * travel : 0);
          focus.y = 1.27;
          const range = Math.max(1, 0.82 / aspect);
          close.copy(focus);
          close.x += side * (3.4 + travel * 3.4) * range;
          close.y += travel * 2.35 - 0.39;
          close.z += forward * (cue.ultimate ? 3.5 : 4.3) * range * (1 - 1.32 * travel);
          camera.position.lerp(close, zoom);
          aim.lerp(focus, zoom);
        }
        if (struck && (attack || cue.kind === 'transform')) {
          const damage = Math.max(0, ...cue.impacts.map((i) => i.amount));
          const trauma = (0.18 + Math.min(1, damage / 200)) * (1 - ease(after, 0, 290)) ** 2;
          camera.position.x += Math.sin(after * 0.15 + 1) * trauma * 0.14;
          camera.position.y += Math.sin(after * 0.24) * trauma * 0.11;
          roll = Math.cos(after * 0.1) * trauma * 0.034;
        }
      }
    }
    camera.lookAt(aim);
    camera.rotateZ(roll);
    camera.updateMatrixWorld();
  }
}
