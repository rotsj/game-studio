import { beatDuration, sequence, songFor, type Run } from './game';

export const padColors = ['#ffacb7', '#f7d185', '#b9e8e4'];
const names = ['LOW', 'MID', 'HIGH'];
const tau = Math.PI * 2;
const dust = new Image();
dust.src = './instrument/resonance.webp';
const emblems = [
  new Path2D('M-8 0 Q0 -11 8 0 Q0 11 -8 0 Z M-2 0 Q0 -3 2 0 Q0 3 -2 0 Z'),
  new Path2D('M0 -7L7 0 0 7 -7 0Z M0 -2L2 0 0 2 -2 0Z'),
  new Path2D('M0 -9L2 -2 8 0 2 2 0 9 -2 2 -8 0 -2 -2Z'),
];
type Impact = { pad: number; time: number; kind: 'ring' | 'fracture' };
type Bridge = { a: number; b: number; time: number };

export class Score {
  private ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  private impacts: Impact[] = Array.from({ length: 12 }, () => ({ pad: 0, time: 2, kind: 'ring' }));
  private cursor = 0;
  private untilStaticRefresh = 0;
  private cachedRound = '';
  private notes: ReturnType<typeof sequence> = [];
  private bridge?: Bridge;
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
  }

  resize() {
    this.untilStaticRefresh = 0;
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio, 2, 1100 / Math.max(this.width, 1));
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  contact(pad: number, fracture = false) {
    this.untilStaticRefresh = 0;
    Object.assign(this.impacts[this.cursor], {
      pad,
      time: 0,
      kind: fracture ? 'fracture' : 'ring',
    });
    this.cursor = (this.cursor + 1) % this.impacts.length;
  }

  join(a: number, b: number) {
    this.bridge = { a, b, time: 0 };
  }

  private line(x1: number, y1: number, x2: number, y2: number, color: string, width = 1) {
    const c = this.ctx;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  }

  private symbol(pad: number, x: number, y: number, scale: number, color: string) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.strokeStyle = color;
    c.lineWidth = 1.5 / scale;
    c.stroke(emblems[pad]);
    c.restore();
  }

  draw(r: Run, active: Set<number>, reduced: boolean, calibration: number, dt = 0) {
    // Static beat markers and their decimal countdown change at most every tenth of a second.
    // Contacts, releases and resizes invalidate immediately.
    if (reduced && dt > 0) {
      this.untilStaticRefresh -= dt;
      if (this.untilStaticRefresh > 0) return;
      this.untilStaticRefresh = 0.05;
    }
    const c = this.ctx,
      w = this.width,
      h = this.height;
    const beat = beatDuration(r),
      song = songFor(r);
    const roundKey = `${r.seed}/${r.level}/${r.round}`;
    if (roundKey !== this.cachedRound) {
      this.cachedRound = roundKey;
      this.notes = sequence(r);
    }
    const notes = this.notes;
    const line = h - 40,
      top = 43;
    const pitch = (line - top) / 3;
    const x = (p: number) => (w * (p + 0.5)) / 3;
    const time = r.time + (r.phase === 'answer' ? calibration : 0);
    const yAt = (b: number) => {
      const remaining = b + 1 - time / beat;
      return line - (reduced ? Math.ceil(remaining - 0.15) : remaining) * pitch;
    };
    c.clearRect(0, 0, w, h);
    c.textAlign = 'center';
    c.font = '12px Atkinson, sans-serif';
    for (let i = 0; i < 3; i++) {
      const px = x(i);
      this.line(px, top, px, line, '#b8afa938');
      c.fillStyle = '#e0cfba';
      c.fillText(names[i], px, 26);
      this.line(px - 27, 22, px - 39, 22, '#bb977a94');
      this.line(px + 27, 22, px + 39, 22, '#bb977a94');
    }
    const phaseBeats = time / beat;
    c.save();
    c.beginPath();
    c.rect(0, top, w, line - top + 18);
    c.clip();
    for (let b = Math.floor(phaseBeats) - 1; b <= Math.ceil(phaseBeats) + 2; b++) {
      const yy = yAt(b);
      c.setLineDash(b % 4 === 0 ? [] : [2, 6]);
      this.line(12, yy, w - 12, yy, b % 4 === 0 ? '#d4c7b74a' : '#d4c7b726');
    }
    c.setLineDash([]);
    this.line(7, line, w - 7, line, '#fae2b9ba', 1.8);
    for (let i = 0; i < 3; i++) {
      const px = x(i);
      c.fillStyle = active.has(i) ? padColors[i] : '#24212e';
      c.strokeStyle = padColors[i];
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(px, line, 15, 0, tau);
      c.fill();
      c.stroke();
      this.symbol(i, px, line, 0.83, active.has(i) ? '#292432' : padColors[i]);
    }
    if (r.phase === 'listen' || r.phase === 'answer') {
      notes.forEach((note, index) => {
        if (r.judged.includes(index)) return;
        const pending = r.pending.find((p) => p.note === index);
        const yy = yAt(note.beat),
          px = x(note.pad),
          color = padColors[note.pad];
        const tail = yy - (note.hold ?? 0) * pitch;
        if (yy < top - 13 || (tail > line + 18 && !pending)) return;
        const head = pending ? line : yy;
        if (note.chord) {
          const partner = notes[index + 1];
          if (partner?.chord && partner.beat === note.beat) {
            c.setLineDash([6, 3]);
            this.line(px, head, x(partner.pad), head, '#ffb3cb', 2);
            c.setLineDash([]);
          }
        }
        if (note.hold) {
          const end = pending
            ? line - (Math.max(0, pending.started + note.hold * beat - time) * pitch) / beat
            : tail;
          c.fillStyle = '#4b777c';
          c.strokeStyle = '#c2fbf2';
          c.lineWidth = 1.8;
          c.beginPath();
          c.roundRect(px - 5, Math.min(end, head) - 4, 10, Math.abs(head - end) + 8, 5);
          c.fill();
          c.stroke();
          this.line(px - 8, end, px + 8, end, '#e4ffef', 3);
          if (pending) {
            const progress = Math.max(
              0,
              Math.min(1, (time - pending.started) / (note.hold * beat)),
            );
            c.strokeStyle = '#e2fff6';
            c.lineWidth = 3;
            c.beginPath();
            c.arc(px, line, 21, -Math.PI / 2, -Math.PI / 2 + progress * tau);
            c.stroke();
          }
          c.font = '11px Atkinson, sans-serif';
          c.textAlign = 'left';
          c.fillStyle = '#edfff9';
          c.fillText(pending ? 'LIFT' : 'HOLD', px + 12, end + 3);
          c.textAlign = 'center';
        } else if (!reduced) {
          // Each family has its own engraving along the short approach tail.
          const q = ['pulse', 'offbeat', 'chord', 'hold', 'call-response', 'mutation'].indexOf(
            song.family,
          );
          for (let k = 0; k < 3; k++) {
            const start = px + (k - 1) * (q === 2 ? 5 : 3),
              l = 13 + ((q * 7 + k * 5) % 24);
            this.line(
              start,
              head - 8,
              start + (q % 2 ? 3 : 0),
              head - l,
              color + '88',
              k === 1 ? 2 : 1,
            );
          }
        }
        c.fillStyle = color;
        c.strokeStyle = '#241f2d';
        c.lineWidth = 1.6;
        c.beginPath();
        if (note.chord) {
          c.moveTo(px, head - 14);
          c.lineTo(px + 14, head);
          c.lineTo(px, head + 14);
          c.lineTo(px - 14, head);
          c.closePath();
        } else {
          c.arc(px, head, 11, 0, tau);
        }
        c.fill();
        c.stroke();
        this.symbol(note.pad, px, head, 0.74, '#2b2631');
        if (reduced && !pending) {
          const remaining = (note.beat + 1) * beat - time;
          c.fillStyle = '#ffedda';
          c.font = '11px Atkinson, sans-serif';
          c.fillText(remaining <= 0.09 ? 'NOW' : remaining.toFixed(1) + 's', px, head - 18);
        }
      });
    }
    c.restore();
    for (const impact of this.impacts) {
      impact.time += reduced && dt ? 0.05 : dt;
      if (impact.time >= 0.18) {
        if (
          !reduced &&
          impact.kind === 'ring' &&
          impact.time < 2 &&
          dust.complete &&
          dust.naturalWidth
        ) {
          const frame = Math.min(23, Math.floor(impact.time * 12));
          c.globalAlpha = 0.35 * (1 - impact.time / 2);
          c.drawImage(
            dust,
            (frame % 8) * 64,
            Math.floor(frame / 8) * 128 + 32,
            64,
            64,
            x(impact.pad) - 38,
            line - 38,
            76,
            76,
          );
          c.globalAlpha = 1;
        }
        continue;
      }
      const t = impact.time / 0.18,
        px = x(impact.pad);
      c.globalAlpha = 1 - t;
      if (impact.kind === 'fracture') {
        c.strokeStyle = '#ff97a8';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(px - 14, line - 14);
        c.lineTo(px + 2, line - 3);
        c.lineTo(px - 3, line + 5);
        c.lineTo(px + 13, line + 14);
        c.stroke();
      } else {
        c.strokeStyle = padColors[impact.pad];
        c.lineWidth = 2;
        c.beginPath();
        c.arc(px, line, reduced ? 20 : 17 + 16 * t, 0, tau);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    if (this.bridge && (this.bridge.time += reduced && dt ? 0.05 : dt) < 0.16) {
      this.line(x(this.bridge.a), line, x(this.bridge.b), line, '#ffbbd4', 3);
    }
    c.fillStyle = '#dfd1bd';
    c.font = '11px Atkinson, sans-serif';
    c.textAlign = 'left';
    c.fillText('STRIKE LINE', 12, h - 10);
    c.textAlign = 'right';
    c.fillText(
      r.phase === 'count'
        ? 'COUNT IN'
        : 'BEAT ' + Math.min(song.beats, Math.max(1, Math.floor(phaseBeats))) + ' / ' + song.beats,
      w - 12,
      h - 10,
    );
    if (r.phase === 'count') {
      c.textAlign = 'center';
      c.font = '600 64px Barlow, sans-serif';
      c.fillStyle = '#f6dcb1';
      c.fillText(String(Math.max(1, 2 - Math.floor(r.time / beat))), w / 2, (top + line) / 2 + 15);
    }
  }
}
