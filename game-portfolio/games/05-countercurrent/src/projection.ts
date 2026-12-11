import { courses, gateX, safeGateX, hazardX, type Race } from './rules';

export const WORLD_WIDTH = 5.4;
export const TILE = 16;
export const LIFT = 0.64;
export const DEPTH = 112 / (0.79 - 0.055) / 11;
export const courseFile = (course: number) =>
  './river/course-' + String(course + 1).padStart(2, '0');
export const px = (x: number, width: number) => (0.5 + x / WORLD_WIDTH) * width;
export const py = (z: number, race: Race, height: number) =>
  (0.79 - (z - race.z) / 11 / DEPTH) * height;
export const waterline = (z: number, race: Race) => 0.79 - (z - race.z) / 11 / DEPTH;
export const poseAngles = [-21, -15, -9, -3, 3, 9, 15, 21];
export const actorNames = [
  'dart',
  'drifter',
  'bulwark',
  'fast-post',
  'safe-post',
  'rock',
  'buoy',
  'breaker',
  'barge',
] as const;
export type Actor = {
  name: (typeof actorNames)[number];
  x: number;
  z: number;
  scale: number;
  pose: number;
};

export function actors(race: Race): Actor[] {
  const c = courses[race.course],
    result: Actor[] = [];
  function place(name: Actor['name'], x: number, z: number, scale = 1, pose = 0) {
    const y = waterline(z, race);
    if (y > -0.12 && y < 1.12) result.push({ name, x, z, scale, pose });
  }
  for (const g of c.gates) {
    const gx = gateX(race, g);
    for (const side of [-1, 1]) {
      place('fast-post', gx + side * g.width, g.z);
      if (g.route) place('safe-post', safeGateX(race, g) + side * (g.safeWidth ?? 0.4), g.z);
    }
  }
  for (const rock of c.rocks) place('rock', rock.x, rock.z);
  for (const h of c.hazards) place(h.kind, hazardX(race, h), h.z);
  const pose = Math.round(Math.max(0, Math.min(7, 3.5 + race.velocity * 1.35)));
  place(race.hullType, race.x, race.z, 1.14, pose);
  return result.sort((a, b) => b.z - a.z);
}
