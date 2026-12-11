import type { AudioSettings } from './platform';
import { cards, type Run } from './rules';

type Stem = { media: HTMLAudioElement; gain: GainNode; source: MediaElementAudioSourceNode };
export class Sound {
  private context?: AudioContext;
  private active = false;
  private biome = -1;
  private combat = false;
  private generation = 0;
  private stems: Stem[] = [];
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private voices = new Set<AudioBufferSourceNode>();
  constructor(public settings: AudioSettings) {}
  private unlock() {
    try {
      this.context ??= new AudioContext();
      void this.context.resume().catch(() => {});
    } catch {
      /* The journal carries all consequential cues in text. */
    }
  }
  scene(biome: number, combat: boolean) {
    if (this.biome !== biome) {
      this.releaseStems();
      this.biome = biome;
    }
    this.combat = combat;
    this.mix();
  }
  resume() {
    this.active = true;
    if (this.settings.music || this.settings.sfx) this.unlock();
    this.mix();
  }
  private releaseStems() {
    for (const { media, source, gain } of this.stems) {
      media.pause();
      media.removeAttribute('src');
      media.load();
      source.disconnect();
      gain.disconnect();
    }
    this.stems = [];
  }
  mix() {
    const c = this.context;
    if (!this.active || !c || this.biome < 0 || !this.settings.music) {
      this.stems.forEach(({ media }) => media.pause());
      return;
    }
    if (!this.stems.length) {
      this.stems = ['forest', 'combat'].map((part) => {
        const media = new Audio(`./sound/${part}-${this.biome}.ogg`);
        media.loop = true;
        if (part === 'combat')
          media.addEventListener('playing', () => {
            const bed = this.stems[0]?.media;
            if (bed && Math.abs(media.currentTime - bed.currentTime) > 0.05)
              media.currentTime = bed.currentTime;
          });
        const source = c.createMediaElementSource(media);
        const gain = c.createGain();
        gain.gain.value = 0;
        source.connect(gain).connect(c.destination);
        return { media, source, gain };
      });
    }
    this.stems.forEach(({ media, gain }, i) => {
      if (media.paused) void media.play().catch(() => {});
      gain.gain.setTargetAtTime(i ? (this.combat ? 0.31 : 0) : 0.48, c.currentTime, 0.14);
    });
  }
  stop() {
    this.active = false;
    this.generation++;
    this.voices.forEach((source) => source.stop());
    this.stems.forEach(({ media }) => media.pause());
    void this.context?.suspend().catch(() => {});
  }
  dispose() {
    this.stop();
    this.releaseStems();
    void this.context?.close().catch(() => {});
  }
  async cue(name: string, level = 0.66) {
    const c = this.context;
    if (!this.active || !c || !this.settings.sfx) return;
    const generation = this.generation;
    let pending = this.buffers.get(name);
    if (!pending) {
      pending = fetch(`./sound/${name}.ogg`)
        .then((r) => {
          if (!r.ok) throw Error('Cue unavailable');
          return r.arrayBuffer();
        })
        .then((b) => c.decodeAudioData(b))
        .catch(() => {
          this.buffers.delete(name);
          return null;
        });
      this.buffers.set(name, pending);
    }
    const buffer = await pending;
    if (!buffer || generation !== this.generation || !this.settings.sfx || !this.active) return;
    if (this.voices.size >= 6) this.voices.values().next().value?.stop();
    const source = c.createBufferSource(),
      gain = c.createGain();
    source.buffer = buffer;
    gain.gain.value = level;
    source.connect(gain).connect(c.destination);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      gain.disconnect();
    };
    this.voices.add(source);
    this.stems.forEach(({ gain: music }) => {
      const now = c.currentTime,
        target = music === this.stems[0]?.gain ? 0.48 : this.combat ? 0.31 : 0;
      music.gain.cancelScheduledValues(now);
      music.gain.setTargetAtTime(target * 0.57, now, 0.02);
      music.gain.setTargetAtTime(target, now + 0.18, 0.16);
    });
    source.start();
  }
  tone(frequency: number, duration: number, volume: number) {
    const c = this.context;
    if (!c || !this.active || !this.settings.sfx || c.state !== 'running') return;
    const reed = c.createOscillator(),
      envelope = c.createGain();
    reed.type = 'triangle';
    reed.frequency.value = frequency;
    envelope.gain.setValueAtTime(0.0001, c.currentTime);
    envelope.gain.exponentialRampToValueAtTime(volume, c.currentTime + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);
    reed.connect(envelope).connect(c.destination);
    reed.start();
    reed.stop(c.currentTime + duration);
    reed.onended = () => {
      reed.disconnect();
      envelope.disconnect();
    };
  }
  combo(step: number) {
    const frequency = 196 * 2 ** (Math.max(0, Math.min(11, Math.floor(step))) / 12);
    this.tone(frequency, 0.15, 0.043);
    this.tone(frequency * 1.5, 0.1, 0.018);
  }
  resolved(prev: Run, next: Run, cardId?: string) {
    const card = cards.find((c) => c.id === cardId);
    if (card) {
      void this.cue('play-' + card.kind);
      this.combo(next.lastBloom ? 2 : next.chain.length - 1);
      const fx = next.lastBloom
        ? 'bloom'
        : next.spirit < prev.spirit
          ? 'reflection'
          : next.poison > prev.poison
            ? 'venom'
            : next.weak > prev.weak
              ? 'weaken'
              : next.thorns > prev.thorns
                ? 'thorns'
                : next.guard > prev.guard
                  ? 'guard'
                  : next.foe < prev.foe
                    ? 'hit'
                    : next.spirit > prev.spirit
                      ? 'restore'
                      : next.league > prev.league
                        ? 'travel'
                        : undefined;
      if (fx) void this.cue(fx);
    }
    if (next.phase === 'won') void this.cue('clear');
    else if (next.phase === 'lost') void this.cue('loss');
    else if (next.phase === 'reward') void this.cue(next.foe === 0 ? 'defeat' : 'dawn');
    else if (next.phase === 'route')
      void this.cue(next.collection.length > prev.collection.length ? 'reward' : 'skip');
    else if (prev.phase === 'route') void this.cue(next.route);
    else if (prev.phase === 'lost') void this.cue('retry');
    else if (next.turn > prev.turn) {
      void this.cue('intent');
      void this.cue(next.spirit < prev.spirit ? 'hit' : 'guarded', 0.42);
    }
    const dealt =
      (!card && next.phase === 'battle') || (card && next.hand.length >= prev.hand.length);
    if (dealt && next.hand.length)
      void this.cue('draw-' + cards.find((c) => c.id === next.hand.at(-1))!.kind, 0.41);
  }
}
