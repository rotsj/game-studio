import type { Career } from './rules';
export const FACADES = [
  {
    id: 'original',
    name: 'The Old Keep',
    clears: 0,
    wall: 0x342044,
    tower: 0x5c3979,
    trim: 0xb98bd4,
  },
  {
    id: 'moss',
    name: 'Bramble Bastion',
    clears: 15,
    wall: 0x203b36,
    tower: 0x466d48,
    trim: 0xb6ce69,
  },
  { id: 'frost', name: 'Frostglass', clears: 30, wall: 0x23394d, tower: 0x46788b, trim: 0x9be5ed },
  {
    id: 'ember',
    name: 'Cinder Court',
    clears: 45,
    wall: 0x482733,
    tower: 0x8e433f,
    trim: 0xffad62,
  },
  {
    id: 'gilt',
    name: 'The Gilded Bad Idea',
    clears: 60,
    wall: 0x3a2c3d,
    tower: 0x75605d,
    trim: 0xf5d278,
  },
  {
    id: 'midnight',
    name: 'Moonless Manor',
    clears: 90,
    wall: 0x211e38,
    tower: 0x453a6d,
    trim: 0xac9ce5,
  },
] as const;
export const CAPTIVES = [
  { id: 'regal', name: 'Royal Ransom', crowns: 0, color: 0xa9e7df, hat: 'crown' },
  { id: 'astral', name: 'Star Gazer', crowns: 10, color: 0xc1a6f1, hat: 'star' },
  { id: 'crimson', name: 'Scarlet Guest', crowns: 25, color: 0xef8790, hat: 'feather' },
  { id: 'verdant', name: 'Thorn Diplomat', crowns: 40, color: 0xb4dd7d, hat: 'leaves' },
  { id: 'solar', name: 'Sunlit Heir', crowns: 60, color: 0xffcf70, hat: 'sun' },
  { id: 'spectral', name: 'The Uninvited', crowns: 90, color: 0xe4e9fa, hat: 'halo' },
] as const;
export type Appearance = { facade: string; captive: string };
export const defaultAppearance = (): Appearance => ({ facade: 'original', captive: 'regal' });
export const validAppearance = (v: unknown): v is Appearance =>
  !!v &&
  typeof v === 'object' &&
  FACADES.some((s) => s.id === (v as Appearance).facade) &&
  CAPTIVES.some((s) => s.id === (v as Appearance).captive);
export function wear(c: Career, look: Appearance, type: 'facade' | 'captive', id: string) {
  const earned =
    type === 'facade' ? c.medals.filter(Boolean).length : c.crowns.filter(Boolean).length;
  const item =
    type === 'facade' ? FACADES.find((s) => s.id === id) : CAPTIVES.find((s) => s.id === id);
  if (!item || earned < ('clears' in item ? item.clears : item.crowns)) return false;
  look[type] = id;
  return true;
}
