// This file is owned by this application; no portfolio runtime dependency.
export type AudioSettings = { music: boolean; sfx: boolean; reducedMotion: boolean };
export const defaultAudio = (): AudioSettings => ({
  music: true,
  sfx: true,
  reducedMotion:
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
});
export function notice(message: string) {
  if (typeof document === 'undefined') return;
  let n = document.getElementById('platform-notice');
  if (!n) {
    n = document.createElement('aside');
    n.id = 'platform-notice';
    n.setAttribute('role', 'status');
    n.style.cssText =
      'position:fixed;bottom:max(8px,env(safe-area-inset-bottom));left:8px;right:8px;z-index:9999;padding:10px;background:#182329;color:#fff;font:14px system-ui;border:1px solid #eee;pointer-events:none';
    document.body.append(n);
  }
  n.textContent = message;
  setTimeout(() => n?.remove(), 6500);
}
export function readStored<T>(
  key: string,
  fallback: () => T,
  valid: (value: unknown) => value is T,
  migrate?: (value: unknown) => unknown,
): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    const parsed: unknown = JSON.parse(raw);
    const value = migrate ? migrate(parsed) : parsed;
    if (valid(value)) return value;
    notice('This save could not be read. A fresh journey is ready.');
  } catch {
    notice('Save storage is unavailable. You can still play this session.');
  }
  return fallback();
}
export function writeStored(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    notice('Progress could not be saved. Keep this game open to continue.');
    return false;
  }
}
export type SoundEvent =
  | 'linked'
  | 'valve'
  | 'blocked'
  | 'success'
  | 'medal'
  | 'failure'
  | 'bell'
  | 'unlock'
  | 'daily'
  | 'preview';

export class Sound {
  private context?: AudioContext;
  private active = false;
  private musicStarted = false;
  private generation = 0;
  private variant = 0;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private loops = new Map<string, AudioBufferSourceNode>();
  private loopGains = new Map<string, { gain: GainNode; volume: number }>();
  private effects = new Set<AudioBufferSourceNode>();
  private oscillators = new Set<OscillatorNode>();
  private audioSettings: AudioSettings;
  constructor(
    settings: AudioSettings,
    _notes = [130.81, 164.81, 196, 261.63],
    private wave: OscillatorType = 'sine',
  ) {
    this.audioSettings = settings;
  }
  get settings() {
    return this.audioSettings;
  }
  set settings(settings: AudioSettings) {
    this.audioSettings = settings;
    if (!settings.music) this.stopLoops();
    else if (this.active) this.startLoops();
    if (!settings.sfx) this.stopEffects();
  }
  unlock() {
    try {
      this.context ??= new AudioContext();
      void this.context
        .resume()
        .then(() => {
          if (this.active) this.startLoops();
        })
        .catch(() => {});
    } catch {
      /* Visual feedback remains available. */
    }
  }
  private voice(
    frequency: number,
    duration: number,
    volume: number,
    music: boolean,
    type: OscillatorType = this.wave,
  ) {
    if (
      !(music ? this.settings.music : this.settings.sfx) ||
      !this.context ||
      this.context.state !== 'running'
    )
      return;
    const c = this.context;
    this.makeRoom();
    const osc = c.createOscillator();
    this.oscillators.add(osc);
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, c.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + duration + 0.02);
    osc.onended = () => {
      this.oscillators.delete(osc);
      osc.disconnect();
      gain.disconnect();
    };
  }
  tone(frequency = 440, duration = 0.12, volume = 0.07, music = false) {
    this.voice(frequency, duration, volume, music);
  }
  /** A brief glass-and-brass turn cue. Each surge step rises one semitone. */
  turn(combo = 0, cascade = 1) {
    const step = Math.max(0, Math.min(11, Math.floor(combo)));
    const size = Math.max(1, Math.min(8, cascade));
    const pitch = 246.94 * 2 ** (step / 12);
    this.voice(pitch, 0.085 + size * 0.006, 0.055 + size * 0.003, false, 'sine');
    this.voice(pitch * 0.498, 0.035, 0.024, false, 'triangle');
    this.play('turn');
    if (cascade > 0) this.play(`water-${(this.variant++ % 6) + 1}`);
    if (combo >= 3) this.play(`surge-${Math.min(5, Math.floor(combo))}`);
  }
  private load(name: string): Promise<AudioBuffer> {
    let buffer = this.buffers.get(name);
    if (!buffer) {
      const context = this.context!;
      const url = new URL(`audio/${name}.ogg`, document.baseURI);
      buffer = fetch(url)
        .then((response) => {
          if (!response.ok) throw new Error('Audio unavailable');
          return response.arrayBuffer();
        })
        .then((bytes) => context.decodeAudioData(bytes));
      this.buffers.set(name, buffer);
      void buffer.catch(() => this.buffers.delete(name));
    }
    return buffer;
  }
  private play(name: string, loop = false, volume = 0.3) {
    if (
      !this.context ||
      typeof document === 'undefined' ||
      !(loop ? this.settings.music : this.settings.sfx)
    )
      return;
    const generation = this.generation;
    const context = this.context;
    void this.load(name)
      .then((buffer) => {
        if (
          generation !== this.generation ||
          context.state !== 'running' ||
          !(loop ? this.settings.music && this.active : this.settings.sfx) ||
          (loop && this.loops.has(name))
        )
          return;
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffer;
        source.loop = loop;
        gain.gain.value = volume;
        source.connect(gain);
        gain.connect(context.destination);
        source.onended = () => {
          this.effects.delete(source);
          source.disconnect();
          gain.disconnect();
        };
        if (loop) {
          this.loops.set(name, source);
          this.loopGains.set(name, { gain, volume });
        } else {
          this.makeRoom();
          this.effects.add(source);
        }
        source.start();
      })
      .catch(() => {
        /* Synthesis remains available if a codec is unavailable. */
      });
  }
  event(event: SoundEvent, variant = 1) {
    const choices: Record<SoundEvent, string> = {
      linked: `gear-${Math.max(1, Math.min(4, Math.floor(variant)))}`,
      blocked: `blocked-${Math.max(1, Math.min(4, Math.floor(variant)))}`,
      success: `completion-${Math.max(1, Math.min(3, Math.floor(variant)))}`,
      medal: `medal-${Math.max(1, Math.min(3, Math.floor(variant)))}`,
      valve: 'valve',
      failure: 'failure',
      bell: 'bell',
      unlock: 'unlock',
      daily: 'daily',
      preview: 'preview',
    };
    if (['success', 'medal', 'failure', 'bell', 'unlock', 'daily'].includes(event)) this.duck();
    this.play(choices[event]);
  }
  private duck() {
    if (!this.settings.sfx || !this.context) return;
    const now = this.context.currentTime;
    for (const { gain, volume } of this.loopGains.values()) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(volume * 0.45, now, 0.04);
      gain.gain.setTargetAtTime(volume, now + 0.65, 0.2);
    }
  }
  private startLoops() {
    const generation = this.generation;
    const start = () => {
      if (!this.active || generation !== this.generation) return;
      this.play('sea-bed', true, 0.12);
      this.play('harbour-bed', true, 0.12);
      if (this.musicStarted) this.play('harbour-music', true, 0.15);
    };
    const worker = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker;
    if (!worker || worker.controller) {
      start();
      return;
    }
    // Let the initial offline installation finish before requesting its large
    // sound stems. Fall back promptly when service workers are unavailable.
    void new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timeout);
        worker.removeEventListener('controllerchange', finish);
        resolve();
      };
      const timeout = setTimeout(finish, 3000);
      worker.addEventListener('controllerchange', finish, { once: true });
      if (worker.controller) finish();
    })
      .then(start)
      .catch(start);
  }
  private stopLoops() {
    this.generation++;
    for (const source of this.loops.values()) source.stop();
    this.loops.clear();
    this.loopGains.clear();
  }
  private stopEffects() {
    for (const source of this.effects) source.stop();
    this.effects.clear();
    for (const oscillator of this.oscillators) oscillator.stop();
    this.oscillators.clear();
  }
  private makeRoom() {
    if (this.effects.size + this.oscillators.size < 4) return;
    const effect = this.effects.values().next().value;
    if (effect) {
      effect.stop();
      this.effects.delete(effect);
      return;
    }
    const oscillator = this.oscillators.values().next().value;
    if (oscillator) {
      oscillator.stop();
      this.oscillators.delete(oscillator);
    }
  }
  /** Begin a fresh chart with the harbour bed before the first release. */
  beginChart() {
    this.musicStarted = false;
    const music = this.loops.get('harbour-music');
    music?.stop();
    this.loops.delete('harbour-music');
    this.loopGains.delete('harbour-music');
    this.generation++;
    if (this.active) this.startLoops();
  }
  /** Music enters after the first legal release, and survives pause/resume. */
  startMusic() {
    if (this.musicStarted) return;
    this.musicStarted = true;
    if (this.active) this.startLoops();
  }
  start() {
    this.active = true;
    this.startLoops();
  }
  stop() {
    this.active = false;
    this.stopLoops();
    this.stopEffects();
    void this.context?.suspend().catch(() => {});
  }
  resume() {
    this.unlock();
    this.start();
  }
  dispose() {
    this.stop();
    void this.context?.close().catch(() => {});
  }
}
export function registerPWA() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  void navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then((reg) => {
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller)
            notice('An update is ready. Close all game windows to apply it safely.');
        });
      });
    })
    .catch(() => notice('Offline installation is unavailable. Online play still works.'));
}
