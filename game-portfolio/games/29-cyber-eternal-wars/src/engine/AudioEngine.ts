import { DeterministicPRNG } from '@nullbound/core';
import type { Progress } from '../game/types';

export type Sound =
  'click' | 'lock' | 'transform' | 'plasma' | 'impact' | 'slash' | 'heal' | 'victory' | 'defeat';

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
const sixteenth = 60 / 108 / 4;
const chords = [
  [42, 45, 49, 52], // F#m7
  [38, 42, 45, 49], // Dmaj7
  [33, 40, 45, 49], // A
  [40, 44, 47, 54], // Eadd9
];
const arp = [0, 2, 1, 3, 2, 1, 2, 3];

function envelope(bus: GainNode, at: number, duration: number, level: number, attack = 0.003) {
  const shape = bus.context.createGain();
  shape.gain.setValueAtTime(0, at);
  shape.gain.linearRampToValueAtTime(level, at + attack);
  shape.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  shape.connect(bus);
  return shape;
}

function tone(
  bus: GainNode,
  at: number,
  wave: OscillatorType,
  pitch: number,
  duration: number,
  level: number,
  endPitch = pitch,
  attack = 0.003,
) {
  const voice = bus.context.createOscillator();
  voice.type = wave;
  voice.frequency.setValueAtTime(pitch, at);
  if (endPitch !== pitch) voice.frequency.exponentialRampToValueAtTime(endPitch, at + duration);
  voice.connect(envelope(bus, at, duration, level, attack));
  voice.start(at);
  voice.stop(at + duration);
  return voice;
}

function synth(context: AudioContext) {
  const fx = context.createGain();
  const music = context.createGain();
  fx.gain.value = 0.56;
  music.gain.value = 0;
  fx.connect(context.destination);
  music.connect(context.destination);
  // A separate stream keeps sound generation independent of the battle seed.
  const source = new DeterministicPRNG(0x5e21);
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const noise = buffer.getChannelData(0);
  for (let i = 0; i < noise.length; i++) noise[i] = source.nextFloat() * 2 - 1;

  function hiss(
    bus: GainNode,
    at: number,
    duration: number,
    level: number,
    from: number,
    to: number,
  ) {
    const burst = context.createBufferSource();
    burst.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + duration);
    burst.connect(filter).connect(envelope(bus, at, duration, level));
    burst.start(at, 0, duration);
  }

  function impact(at: number) {
    tone(fx, at, 'sine', 155, 0.42, 0.62, 33);
    tone(fx, at, 'triangle', 390, 0.16, 0.18, 68);
    hiss(fx, at, 0.24, 0.54, 3000, 250);
    tone(fx, at + 0.055, 'sine', 2380, 0.27, 0.08, 1700);
  }

  function play(sound: Sound) {
    const t = context.currentTime;
    switch (sound) {
      case 'click':
        tone(fx, t, 'sine', 1420, 0.075, 0.17, 1240);
        tone(fx, t + 0.01, 'sine', 2110, 0.06, 0.05);
        break;
      case 'lock':
        tone(fx, t, 'triangle', 92, 0.36, 0.23, 370);
        tone(fx, t + 0.05, 'sine', 554, 0.24, 0.12);
        break;
      case 'transform':
        hiss(fx, t, 0.55, 0.29, 1300, 7200);
        hiss(fx, t + 0.42, 0.46, 0.31, 6200, 500);
        for (const [i, offset] of [0, 0.12, 0.23, 0.32, 0.4, 0.46, 0.58].entries()) {
          const start = t + offset;
          const gear = tone(fx, start, 'sawtooth', 105 + i * 27, 0.15, 0.09, 465);
          const mod = context.createOscillator();
          mod.frequency.value = 282 + i * 72;
          const depth = context.createGain();
          depth.gain.value = 180;
          mod.connect(depth).connect(gear.frequency);
          mod.start(start);
          mod.stop(start + 0.15);
          hiss(fx, start, 0.065, 0.18, 4100, 850);
        }
        impact(t + 0.72);
        break;
      case 'plasma':
        hiss(fx, t, 0.23, 0.4, 6200, 1300);
        tone(fx, t, 'sawtooth', 1260, 0.33, 0.14, 110);
        tone(fx, t, 'sine', 340, 0.37, 0.26, 55);
        break;
      case 'slash':
        hiss(fx, t, 0.35, 0.56, 1200, 7500);
        tone(fx, t, 'triangle', 342, 0.24, 0.21, 1740);
        break;
      case 'impact':
        impact(t);
        break;
      case 'heal':
      case 'victory':
      case 'defeat': {
        const notes = sound === 'defeat' ? [57, 52, 48, 42] : [69, 73, 76, 81];
        notes.forEach((note, i) => {
          const start = t + i * (sound === 'heal' ? 0.06 : 0.14);
          tone(fx, start, 'sine', hz(note), 0.71, 0.19);
          tone(fx, start, 'triangle', hz(note - 12), 0.65, 0.13);
        });
      }
    }
  }

  function step(index: number, at: number) {
    const beat = index % 16;
    const chord = chords[Math.floor(index / 16) % chords.length];
    if (beat % 2 === 0) {
      const bass = hz(chord[0] + (beat === 14 ? 12 : 0));
      tone(music, at, 'triangle', bass, 0.33, 0.36);
      tone(music, at, 'sawtooth', bass * 1.006, 0.18, 0.07);
    } else {
      hiss(music, at, 0.09, 0.09, 8500, 4800);
    }
    if (beat % 4 === 0) tone(music, at, 'sine', 131, 0.27, 0.42, 39);
    if (beat % 8 === 4) hiss(music, at, 0.28, 0.22, 3700, 1200);
    if (beat === 0) {
      for (const note of chord)
        tone(music, at, 'triangle', hz(note + 12), 2.5, 0.07, hz(note + 12.06), 0.29);
    }
    tone(
      music,
      at,
      'sine',
      hz(chord[arp[beat % 8]] + 24),
      0.43,
      beat % 3 ? 0.08 : 0.17,
      undefined,
      0.018,
    );
  }
  return { context, fx, music, play, step };
}

export class AudioEngine {
  private mix?: ReturnType<typeof synth>;
  private sfx = true;
  private music = true;
  private active = false;
  private timer?: number;

  // Invoke in the user gesture, including after an iOS audio interruption.
  unlock() {
    try {
      if (!this.mix) {
        this.mix = synth(new AudioContext());
        document.addEventListener('visibilitychange', this.sync);
        this.sync();
      }
      const { context } = this.mix;
      if (context.state !== 'running') void context.resume().catch(() => {});
    } catch {
      // Restricted browsing contexts may block AudioContext entirely.
    }
  }

  configure({ sfx, music }: Pick<Progress, 'sfx' | 'music'>) {
    if (this.sfx === sfx && this.music === music) return;
    this.sfx = sfx;
    this.music = music;
    this.sync();
  }

  setPlaying(active: boolean) {
    if (this.active === active) return;
    this.active = active;
    this.sync();
  }

  play(sound: Sound) {
    if (this.mix && this.sfx && !document.hidden) this.mix.play(sound);
  }

  private sync = () => {
    const mix = this.mix;
    if (!mix) return;
    const now = mix.context.currentTime;
    const on = !document.hidden && this.active && this.music;
    mix.fx.gain.setTargetAtTime(this.sfx && !document.hidden ? 0.56 : 0, now, 0.006);
    mix.music.gain.setTargetAtTime(on ? 0.28 : 0, now, 0.02);
    if (!on) {
      window.clearInterval(this.timer);
      this.timer = undefined;
    } else if (this.timer === undefined) {
      let index = 0;
      let next = now;
      // Use the audio clock for precise beats even when rendering runs late.
      const schedule = () => {
        const time = mix.context.currentTime;
        next = Math.max(time, next);
        while (next < time + 0.25) {
          mix.step(index++, next);
          next += sixteenth;
        }
      };
      schedule();
      this.timer = window.setInterval(schedule, 80);
    }
  };

  dispose() {
    if (!this.mix) return;
    document.removeEventListener('visibilitychange', this.sync);
    window.clearInterval(this.timer);
    this.timer = undefined;
    void this.mix.context.close().catch(() => {});
    this.mix = undefined;
  }
}

export const audio = new AudioEngine();
