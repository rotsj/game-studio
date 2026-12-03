import { courses, validRace, type Race, type Hull } from './rules';
import { defaultAudio, type AudioSettings } from './platform';

export type Save = {
  version: 4;
  race: Race | null;
  unlocked: number;
  medals: number[];
  best: number[];
  scores: number[];
  settings: AudioSettings;
  selectedHull: Hull;
  runs: number;
};
export const blank = (): Save => ({
  version: 4,
  race: null,
  unlocked: 0,
  medals: Array(courses.length).fill(0),
  best: Array(courses.length).fill(0),
  scores: Array(courses.length).fill(0),
  settings: defaultAudio(),
  selectedHull: 'drifter',
  runs: 0,
});
export function validSave(value: unknown): value is Save {
  if (!value || typeof value !== 'object') return false;
  const s = value as Save;
  const records = (a: unknown, max: number, integer = false) =>
    Array.isArray(a) &&
    a.length === courses.length &&
    a.every((n) => Number.isFinite(n) && n >= 0 && n <= max && (!integer || Number.isInteger(n)));
  return (
    s.version === 4 &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= 0 &&
    s.unlocked < courses.length &&
    (s.race === null ||
      (validRace(s.race) && (s.race.seed !== 0 || s.race.course <= s.unlocked))) &&
    records(s.medals, 3, true) &&
    records(s.best, 600) &&
    records(s.scores, 10000000, true) &&
    Number.isInteger(s.runs) &&
    s.runs >= 0 &&
    s.runs <= 10000000 &&
    ['dart', 'bulwark', 'drifter'].includes(s.selectedHull) &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    )
  );
}
/** Keep earned campaign records from v3, discard only the incompatible active race. */
export function migrateSave(value: unknown): unknown {
  if (!value || typeof value !== 'object' || (value as { version?: number }).version !== 3)
    return value;
  const old = value as Record<string, unknown>;
  const migrated = {
    ...blank(),
    unlocked: old.unlocked,
    medals: old.medals,
    best: old.best,
    settings: old.settings,
    runs: old.runs,
  };
  return validSave(migrated) ? migrated : value;
}
