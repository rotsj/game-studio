import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { CameraRig, durationMS, impactMS, timeline } from '../src/engine/CameraRig';
import { formation } from '../src/engine/BattleScene';
import type { Cue } from '../src/game/types';

const strike: Cue = {
  actor: 0,
  targets: [3],
  impacts: [{ target: 3, amount: 240, text: '-240' }],
  kind: 'melee',
  ultimate: false,
};

describe('3D stage clock', () => {
  it('holds a heavy impact before returning all the way to rest', () => {
    for (const [cue, hold] of [
      [strike, 60],
      [{ ...strike, ultimate: true }, 85],
    ] as const) {
      const impact = impactMS(cue);
      expect(timeline(cue, impact - 1).struck).toBe(false);
      const frozen = timeline(cue, impact);
      expect(frozen.motion).toBeCloseTo(0.65);
      expect(timeline(cue, impact + hold)).toEqual(frozen);
      expect(timeline(cue, impact + hold + 1).recovery).toBeGreaterThan(0);
      const rest = timeline(cue, durationMS(cue));
      expect(rest.motion).toBeCloseTo(1);
      expect(rest.release).toBe(1);
    }
  });

  it('finishes the fold before the transformation shockwave and within 900 ms', () => {
    const cue: Cue = { ...strike, kind: 'transform', targets: [0] };
    expect(timeline(cue, impactMS(cue))).toMatchObject({ wind: 1, struck: true });
    expect(durationMS(cue)).toBeGreaterThan(impactMS(cue));
    expect(durationMS(cue)).toBeLessThanOrEqual(900);
  });

  it.each([
    [440, 562],
    [360, 400],
    [390, 490],
    [540, 450],
  ])('keeps six projected units and enemy intents inside a %i × %i stage', (width, height) => {
    const rig = new CameraRig();
    rig.frame('battle', 0, width / height, null, formation);
    for (const slot of formation) {
      const feet = slot.clone().project(rig.camera);
      const head = new Vector3(slot.x, 2.7, slot.z).project(rig.camera);
      expect(Math.abs(head.x)).toBeLessThan(0.8);
      expect(((1 - head.y) * height) / 2).toBeGreaterThan(88);
      expect(((1 + feet.y) * height) / 2).toBeGreaterThan(20);
      expect(feet.y).toBeLessThan(head.y);
    }
  });
});
