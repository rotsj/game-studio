import type { AudioSettings } from './platform';
import type { ProductionRecord } from './factory';

type Voice = { source: AudioBufferSourceNode; gain: GainNode };
export class WorkshopSound {
  private ctx?: AudioContext;
  private running = false;
  private config?: AudioSettings;
  private desired = new Set<string>();
  private loops = new Map<string, Voice>();
  private requested = new Set<string>();
  private effects = new Map<string, Promise<AudioBuffer>>();
  private voices = new Set<AudioBufferSourceNode>();
  private variation = 0;
  private session = 0;
  unlock() {
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      /* The same records drive visible cues. */
    }
  }
  private async buffer(name: string) {
    const response = await fetch('./audio/' + name + '.ogg');
    if (!response.ok) throw Error('Audio unavailable');
    return this.ctx!.decodeAudioData(await response.arrayBuffer());
  }
  private fadeLoop(name: string, duration: number) {
    const voice = this.loops.get(name);
    if (!voice || !this.ctx) return;
    const now = this.ctx.currentTime;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0, now, 0.08);
    voice.source.stop(now + duration);
    this.loops.delete(name);
  }
  private async startLoop(name: string) {
    if (this.requested.has(name) || this.loops.has(name) || !this.ctx) return;
    this.requested.add(name);
    try {
      const buffer = await this.buffer(name);
      const c = this.ctx;
      if (!this.running || !this.desired.has(name)) return;
      const source = c.createBufferSource(),
        gain = c.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = 0;
      gain.gain.linearRampToValueAtTime(
        name === 'room' ? 0.06 : 0.14,
        c.currentTime + 0.45,
      );
      source.connect(gain).connect(c.destination);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
      source.start();
      this.loops.set(name, { source, gain });
      if (name !== 'room')
        for (const id of this.loops.keys()) {
          if (id !== 'room' && id !== name) this.fadeLoop(id, 0.45);
        }
    } catch {
      /* Browsers without Opus continue with the visual ledger. */
    } finally {
      this.requested.delete(name);
    }
  }
  board(
    active: boolean,
    settings: AudioSettings,
    contract: number,
    silentRoom = false,
  ) {
    this.config = settings;
    this.running = active;
    this.desired = new Set(
      active && !silentRoom
        ? [
            ...(settings.music
              ? ['shift-' + Math.min(3, Math.floor(contract / 5))]
              : []),
            ...(settings.sfx ? ['room'] : []),
          ]
        : [],
    );
    if (active && (settings.sfx || settings.music)) this.unlock();
    for (const name of this.loops.keys()) {
      if (this.desired.has(name)) continue;
      if (name !== 'room' && active && settings.music && !silentRoom) continue;
      this.fadeLoop(name, active ? 0.4 : 0);
    }
    if (!active || !settings.sfx) {
      this.session++;
      for (const voice of this.voices) voice.stop();
    }
    if (!active) void this.ctx?.suspend().catch(() => {});
    else for (const name of this.desired) void this.startLoop(name);
  }
  async cue(family: ProductionRecord['cue']) {
    const c = this.ctx;
    if (!c || !this.running || !this.config?.sfx) return;
    const session = this.session;
    const name = family + '-' + (this.variation++ % 4);
    try {
      const pending = this.effects.get(name) ?? this.buffer(name);
      this.effects.set(name, pending);
      const buffer = await pending;
      if (
        session !== this.session ||
        c.state !== 'running' ||
        !this.running ||
        !this.config?.sfx
      )
        return;
      if (this.voices.size >= 5) this.voices.values().next().value?.stop();
      const source = c.createBufferSource(),
        gain = c.createGain();
      source.buffer = buffer;
      gain.gain.value = 0.36;
      source.connect(gain).connect(c.destination);
      this.voices.add(source);
      source.onended = () => {
        this.voices.delete(source);
        source.disconnect();
        gain.disconnect();
      };
      source.start();
      for (const [id, loop] of this.loops)
        if (id !== 'room') {
          loop.gain.gain.cancelScheduledValues(c.currentTime);
          loop.gain.gain.setTargetAtTime(0.055, c.currentTime, 0.018);
          loop.gain.gain.setTargetAtTime(0.14, c.currentTime + 0.16, 0.12);
        }
    } catch {
      this.effects.delete(name);
    }
  }
  dispose() {
    this.board(false, { music: false, sfx: false, reducedMotion: false }, 0);
    void this.ctx?.close().catch(() => {});
  }
}
