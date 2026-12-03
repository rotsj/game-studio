import { missions, start, validState, type State } from './rules';
import { defaultAudio, type AudioSettings } from './platform';
export type Save = {
  version: 5;
  state: State;
  settings: AudioSettings;
  unlocked: number;
  medals: number[];
  touched: boolean;
};
export const blank = (): Save => ({
  version: 5,
  state: start(),
  settings: defaultAudio(),
  unlocked: 0,
  medals: missions.map(() => 0),
  touched: false,
});
export function validSave(value: unknown): value is Save {
  if (!value || typeof value !== 'object') return false;
  const s = value as Save;
  return (
    s.version === 5 &&
    validState(s.state) &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= 0 &&
    s.unlocked < missions.length &&
    s.state.mission <= s.unlocked &&
    Array.isArray(s.medals) &&
    s.medals.length === missions.length &&
    s.medals.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
    typeof s.touched === 'boolean' &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    )
  );
}
export function migrateSave(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  const old = value as Record<string, unknown>;
  if (![2, 3, 4].includes(Number(old.version))) return value;
  const fresh = blank();
  if (typeof old.unlocked === 'number' && Number.isInteger(old.unlocked))
    fresh.unlocked = Math.max(0, Math.min(missions.length - 1, old.unlocked));
  if (Array.isArray(old.medals)) {
    const medals: unknown[] = old.medals;
    fresh.medals = fresh.medals.map((_, i) =>
      typeof medals[i] === 'number' && Number.isInteger(medals[i])
        ? Math.max(0, Math.min(3, medals[i] as number))
        : 0,
    );
  }
  if (old.settings && typeof old.settings === 'object')
    for (const key of ['music', 'sfx', 'reducedMotion'] as const) {
      const settings = old.settings as AudioSettings;
      if (typeof settings[key] === 'boolean') fresh.settings[key] = settings[key];
    }
  return fresh;
}
