import { valid, type Run } from './rules';
import { defaultAudio, type AudioSettings } from './platform';
export type Profile = {
  version: 5;
  run: Run | null;
  settings: AudioSettings;
  wins: number;
  best: number;
  volumes: number;
  bestScore: number;
};
export const blank = (): Profile => ({
  version: 5,
  run: null,
  settings: defaultAudio(),
  wins: 0,
  best: 0,
  volumes: 0,
  bestScore: 0,
});
export function validProfile(v: unknown): v is Profile {
  if (!v || typeof v !== 'object') return false;
  const p = v as Profile;
  return (
    p.version === 5 &&
    (p.run === null || valid(p.run)) &&
    ['wins', 'best', 'volumes', 'bestScore'].every(
      (k) => Number.isSafeInteger(p[k as keyof Profile]) && Number(p[k as keyof Profile]) >= 0,
    ) &&
    !!p.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof p.settings[k as keyof AudioSettings] === 'boolean',
    )
  );
}
export function migrate(v: unknown): unknown {
  if (!v || typeof v !== 'object' || !('version' in v) || ![1, 2, 3, 4].includes(Number(v.version)))
    return v;
  const old = v as Partial<Profile>,
    p = blank();
  for (const key of ['wins', 'best', 'volumes'] as const)
    if (Number.isSafeInteger(old[key]) && Number(old[key]) >= 0) p[key] = old[key]!;
  for (const key of ['music', 'sfx', 'reducedMotion'] as const)
    if (typeof old.settings?.[key] === 'boolean') p.settings[key] = old.settings[key];
  return p;
}
