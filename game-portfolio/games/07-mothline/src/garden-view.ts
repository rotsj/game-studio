// Keep Pixi usable under the arcade's strict script-src policy.
import 'pixi.js/unsafe-eval';
import { Application, Graphics } from 'pixi.js';
import { position, pathX, routeFor, blockedSlots, type Garden } from './rules';
export class Conservatory {
  private app = new Application();
  private ground = new Graphics();
  private lamps = new Graphics();
  private moths = new Graphics();
  private garden = -1;
  private lampState = '';
  private disposed = false;
  async init(host: HTMLElement, g: Garden, selected: number) {
    await this.app.init({
      width: 400,
      height: 470,
      background: '#56bc3b',
      antialias: true,
      resolution: Math.min(devicePixelRatio, 2),
      autoDensity: true,
      autoStart: false,
      // WebGL context creation can fail on iOS under memory pressure. Pixi's
      // Canvas renderer preserves the same interactive garden when that occurs.
      preference: ['webgl', 'canvas'],
    });
    if (this.disposed) {
      this.app.destroy(true);
      return;
    }
    host.prepend(this.app.canvas);
    this.app.canvas.dataset.renderer = 'pixi';
    this.app.canvas.dataset.ready = 'true';
    this.app.stage.addChild(this.ground, this.lamps, this.moths);
    this.draw(g, selected);
  }
  draw(g: Garden, selected: number) {
    if (this.disposed || !this.app.renderer) return;
    if (this.garden !== g.garden) {
      this.garden = g.garden;
      this.drawGround(g);
    }
    const lampState = `${g.garden}/${selected}/${g.lamps
      .map((lamp) => `${lamp.slot}:${lamp.kind}:${lamp.level}:${lamp.branch}`)
      .join('|')}`;
    if (this.lampState !== lampState) {
      this.lampState = lampState;
      this.drawLamps(g, selected);
    }
    this.drawMoths(g);
    this.app.renderer.render(this.app.stage);
  }
  private drawGround(g: Garden) {
    const d = this.ground;
    d.clear();
    d.rect(0, 0, 400, 470).fill(0x72c94d);
    for (let i = 0; i < 45; i++) {
      const x = (i * 97 + 19) % 400,
        y = (i * 61 + 33) % 470;
      d.ellipse(x, y, 7, 3).fill({ color: 0x2b8e3f, alpha: 0.25 });
      if (i % 7 === 0) {
        d.circle(x, y, 4).fill(0xfff19a);
        d.circle(x, y, 1.5).fill(0xf79130);
      }
    }
    const lines =
      routeFor(g.garden) === 'split' ? [0, 1] : routeFor(g.garden) === 'crosswind' ? [0, 2] : [0];
    for (const id of lines) {
      for (let n = 0; n <= 50; n++) {
        const y = n * 0.1,
          x = pathX(g.garden, y, id) * 100;
        if (n === 0) d.moveTo(x, 15);
        else d.lineTo(x, 20 + y * 84);
      }
      d.stroke({ width: 25, color: 0xb27936, alpha: 0.75 });
      for (let n = 0; n <= 50; n++) {
        const y = n * 0.1,
          x = pathX(g.garden, y, id) * 100;
        if (n === 0) d.moveTo(x, 15);
        else d.lineTo(x, 20 + y * 84);
      }
      d.stroke({ width: 18, color: 0xf3c77f, alpha: 0.95 });
    }
    for (let x = 18; x < 400; x += 52)
      d.moveTo(x, 0).lineTo(x, 470).stroke({ width: 1, color: 0x147c5b, alpha: 0.18 });
    for (let y = 20; y < 470; y += 52)
      d.moveTo(0, y).lineTo(400, y).stroke({ width: 1, color: 0x147c5b, alpha: 0.12 });
    d.roundRect(12, 8, 376, 452, 32).stroke({ width: 4, color: 0xffd32f, alpha: 0.9 });
    d.moveTo(20, 440).lineTo(380, 440).stroke({ width: 7, color: 0x12a9e8, alpha: 0.9 });
  }
  private drawLamps(g: Garden, selected: number) {
    const d = this.lamps;
    d.clear();
    for (let i = 0; i < 16; i++) {
      const p = position(i),
        x = p.x * 100,
        y = 20 + p.y * 84,
        l = g.lamps.find((l) => l.slot === i);
      if (blockedSlots(g.garden).includes(i)) {
        d.ellipse(x, y, 33, 24).fill(0x19ace0).stroke({ color: 0xb8f8fe, width: 3 });
        d.ellipse(x + 7, y - 5, 13, 5).stroke({ color: 0x79e8f8, width: 2 });
        continue;
      }
      if (l) {
        const color = l.kind === 'amber' ? 0xff9f1c : l.kind === 'moon' ? 0x12d8e8 : 0xe647a9;
        d.circle(x, y, l.kind === 'moon' ? 58 : 38).fill({ color, alpha: 0.075 });
        d.circle(x, y, 19).fill({ color, alpha: 0.14 });
        d.poly([x - 15, y + 6, x + 15, y + 6, x + 20, y + 21, x - 20, y + 21])
          .fill(0x8f582f)
          .stroke({ color: 0x5d3b2b, width: 2 });
        if (l.kind === 'prism')
          d.poly([x, y - 23, x + 18, y + 8, x - 18, y + 8])
            .fill(color)
            .stroke({ color: 0xffffff, width: 3 });
        else if (l.kind === 'moon') {
          d.circle(x, y - 6, 17)
            .fill(color)
            .stroke({ color: 0xffffff, width: 3 });
          d.circle(x + 6, y - 11, 11).fill(0x258fb9);
        } else {
          d.roundRect(x - 15, y - 20, 30, 28, 5)
            .fill(color)
            .stroke({ color: 0xffef9a, width: 3 });
          d.poly([x - 20, y - 20, x, y - 31, x + 20, y - 20]).fill(0xb34f24);
          d.circle(x, y - 5, 6).fill(0xfff7b2);
        }

        d.moveTo(x - 7, y + 12)
          .lineTo(x + 7, y + 12)
          .stroke({ width: 3, color: 0x173b75 });
        for (let a = 0; a < l.level; a++) d.circle(x - 6 + a * 6, y + 20, 3).fill(0xffffff);
      } else {
        d.circle(x, y, 14).stroke({ width: 2, color: 0xffffff, alpha: 0.8 });
        d.circle(x, y, 3).fill(0x147c5b);
      }
      if (i === selected) d.circle(x, y, 25).stroke({ width: 4, color: 0xffffff });
    }
  }
  private drawMoths(g: Garden) {
    const d = this.moths;
    d.clear();
    for (const m of g.moths) {
      if (m.y < 0) continue;
      const x = m.x * 100,
        y = 20 + m.y * 84,
        wing = m.kind === 'tank' ? 14 : m.kind === 'fast' ? 8 : 11,
        flutter = Math.sin(g.time * 18 + m.id) * 2;
      d.poly([x, y, x - wing, y - 8 - flutter, x - wing - 3, y + 5, x - 2, y + 4]).fill(
        m.kind === 'tank' || m.kind === 'armored'
          ? 0x742bc8
          : m.kind === 'shade'
            ? 0x243b84
            : m.kind === 'fast'
              ? 0xff4f75
              : 0xffe34d,
      );
      d.poly([x, y, x + wing, y - 8 - flutter, x + wing + 3, y + 5, x + 2, y + 4]).fill(
        m.kind === 'tank' || m.kind === 'armored'
          ? 0x742bc8
          : m.kind === 'shade'
            ? 0x243b84
            : m.kind === 'fast'
              ? 0xff4f75
              : 0xffe34d,
      );
      d.moveTo(x, y - 5)
        .lineTo(x, y + 7)
        .stroke({ width: 3, color: 0xffffff });
    }
  }
  dispose() {
    this.disposed = true;
    if (this.app.renderer) this.app.destroy(true, { children: true });
  }
}
