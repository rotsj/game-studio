import { afterEach, expect, it, vi } from 'vitest';
import { Sound } from '../src/audio';
import { actionCall } from '../src/service';
import { act, create } from '../src/rules';

afterEach(() => vi.unstubAllGlobals());

it('a pause and resume while room and score are decoding starts just the current two voices', async () => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const live = new Set<object>();
  class Context {
    state = 'running';
    destination = {};
    createGain() {
      return { gain: { value: 1 }, connect: () => ({}), disconnect() {} };
    }
    createBufferSource() {
      return {
        connect: () => ({ connect() {} }),
        disconnect() {},
        start() {
          live.add(this);
        },
        stop() {
          live.delete(this);
        },
      };
    }
    async decodeAudioData() {
      await pending;
      return { duration: 64 };
    }
  }
  vi.stubGlobal('AudioContext', Context);
  vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }));
  const sound = new Sound({ music: true, sfx: true, reducedMotion: true }),
    g = create(1, 1);
  sound.unlock();
  sound.service(g);
  sound.stop(false);
  sound.service(g);
  release();
  await vi.waitFor(() => expect(live.size).toBe(2));
  sound.settings.music = false;
  sound.service(g);
  expect(live.size).toBe(1);
  sound.stop(false);
  expect(live.size).toBe(0);
});

it('files each burned ticket at its own appliance and separately calls a waiting deadline', () => {
  const before = create(8, 1);
  before.turn = 10;
  Object.assign(before.orders[0], { recipe: 1, state: 'ready', station: 'grill', deadline: 12 });
  Object.assign(before.orders[1], { recipe: 6, state: 'ready', station: 'oven', deadline: 18 });
  Object.assign(before.orders[2], { state: 'waiting', deadline: 10 });
  before.jobs.grill = { order: 0, readyAt: 8, burnAt: 11 };
  before.jobs.oven = { order: 1, readyAt: 9, burnAt: 11 };
  const action = { type: 'wait' } as const;
  const after = act(before, action);
  expect(after.failed - before.failed).toBe(3);
  const call = actionCall(action, before, after);
  expect(call.scorched).toEqual({ grill: 0, oven: 1 });
  expect(call.text).toContain('Nº 01 burned. Nº 02 burned. Nº 03 missed deadline.');
});
