import { test as base, expect } from '@playwright/test';

// Exercise the real Web Audio graph and decoders while keeping automated WebKit output silent.
export const test = base.extend({
  context: async ({ context, browserName }, use) => {
    if (browserName === 'webkit') {
      await context.addInitScript(() => {
        for (const name of ['AudioContext', 'webkitAudioContext'] as const) {
          const Native = (window as unknown as Record<string, typeof AudioContext>)[name];
          if (!Native) continue;
          class MutedContext extends Native {
            private silentOutput?: GainNode;
            override get destination() {
              if (!this.silentOutput) {
                this.silentOutput = this.createGain();
                this.silentOutput.gain.value = 0;
                this.silentOutput.connect(super.destination);
              }
              return this.silentOutput as unknown as AudioDestinationNode;
            }
          }
          Object.defineProperty(window, name, { configurable: true, value: MutedContext });
        }
      });
    }
    await use(context);
  },
});
export { expect };
export type { Page, CDPSession } from '@playwright/test';
