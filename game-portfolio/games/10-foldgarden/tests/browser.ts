import { test as base, expect } from '@playwright/test';

// Keep automated game interactions silent without changing production audio.
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(() => {
      const connect = AudioNode.prototype.connect as (
        this: AudioNode,
        destination: AudioNode | AudioParam,
        output?: number,
        input?: number,
      ) => AudioNode | void;
      const outputs = new WeakMap<BaseAudioContext, GainNode>();
      AudioNode.prototype.connect = function (
        this: AudioNode,
        destination: AudioNode | AudioParam,
        output?: number,
        input?: number,
      ) {
        if (destination instanceof AudioDestinationNode) {
          let muted = outputs.get(this.context);
          if (!muted) {
            muted = this.context.createGain();
            muted.gain.value = 0;
            connect.call(muted, destination);
            outputs.set(this.context, muted);
          }
          connect.call(this, muted, output);
          return destination;
        }
        return destination instanceof AudioNode
          ? connect.call(this, destination, output, input)
          : connect.call(this, destination, output);
      } as AudioNode['connect'];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        this.muted = true;
        return play.call(this);
      };
    });
    await use(context);
  },
});

export { expect };
