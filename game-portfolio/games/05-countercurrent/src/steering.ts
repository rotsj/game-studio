import { step, type Race } from './rules';

/** Shared by live touch steering and the preview: no second, approximate physics model. */
export const helmInput = (race: Race, target: number) =>
  Math.max(-1, Math.min(1, (target - race.x) * 3 - race.velocity * 0.55));

export type SteeringPreview = {
  points: { x: number; z: number }[];
  outcome: 'ahead' | 'clear' | 'miss' | 'hit';
};

/** Follow a held helm up to the next gate, an impact, or four seconds ahead. */
export function projectSteering(race: Race, target: number, surge = false): SteeringPreview {
  let projected = race;
  const points = [{ x: race.x, z: race.z }];
  let outcome: SteeringPreview['outcome'] = 'ahead';
  for (let frame = 0; frame < 240 && projected.status === 'race'; frame++) {
    projected = step(projected, helmInput(projected, target), 1 / 60, surge);
    if (projected.hull < race.hull) outcome = 'hit';
    else if (projected.nextGate > race.nextGate)
      outcome = projected.gates > race.gates ? 'clear' : 'miss';
    if (frame % 6 === 5 || outcome !== 'ahead' || projected.status !== 'race')
      points.push({ x: projected.x, z: projected.z });
    if (outcome !== 'ahead') break;
  }
  return { points, outcome };
}
