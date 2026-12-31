import test from 'node:test';
import assert from 'node:assert/strict';
import { createSound } from '../client/sound.js';
import { STROKE } from '../client/space.js';

test('each stroke of a pull is heard, the one who cut hears "kapyo", the one who was cut hears "lapet", and others hear neither', async () => {
  const played = [];
  // Every audio part accepts any call; only recordings that are started are written down.
  const part = () => new Proxy({}, {
    get: (own, key) => own[key] ?? (key === 'connect' ? (next) => next : key === 'getChannelData' ? () => [] : key === 'start' ? () => typeof own.buffer?.file === 'string' && played.push(own.buffer.file) : /^(gain|frequency|Q|playbackRate)$/.test(key) ? (own[key] = part()) : () => {}),
  });
  class FakeAudio {
    currentTime = 0;
    sampleRate = 1;
    constructor() { for (const make of ['Gain', 'DynamicsCompressor', 'Buffer', 'BufferSource', 'BiquadFilter', 'Oscillator']) this[`create${make}`] = part; }
    decodeAudioData = (file) => ({ file });
  }
  Object.assign(globalThis, {
    window: { AudioContext: FakeAudio }, localStorage: { getItem: () => null }, document: { addEventListener() {} },
    fetch: async (url) => ({ arrayBuffer: () => url }),
  });
  const sound = createSound();
  sound.start();
  await new Promise((resolve) => { setTimeout(resolve, 10); });
  // Pulling rubs the string each time the hand grips it.
  played.length = 0;
  const kite = { len: 300, reel: -90, va: 0, taut: 1, pench: [] };
  for (let pulled = 0.02; pulled < 3 * STROKE; pulled += 0.02) sound.frame(kite, 0.02, pulled);
  assert.deepEqual(played, Array(3).fill('/sounds/string.mp3'));
  const heard = (cut) => { played.length = 0; sound.cut(cut, 'me'); return [...played]; };
  assert.deepEqual(heard({ by: 'me', cut: 'x' }), ['/sounds/kapyo.mp3']);
  assert.deepEqual(heard({ by: 'x', cut: 'me' }), ['/sounds/lapet.mp3']);
  assert.deepEqual(heard({ by: 'x', cut: 'y' }), []);
});
