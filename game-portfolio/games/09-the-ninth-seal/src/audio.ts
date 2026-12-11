import type { AudioSettings } from './platform';

const rooms = ['rain-window', 'clock-office', 'night-stacks'];
export class ArchiveSound {
  private context?: AudioContext;
  private roomGain?: GainNode;
  private roomSource?: AudioBufferSourceNode;
  private chord: OscillatorNode[] = [];
  private playing = false;
  private room = '';
  private lastRoom?: { name: string; buffer: Promise<AudioBuffer> };
  private roomTicket = 0;
  private generation = 0;
  private stamp = 0;
  private voices = new Set<AudioBufferSourceNode>();
  private effects = new Map<string, Promise<AudioBuffer>>();

  constructor(public settings: AudioSettings) {}

  unlock() {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.roomGain = this.context.createGain();
        this.roomGain.gain.value = .46;
        this.roomGain.connect(this.context.destination);
      }
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
    } catch { /* The archive can be played silently. */ }
  }

  private async load(name: string) {
    const response = await fetch('./archive/sound/' + name + '.ogg');
    if (!response.ok) throw new Error('Audio unavailable');
    return this.context!.decodeAudioData(await response.arrayBuffer());
  }

  cue(name: string) {
    if (!this.context || !this.settings.sfx) return;
    if (name === 'paper') name = 'paper-' + (1 + this.stamp++ % 3);
    const ctx = this.context, generation = this.generation;
    let buffer = this.effects.get(name);
    if (!buffer) {
      buffer = this.load(name);
      this.effects.set(name, buffer);
    }
    void buffer.then(decoded => {
      if (generation !== this.generation || !this.settings.sfx) return;
      const oldest = this.voices.values().next().value;
      if (oldest && this.voices.size >= 4) {
        this.voices.delete(oldest);
        oldest.stop();
      }
      const voice = ctx.createBufferSource();
      voice.buffer = decoded;
      voice.connect(ctx.destination);
      this.voices.add(voice);
      voice.onended = () => { voice.disconnect(); this.voices.delete(voice); };
      voice.start();
      const gain = this.roomGain!.gain;
      gain.cancelScheduledValues(ctx.currentTime);
      gain.setTargetAtTime(.24, ctx.currentTime, .02);
      gain.setTargetAtTime(.46, ctx.currentTime + decoded.duration * .8, .14);
    }).catch(() => this.effects.delete(name));
  }

  scene(caseIndex: number, harmonic: boolean) {
    if (caseIndex < 0 || !this.context || !this.playing || !this.settings.music) { this.stopBeds(); return; }
    const ctx = this.context, nextRoom = rooms[Math.floor(caseIndex / 4)];
    if (this.room !== nextRoom) {
      this.stopBeds();
      this.room = nextRoom;
      const ticket = this.roomTicket;
      if (this.lastRoom?.name !== nextRoom) this.lastRoom = { name: nextRoom, buffer: this.load(nextRoom) };
      void this.lastRoom.buffer.then(buffer => {
        if (ticket !== this.roomTicket) return;
        const source = ctx.createBufferSource();
        source.buffer = buffer; source.loop = true; source.connect(this.roomGain!);
        source.start(); this.roomSource = source;
      }).catch(() => { if (ticket === this.roomTicket) { this.room = ''; this.lastRoom = undefined; } });
    }
    if (harmonic && !this.chord.length) {
      for (const frequency of [82.407, 123.471]) {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.frequency.value = frequency; gain.gain.value = 0;
        gain.gain.setTargetAtTime(.018, ctx.currentTime, .36);
        osc.connect(gain); gain.connect(this.roomGain!); osc.start();
        osc.onended = () => { gain.disconnect(); osc.disconnect(); };
        this.chord.push(osc);
      }
    } else if (!harmonic) this.stopChord();
  }

  private stopChord() {
    this.chord.forEach(osc => osc.stop());
    this.chord = [];
  }
  private stopBeds() {
    this.roomTicket++; this.room = '';
    this.roomSource?.stop(); this.roomSource?.disconnect(); this.roomSource = undefined;
    this.stopChord();
  }
  stop() {
    this.playing = false; this.generation++;
    this.voices.forEach(voice => voice.stop());
    this.stopBeds();
  }
  resume() { this.unlock(); this.playing = true; }
}
