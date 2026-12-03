import { expect, test, vi } from 'vitest';
import { Sound } from '../src/platform';

test('connection pitches rise by one semitone even beyond the twelfth stop', () => {
  const sound = new Sound({ music: true, sfx: true, reducedMotion: false });
  const tone = vi.spyOn(sound, 'tone').mockImplementation(() => {});
  for (let chain = 0; chain < 17; chain++) sound.combo(chain);
  const pitches = tone.mock.calls.map((call) => call[0]!);
  for (let i = 1; i < pitches.length; i++)
    expect(pitches[i] / pitches[i - 1]).toBeCloseTo(2 ** (1 / 12), 10);
});
