import test from 'node:test';
import assert from 'node:assert/strict';
import { newKite, kitePos, stepKite } from '../shared/flight.js';

const fly = (kite, input, seconds, wind = 0) => {
  kite.input = input;
  for (let i = 0; i < Math.round(seconds * 30); i++) stepKite(kite, wind);
  return kitePos(kite);
};
const kite = (over) => Object.assign(newKite({ id: 'a', name: 'A', roof: 0 }), over);

test('pull makes a leaning kite climb while its string shortens', () => {
  const k = kite({ a: Math.PI / 3, len: 300 });
  const { y } = fly(k, { pull: true }, 1);
  assert.ok(y > 160);
  assert.ok(k.len < 200);
});

test('release lets the wind carry the kite much further than idling', () => {
  const idle = fly(kite(), {}, 1, 1).x;
  const released = fly(kite(), { release: true }, 1, 1).x;
  assert.ok(idle > 0);
  assert.ok(released > idle * 3);
});

test('left and right steer', () => {
  assert.ok(fly(kite(), { left: true }, 1).x < 0);
  assert.ok(fly(kite(), { right: true }, 1).x > 0);
});

test('a string at either limit counts as still', () => {
  const short = kite();
  fly(short, { pull: true }, 10);
  assert.deepEqual([short.len, short.reel], [80, 0]);
  const long = kite();
  fly(long, { release: true }, 10);
  assert.deepEqual([long.len, long.reel], [480, 0]);
});

test('a kite never goes below the roofs', () => {
  assert.ok(fly(kite(), { right: true, release: true }, 10, 1).y > 0);
});
